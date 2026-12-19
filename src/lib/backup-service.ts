import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import { config, writeHeaders, type ParseRecord } from "@/lib/parse";
import { fetchWithTimeout } from "@/lib/cf-timeout";
import { decryptBackup, encryptBackup, MAX_BACKUP_ARCHIVE_BYTES } from "@/lib/backup-crypto";
import { resolvedBackupCredentials, saveBackupSchedule } from "@/lib/backup-config";
import type { BackupListItem, BackupCredentials } from "@/lib/backup-types";

const INTERNAL_CLASSES = new Set(["SiteBackupSettings", "UMPTBackupRestoreMap"]);
const EXCLUDED_CLASSES = new Set(["_User", "_Role", "_Session", "_Installation", "_Product", "_Plan"]);
const RESTORE_MAP_CLASS = "UMPTBackupRestoreMap";
const PARSE_PAGE_SIZE = 1000;
const PARSE_BATCH_SIZE = 40;
const ARCHIVE_MIME = "application/vnd.umpt.backup";

type BackupArchive = {
  format: "umpt-backup";
  version: 1;
  backupId: string;
  createdAt: string;
  schemas: Record<string, unknown>;
  classes: Record<string, ParseRecord[]>;
};

function assertMasterKey() {
  if (!process.env.PARSE_MASTER_KEY) {
    throw new Error("PARSE_MASTER_KEY is required to read Parse schemas and application records for backup or restore. Configure it on the server first.");
  }
}

async function parseRequest(path: string, init: RequestInit = {}) {
  const { url } = config();
  const response = await fetchWithTimeout(`${url}${path}`, {
    ...init,
    headers: { ...writeHeaders(), ...(init.headers ?? {}) },
    cache: "no-store",
    timeoutMs: 120_000,
  });
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const message = typeof body.error === "string" ? body.error : `Parse returned ${response.status}.`;
    throw new Error(message);
  }
  return body;
}

function parseWhere(path: string, where: Record<string, unknown>) {
  return `${path}?${new URLSearchParams({ where: JSON.stringify(where), limit: String(PARSE_PAGE_SIZE), order: "objectId" })}`;
}

async function exportClass(className: string): Promise<ParseRecord[]> {
  const records: ParseRecord[] = [];
  let cursor = "";
  while (true) {
    const where = cursor ? { objectId: { $gt: cursor } } : {};
    const body = await parseRequest(parseWhere(`/classes/${encodeURIComponent(className)}`, where));
    const page = Array.isArray(body.results) ? body.results as ParseRecord[] : [];
    records.push(...page);
    if (page.length < PARSE_PAGE_SIZE) break;
    cursor = page[page.length - 1]?.objectId ?? "";
    if (!cursor) throw new Error(`Parse returned records without object IDs for ${className}.`);
  }
  return records;
}

function schemasByName(response: Record<string, unknown>): Record<string, Record<string, unknown>> {
  const results = response.results;
  const map: Record<string, Record<string, unknown>> = {};
  if (Array.isArray(results)) {
    for (const entry of results) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
      const schema = entry as Record<string, unknown>;
      if (typeof schema.className === "string" && schema.className) map[schema.className] = schema;
    }
  } else if (results && typeof results === "object") {
    for (const [className, schema] of Object.entries(results as Record<string, unknown>)) {
      if (schema && typeof schema === "object" && !Array.isArray(schema)) map[className] = schema as Record<string, unknown>;
    }
  }
  if (!Object.keys(map).length) throw new Error("Parse did not return valid class schemas.");
  return map;
}

export async function createBackupArchive(): Promise<{ archive: Buffer; backupId: string; createdAt: string }> {
  assertMasterKey();
  const rawSchemas = schemasByName(await parseRequest("/schemas"));

  const schemas: Record<string, unknown> = {};
  const classes: Record<string, ParseRecord[]> = {};
  for (const [className, schema] of Object.entries(rawSchemas as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))) {
    if (className.startsWith("_") || EXCLUDED_CLASSES.has(className) || INTERNAL_CLASSES.has(className)) continue;
    schemas[className] = schema;
    classes[className] = await exportClass(className);
  }

  const backupId = randomUUID();
  const createdAt = new Date().toISOString();
  const payload: BackupArchive = { format: "umpt-backup", version: 1, backupId, createdAt, schemas, classes };
  const archive = encryptBackup(Buffer.from(JSON.stringify(payload), "utf8"));
  return { archive, backupId, createdAt };
}

function archivePayload(bytes: Buffer): BackupArchive {
  const payload = decryptBackup(bytes);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("The backup archive has an invalid data structure.");
  const candidate = payload as Partial<BackupArchive>;
  if (
    candidate.format !== "umpt-backup" ||
    candidate.version !== 1 ||
    typeof candidate.backupId !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(candidate.backupId) ||
    !candidate.schemas || typeof candidate.schemas !== "object" || Array.isArray(candidate.schemas) ||
    !candidate.classes || typeof candidate.classes !== "object" || Array.isArray(candidate.classes)
  ) {
    throw new Error("This backup archive is incomplete or uses an unsupported format.");
  }
  return candidate as BackupArchive;
}

function isReference(value: unknown): value is { __type: "Pointer"; className: string; objectId: string } {
  return Boolean(value && typeof value === "object" && (value as Record<string, unknown>).__type === "Pointer");
}

function hasReferences(value: unknown): boolean {
  if (isReference(value)) return true;
  if (!value || typeof value !== "object") return false;
  return Object.values(value).some(hasReferences);
}

function hasRelation(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  if ((value as Record<string, unknown>).__type === "Relation") return true;
  return Object.values(value).some(hasRelation);
}

function mapReferences(value: unknown, idMap: Map<string, string>, missing: { count: number }): unknown {
  if (isReference(value)) {
    const mapped = idMap.get(`${value.className}:${value.objectId}`);
    if (!mapped) {
      missing.count += 1;
      return null;
    }
    return { ...value, objectId: mapped };
  }
  if (Array.isArray(value)) return value.map((entry) => mapReferences(entry, idMap, missing));
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) result[key] = mapReferences(entry, idMap, missing);
    return result;
  }
  return value;
}

async function executeBatch(operations: { method: string; path: string; body: Record<string, unknown> }[]) {
  const { url } = config();
  const mount = new URL(url).pathname.replace(/\/+$/, "");
  const results: Record<string, unknown>[] = [];
  for (let offset = 0; offset < operations.length; offset += PARSE_BATCH_SIZE) {
    const chunk = operations.slice(offset, offset + PARSE_BATCH_SIZE);
    const response = await fetchWithTimeout(`${url}/batch`, {
      method: "POST",
      headers: writeHeaders(),
      body: JSON.stringify({ requests: chunk.map((op) => ({ ...op, path: `${mount}${op.path}` })) }),
      cache: "no-store",
      timeoutMs: 120_000,
    });
    const payload = await response.json().catch(() => ({})) as unknown;
    if (!response.ok) {
      const error = payload && typeof payload === "object" && !Array.isArray(payload) ? (payload as Record<string, unknown>).error : null;
      throw new Error(typeof error === "string" ? error : `Parse returned ${response.status}.`);
    }
    if (!Array.isArray(payload) || payload.length !== chunk.length) {
      throw new Error("Parse returned an incomplete batch response.");
    }
    for (const result of payload as Record<string, unknown>[]) {
      if (result.error) {
        const error = result.error as Record<string, unknown>;
        throw new Error(typeof error.error === "string" ? error.error : "Parse rejected a backup restore operation.");
      }
      results.push(result);
    }
  }
  return results;
}

async function getRestoreMap(backupId: string, className: string) {
  const mapping = new Map<string, string>();
  const needsReferenceRestore = new Set<string>();
  const mappingIds = new Map<string, string>();
  let cursor = "";
  while (true) {
    const where = { backupId, targetClass: className, ...(cursor ? { sourceObjectId: { $gt: cursor } } : {}) };
    const parameters = new URLSearchParams({ where: JSON.stringify(where), limit: String(PARSE_PAGE_SIZE), order: "sourceObjectId" });
    const response = await parseRequest(`/classes/${RESTORE_MAP_CLASS}?${parameters}`);
    const page = Array.isArray(response.results) ? response.results as ParseRecord[] : [];
    for (const row of page) {
      if (typeof row.sourceObjectId === "string" && typeof row.targetObjectId === "string") {
        mapping.set(row.sourceObjectId, row.targetObjectId);
        if (row.needsReferenceRestore === true) needsReferenceRestore.add(row.sourceObjectId);
        if (typeof row.objectId === "string") mappingIds.set(row.sourceObjectId, row.objectId);
      }
    }
    if (page.length < PARSE_PAGE_SIZE) break;
    cursor = String(page[page.length - 1]?.sourceObjectId ?? "");
    if (!cursor) throw new Error("Parse returned an invalid restore map.");
  }
  return { mapping, needsReferenceRestore, mappingIds };
}

async function existingIds(className: string, ids: string[]) {
  const found = new Set<string>();
  for (let offset = 0; offset < ids.length; offset += 100) {
    const where = { objectId: { $in: ids.slice(offset, offset + 100) } };
    const response = await parseRequest(parseWhere(`/classes/${encodeURIComponent(className)}`, where));
    for (const record of (response.results ?? []) as ParseRecord[]) found.add(record.objectId);
  }
  return found;
}

function scalarFields(record: ParseRecord) {
  const fields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (["objectId", "createdAt", "updatedAt"].includes(key) || hasReferences(value) || hasRelation(value)) continue;
    fields[key] = value;
  }
  return fields;
}

export async function restoreBackupArchive(bytes: Buffer) {
  assertMasterKey();
  if (bytes.byteLength > MAX_BACKUP_ARCHIVE_BYTES) throw new Error("The backup file exceeds the 250 MB limit.");
  const archive = archivePayload(bytes);
  const existingSchemas = schemasByName(await parseRequest("/schemas"));
  for (const [className, schema] of Object.entries(archive.schemas)) {
    if (className.startsWith("_") || INTERNAL_CLASSES.has(className) || existingSchemas[className]) continue;
    const definition = schema as Record<string, unknown>;
    const schemaFields = definition.fields && typeof definition.fields === "object" ? definition.fields as Record<string, unknown> : {};
    const fields = Object.fromEntries(
      Object.entries(schemaFields).filter(([field]) => !["objectId", "createdAt", "updatedAt", "ACL"].includes(field)),
    );
    await parseRequest(`/schemas/${encodeURIComponent(className)}`, {
      method: "POST",
      body: JSON.stringify({
        fields,
        classLevelPermissions: definition.classLevelPermissions ?? {},
      }),
    });
  }
  if (!existingSchemas[RESTORE_MAP_CLASS]) {
    await parseRequest(`/schemas/${RESTORE_MAP_CLASS}`, {
      method: "POST",
      body: JSON.stringify({
        fields: {
          backupId: { type: "String" },
          targetClass: { type: "String" },
          sourceObjectId: { type: "String" },
          targetObjectId: { type: "String" },
          needsReferenceRestore: { type: "Boolean" },
        },
        classLevelPermissions: {},
      }),
    });
  }

  const idMap = new Map<string, string>();
  let created = 0;
  let skipped = 0;
  let omittedRelations = 0;
  const classes = Object.entries(archive.classes);
  const referenceRestoreIds = new Map<string, Set<string>>();
  const restoreMapRecordIds = new Map<string, Map<string, string>>();

  for (const [className, records] of classes) {
    const oldIds = records.map((record) => record.objectId).filter((id): id is string => typeof id === "string");
    const storedMap = await getRestoreMap(archive.backupId, className);
    const map = storedMap.mapping;
    const existing = await existingIds(className, oldIds);
    const pending: { oldId: string; fields: Record<string, unknown>; hasReferences: boolean }[] = [];
    const mapOps: { method: string; path: string; body: Record<string, unknown> }[] = [];
    const referenceIds = new Set(storedMap.needsReferenceRestore);
    const mapRecordIds = new Map(storedMap.mappingIds);

    for (const record of records) {
      const oldId = record.objectId;
      if (!oldId) continue;
      const remembered = map.get(oldId);
      if (remembered) {
        idMap.set(`${className}:${oldId}`, remembered);
        skipped += 1;
      } else if (existing.has(oldId)) {
        map.set(oldId, oldId);
        idMap.set(`${className}:${oldId}`, oldId);
        skipped += 1;
        mapOps.push({
          method: "POST",
          path: `/classes/${RESTORE_MAP_CLASS}`,
          body: { backupId: archive.backupId, targetClass: className, sourceObjectId: oldId, targetObjectId: oldId, needsReferenceRestore: false },
        });
      } else {
        pending.push({ oldId, fields: scalarFields(record), hasReferences: hasReferences(record) });
      }
      if (hasRelation(record)) omittedRelations += 1;
    }

    const createOps = pending.map(({ fields }) => ({
      method: "POST",
      path: `/classes/${encodeURIComponent(className)}`,
      body: fields,
    }));
    const createdRows = await executeBatch(createOps);
    for (let index = 0; index < pending.length; index += 1) {
      const targetId = (createdRows[index] as { success?: { objectId?: unknown } }).success?.objectId;
      if (typeof targetId !== "string") throw new Error(`Parse did not return an ID while restoring ${className}.`);
      const oldId = pending[index].oldId;
      map.set(oldId, targetId);
      idMap.set(`${className}:${oldId}`, targetId);
      if (pending[index].hasReferences) referenceIds.add(oldId);
      mapOps.push({
        method: "POST",
        path: `/classes/${RESTORE_MAP_CLASS}`,
        body: {
          backupId: archive.backupId,
          targetClass: className,
          sourceObjectId: oldId,
          targetObjectId: targetId,
          needsReferenceRestore: referenceIds.has(oldId),
        },
      });
    }
    const savedMapRows = await executeBatch(mapOps);
    let savedIndex = 0;
    for (const operation of mapOps) {
      if (operation.method === "POST") {
        const savedId = (savedMapRows[savedIndex] as { success?: { objectId?: unknown } }).success?.objectId;
        if (typeof savedId === "string") {
          const sourceId = String(operation.body.sourceObjectId);
          mapRecordIds.set(sourceId, savedId);
        }
        savedIndex += 1;
      }
    }
    created += pending.length;

    referenceRestoreIds.set(className, referenceIds);
    restoreMapRecordIds.set(className, mapRecordIds);
  }

  let unresolvedReferences = 0;
  const patches: { method: string; path: string; body: Record<string, unknown> }[] = [];
  for (const [className, records] of classes) {
    for (const record of records) {
      if (!referenceRestoreIds.get(className)?.has(record.objectId)) continue;
      const targetId = idMap.get(`${className}:${record.objectId}`);
      if (!targetId) continue;
      const fields: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(record)) {
        if (["objectId", "createdAt", "updatedAt"] .includes(key) || hasRelation(value) || !hasReferences(value)) continue;
        const missing = { count: 0 };
        fields[key] = mapReferences(value, idMap, missing);
        unresolvedReferences += missing.count;
      }
      if (Object.keys(fields).length) {
        patches.push({ method: "PUT", path: `/classes/${encodeURIComponent(className)}/${encodeURIComponent(targetId)}`, body: fields });
      }
      const mapRecordId = restoreMapRecordIds.get(className)?.get(record.objectId);
      if (mapRecordId) {
        patches.push({
          method: "PUT",
          path: `/classes/${RESTORE_MAP_CLASS}/${encodeURIComponent(mapRecordId)}`,
          body: { needsReferenceRestore: false },
        });
      }
    }
  }
  await executeBatch(patches);

  return {
    backupId: archive.backupId,
    created,
    skipped,
    warnings: [
      "Parse user accounts, sessions, and system classes are not included.",
      "File binaries and relation membership are not included; file URLs remain as references.",
      ...(omittedRelations ? [`${omittedRelations} records contain Parse relations that were not restored.`] : []),
      ...(unresolvedReferences ? [`${unresolvedReferences} pointers to excluded or unavailable records were omitted.`] : []),
    ],
  };
}

function s3Client(credentials: BackupCredentials) {
  if (!credentials.s3Endpoint || !credentials.s3Bucket || !credentials.s3AccessKeyId || !credentials.s3SecretAccessKey) {
    throw new Error("Configure the S3-compatible endpoint, bucket, access key, and secret key first.");
  }
  return new S3Client({
    endpoint: credentials.s3Endpoint,
    region: credentials.s3Region || "auto",
    forcePathStyle: true,
    credentials: { accessKeyId: credentials.s3AccessKeyId, secretAccessKey: credentials.s3SecretAccessKey },
  });
}

function s3Prefix(credentials: BackupCredentials) {
  return credentials.s3Prefix ? `${credentials.s3Prefix.replace(/\/+$/, "")}/` : "";
}

export function backupName(backupId: string, createdAt: string) {
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "")
    .replace(/^https?:\/\//i, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  const stamp = createdAt.replace("T", "_").replace(/[:.]/g, "-").replace(/Z$/, "");
  return `umpt-backup-${site ? `${site}-` : ""}${stamp}-${backupId.slice(0, 8)}.umptbackup`;
}

async function driveToken(credentials: BackupCredentials) {
  if (!credentials.driveClientId || !credentials.driveClientSecret || !credentials.driveRefreshToken) {
    throw new Error("Configure a Google OAuth client ID, client secret, and refresh token first.");
  }
  const response = await fetchWithTimeout("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: credentials.driveClientId,
      client_secret: credentials.driveClientSecret,
      refresh_token: credentials.driveRefreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
    timeoutMs: 15_000,
  });
  const body = await response.json().catch(() => ({})) as { access_token?: string; error_description?: string; error?: string };
  if (!response.ok || !body.access_token) throw new Error(body.error_description || body.error || "Google Drive authorization failed.");
  return body.access_token;
}

async function uploadDrive(credentials: BackupCredentials, archive: Buffer, name: string) {
  const token = await driveToken(credentials);
  const metadata = { name, ...(credentials.driveFolderId ? { parents: [credentials.driveFolderId] } : {}) };
  const boundary = `umpt_${randomUUID().replace(/-/g, "")}`;
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${ARCHIVE_MIME}\r\n\r\n`, "utf8"),
    archive,
    Buffer.from(`\r\n--${boundary}--`, "utf8"),
  ]);
  const response = await fetchWithTimeout("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,size", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
    cache: "no-store",
    timeoutMs: 120_000,
  });
  const result = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok || typeof result.id !== "string") throw new Error(`Google Drive upload failed (${response.status}).`);
  return result;
}

async function readDrive(credentials: BackupCredentials, id: string) {
  const token = await driveToken(credentials);
  const response = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    timeoutMs: 120_000,
  });
  if (!response.ok) throw new Error(`Google Drive download failed (${response.status}).`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength > MAX_BACKUP_ARCHIVE_BYTES) throw new Error("The Google Drive backup exceeds the 250 MB limit.");
  return bytes;
}

export async function uploadBackup(provider: "drive" | "s3", archive: Buffer, backupId: string, createdAt: string) {
  const credentials = await resolvedBackupCredentials();
  const name = backupName(backupId, createdAt);
  if (provider === "drive") {
    const result = await uploadDrive(credentials, archive, name);
    return {
      provider,
      id: String(result.id),
      name: String(result.name ?? name),
      createdAt: String(result.createdTime ?? createdAt),
      size: Number(result.size) || archive.byteLength,
    } satisfies BackupListItem;
  }
  const client = s3Client(credentials);
  const key = `${s3Prefix(credentials)}${name}`;
  await client.send(new PutObjectCommand({
    Bucket: credentials.s3Bucket,
    Key: key,
    Body: archive,
    ContentType: ARCHIVE_MIME,
    Metadata: { backupid: backupId, createdat: createdAt },
  }));
  return { provider, id: key, name, createdAt, size: archive.byteLength } satisfies BackupListItem;
}

export async function listBackups(provider: "drive" | "s3"): Promise<BackupListItem[]> {
  const credentials = await resolvedBackupCredentials();
  if (provider === "drive") {
    const token = await driveToken(credentials);
    const q = `trashed = false and name contains 'umpt-backup-'${credentials.driveFolderId ? ` and '${credentials.driveFolderId}' in parents` : ""}`;
    const parameters = new URLSearchParams({ q, fields: "files(id,name,createdTime,size)", orderBy: "createdTime desc", pageSize: "100" });
    if (credentials.driveFolderId) parameters.set("corpora", "user");
    const response = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files?${parameters}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      timeoutMs: 20_000,
    });
    const body = await response.json().catch(() => ({})) as { files?: Record<string, unknown>[]; error?: { message?: string } };
    if (!response.ok) throw new Error(body.error?.message || `Google Drive listing failed (${response.status}).`);
    return (body.files ?? []).map((file) => ({
      provider,
      id: String(file.id ?? ""),
      name: String(file.name ?? ""),
      createdAt: String(file.createdTime ?? ""),
      size: Number(file.size) || null,
    }));
  }

  const client = s3Client(credentials);
  const response = await client.send(new ListObjectsV2Command({
    Bucket: credentials.s3Bucket,
    Prefix: `${s3Prefix(credentials)}umpt-backup-`,
    MaxKeys: 100,
  }));
  return (response.Contents ?? []).map((file) => ({
    provider,
    id: String(file.Key ?? ""),
    name: String(file.Key ?? "").split("/").pop() ?? "",
    createdAt: file.LastModified?.toISOString() ?? "",
    size: file.Size ?? null,
  }));
}

export async function cloudBackupFileName(provider: "drive" | "s3", id: string) {
  if (provider === "s3") {
    const name = id.split("/").pop() ?? "";
    return name.endsWith(".umptbackup") ? name : `umpt-backup-${id.slice(0, 8)}.umptbackup`;
  }
  const credentials = await resolvedBackupCredentials();
  const token = await driveToken(credentials);
  const response = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?fields=name`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    timeoutMs: 15_000,
  });
  const body = await response.json().catch(() => ({})) as { name?: string };
  return body.name?.endsWith(".umptbackup") ? body.name : `umpt-backup-${id.slice(0, 8)}.umptbackup`;
}

export async function loadCloudBackup(provider: "drive" | "s3", id: string) {
  if (!id || id.length > 1024 || id.includes("\0")) throw new Error("The backup identifier is invalid.");
  const credentials = await resolvedBackupCredentials();
  if (provider === "drive") return readDrive(credentials, id);
  const client = s3Client(credentials);
  const response = await client.send(new GetObjectCommand({ Bucket: credentials.s3Bucket, Key: id }));
  if (!response.Body) throw new Error("The S3 backup object is empty.");
  const bytes = Buffer.from(await response.Body.transformToByteArray());
  if (bytes.byteLength > MAX_BACKUP_ARCHIVE_BYTES) throw new Error("The S3 backup exceeds the 250 MB limit.");
  return bytes;
}

function autoBackupProvider(credentials: BackupCredentials): "drive" | "s3" | null {
  if (credentials.s3Endpoint && credentials.s3Bucket && credentials.s3AccessKeyId && credentials.s3SecretAccessKey) return "s3";
  if (credentials.driveClientId && credentials.driveClientSecret && credentials.driveRefreshToken) return "drive";
  return null;
}

export async function runScheduledBackup() {
  const credentials = await resolvedBackupCredentials();
  const provider = autoBackupProvider(credentials);
  if (!provider) throw new Error("Configure a cloud backup destination (S3/R2 or Google Drive) before running automatic backups.");
  const { archive, backupId, createdAt } = await createBackupArchive();
  const item = await uploadBackup(provider, archive, backupId, createdAt);
  await saveBackupSchedule({ lastAutoBackupAt: createdAt });
  return item;
}
