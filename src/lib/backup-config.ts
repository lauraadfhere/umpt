// Server-only: provider credentials are encrypted before they are stored in Parse.
import { config, writeHeaders, type ParseRecord } from "@/lib/parse";
import { openBackupSettings, isBackupEncryptionConfigured, sealBackupSettings } from "@/lib/backup-crypto";
import { DEFAULT_BACKUP_SCHEDULE, EMPTY_BACKUP_CREDENTIALS, type BackupCredentials, type BackupPublicSettings, type BackupSchedule } from "@/lib/backup-types";
import { fetchWithTimeout } from "@/lib/cf-timeout";
import { isIP } from "node:net";

const SETTINGS_CLASS = "SiteBackupSettings";
const SETTINGS_KEY = "primary";

async function findRecord(): Promise<ParseRecord | null> {
  const { url } = config();
  const parameters = new URLSearchParams({ where: JSON.stringify({ key: SETTINGS_KEY }), limit: "1" });
  const response = await fetchWithTimeout(`${url}/classes/${SETTINGS_CLASS}?${parameters}`, {
    headers: writeHeaders(),
    cache: "no-store",
    timeoutMs: 15_000,
  });
  const body = (await response.json().catch(() => ({}))) as { results?: ParseRecord[]; error?: string; code?: number };
  if (!response.ok) {
    if (body.code === 101 && body.error === "Class not found.") return null;
    throw new Error(body.error || `Parse returned ${response.status}.`);
  }
  return body.results?.[0] ?? null;
}

function storedCredentials(record: ParseRecord): BackupCredentials {
  if (typeof record.encryptedSettings !== "object" || !record.encryptedSettings) {
    throw new Error("Stored backup settings are invalid. Save the settings again.");
  }
  try {
    const encrypted = record.encryptedSettings as { iv?: unknown; tag?: unknown; data?: unknown };
    if (typeof encrypted.iv !== "string" || typeof encrypted.tag !== "string" || typeof encrypted.data !== "string") {
      throw new Error("Invalid encrypted settings.");
    }
    return { ...EMPTY_BACKUP_CREDENTIALS, ...(JSON.parse(openBackupSettings({ iv: encrypted.iv, tag: encrypted.tag, data: encrypted.data })) as Partial<BackupCredentials>) };
  } catch {
    throw new Error("Backup settings could not be decrypted. Check that BACKUP_ENCRYPTION_KEY has not changed.");
  }
}

export async function getBackupCredentials(): Promise<BackupCredentials> {
  const record = await findRecord();
  return record ? storedCredentials(record) : { ...EMPTY_BACKUP_CREDENTIALS };
}

export function recordSchedule(record: ParseRecord | null): BackupSchedule {
  if (!record) return { ...DEFAULT_BACKUP_SCHEDULE };
  return {
    enabled: record.scheduleEnabled === true,
    frequency: record.scheduleFrequency === "weekly" ? "weekly" : "daily",
    lastAutoBackupAt: typeof record.lastAutoBackupAt === "string" ? record.lastAutoBackupAt : "",
  };
}

export async function getBackupSchedule(): Promise<BackupSchedule> {
  return recordSchedule(await findRecord());
}

// Schedule fields are not secrets: they live as plain fields on the settings record.
export async function saveBackupSchedule(input: { scheduleEnabled?: unknown; scheduleFrequency?: unknown; lastAutoBackupAt?: unknown }) {
  const fields: Record<string, unknown> = {};
  if (input.scheduleEnabled !== undefined) fields.scheduleEnabled = input.scheduleEnabled === true;
  if (input.scheduleFrequency !== undefined) {
    if (input.scheduleFrequency !== "daily" && input.scheduleFrequency !== "weekly") throw new Error("Backup frequency must be daily or weekly.");
    fields.scheduleFrequency = input.scheduleFrequency;
  }
  if (input.lastAutoBackupAt !== undefined) {
    if (typeof input.lastAutoBackupAt !== "string" || (input.lastAutoBackupAt && Number.isNaN(Date.parse(input.lastAutoBackupAt)))) {
      throw new Error("Last automatic backup time must be an ISO date.");
    }
    fields.lastAutoBackupAt = input.lastAutoBackupAt;
  }
  if (!Object.keys(fields).length) return;

  const existing = await findRecord();
  const { url } = config();
  const body = existing
    ? fields
    : { key: SETTINGS_KEY, encryptedSettings: sealBackupSettings(JSON.stringify(await getBackupCredentials())), ...fields };
  const response = await fetch(existing ? `${url}/classes/${SETTINGS_CLASS}/${existing.objectId}` : `${url}/classes/${SETTINGS_CLASS}`, {
    method: existing ? "PUT" : "POST",
    headers: writeHeaders(),
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const payload = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(payload.error || `Parse returned ${response.status}.`);
}

function envR2Credentials(): Partial<BackupCredentials> | null {
  const accountId = (process.env.R2_ACCOUNT_ID ?? "").trim();
  const endpoint = (process.env.R2_ENDPOINT ?? "").trim() || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "");
  const bucket = (process.env.R2_BUCKET ?? "").trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID ?? "").trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY ?? "").trim();
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return {
    s3Endpoint: endpoint,
    s3Bucket: bucket,
    s3Region: (process.env.R2_REGION ?? "").trim() || "auto",
    s3AccessKeyId: accessKeyId,
    s3SecretAccessKey: secretAccessKey,
    s3Prefix: (process.env.R2_PREFIX ?? "").trim() || EMPTY_BACKUP_CREDENTIALS.s3Prefix,
  };
}

// Stored admin settings win; when no S3 destination is stored, R2_* env vars provide the default.
export async function resolvedBackupCredentials(): Promise<BackupCredentials> {
  const stored = await getBackupCredentials();
  if (stored.s3Endpoint || stored.s3Bucket || stored.s3AccessKeyId || stored.s3SecretAccessKey) return stored;
  const env = envR2Credentials();
  return env ? { ...stored, ...env } : stored;
}

export function publicBackupSettings(credentials: BackupCredentials, schedule: BackupSchedule = { ...DEFAULT_BACKUP_SCHEDULE }): BackupPublicSettings {
  return {
    encryptionConfigured: isBackupEncryptionConfigured(),
    driveConnected: Boolean(credentials.driveClientId && credentials.driveClientSecret && credentials.driveRefreshToken),
    driveClientId: credentials.driveClientId,
    driveFolderId: credentials.driveFolderId,
    s3Configured: Boolean(credentials.s3Endpoint && credentials.s3Bucket && credentials.s3AccessKeyId && credentials.s3SecretAccessKey),
    s3Endpoint: credentials.s3Endpoint,
    s3Bucket: credentials.s3Bucket,
    s3Region: credentials.s3Region,
    s3Prefix: credentials.s3Prefix,
    scheduleEnabled: schedule.enabled,
    scheduleFrequency: schedule.frequency,
    lastAutoBackupAt: schedule.lastAutoBackupAt,
  };
}

export async function getPublicBackupSettings() {
  const record = await findRecord();
  const credentials = await resolvedBackupCredentials();
  return publicBackupSettings(credentials, recordSchedule(record));
}

function text(value: unknown, fallback: string, field: string, maxLength: number) {
  if (value === undefined) return fallback;
  if (typeof value !== "string") throw new Error(`${field} must be text.`);
  const result = value.trim();
  if (result.length > maxLength) throw new Error(`${field} must be under ${maxLength} characters.`);
  return result;
}

function optionalSecret(value: unknown, current: string, field: string, clear: boolean) {
  if (clear) return "";
  if (value === undefined || value === "") return current;
  if (typeof value !== "string") throw new Error(`${field} must be text.`);
  const result = value.trim();
  if (result.length > 2000) throw new Error(`${field} is too long.`);
  return result || current;
}

function safeEndpoint(value: string) {
  if (!value) return "";
  let endpoint: URL;
  try {
    endpoint = new URL(value);
  } catch {
    throw new Error("Enter a valid HTTPS S3-compatible endpoint.");
  }
  const hostname = endpoint.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  const ipv4 = hostname.split(".").map(Number);
  const privateIpv4 = isIP(hostname) === 4 && (
    ipv4[0] === 0 ||
    ipv4[0] === 10 ||
    ipv4[0] === 127 ||
    (ipv4[0] === 169 && ipv4[1] === 254) ||
    (ipv4[0] === 172 && ipv4[1] >= 16 && ipv4[1] <= 31) ||
    (ipv4[0] === 192 && ipv4[1] === 168) ||
    ipv4[0] >= 224
  );
  const privateIpv6 =
    isIP(hostname) === 6 &&
    (hostname === "::" || hostname === "::1" || hostname.startsWith("fc") || hostname.startsWith("fd") || /^fe[89ab]/.test(hostname) || hostname.startsWith("::ffff:127."));
  if (
    endpoint.protocol !== "https:" ||
    endpoint.username ||
    endpoint.password ||
    endpoint.pathname !== "/" ||
    endpoint.search ||
    endpoint.hash ||
    privateIpv4 ||
    privateIpv6 ||
    /(?:^|\.)(?:localhost|local|internal)$/.test(hostname)
  ) {
    throw new Error("The S3 endpoint must be a public HTTPS origin without credentials or a path.");
  }
  return endpoint.origin;
}

function validate(credentials: BackupCredentials): BackupCredentials {
  const endpoint = safeEndpoint(credentials.s3Endpoint);
  if (credentials.s3Bucket && !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(credentials.s3Bucket)) {
    throw new Error("The S3 bucket name is invalid.");
  }
  if (credentials.s3Region && !/^[a-z0-9-]{1,64}$/i.test(credentials.s3Region)) throw new Error("The S3 region is invalid.");
  if (credentials.s3Prefix && (!/^[a-zA-Z0-9/_-]{1,120}$/.test(credentials.s3Prefix) || credentials.s3Prefix.includes(".."))) {
    throw new Error("The S3 backup prefix may only contain letters, numbers, slashes, underscores and hyphens.");
  }
  if (credentials.driveFolderId && !/^[\w-]{1,200}$/.test(credentials.driveFolderId)) throw new Error("The Google Drive folder ID is invalid.");
  return { ...credentials, s3Endpoint: endpoint };
}

function scheduleFields(input: Record<string, unknown>) {
  const fields: Record<string, unknown> = {};
  if (input.scheduleEnabled !== undefined) fields.scheduleEnabled = input.scheduleEnabled === true;
  if (input.scheduleFrequency === "daily" || input.scheduleFrequency === "weekly") fields.scheduleFrequency = input.scheduleFrequency;
  return fields;
}

export async function saveBackupCredentials(input: Record<string, unknown>) {
  const current = await getBackupCredentials();
  const clearDrive = input.clearDriveCredentials === true;
  const clearS3 = input.clearS3Credentials === true;
  const next = validate({
    driveClientId: optionalSecret(input.driveClientId, current.driveClientId, "Google client ID", clearDrive),
    driveClientSecret: optionalSecret(input.driveClientSecret, current.driveClientSecret, "Google client secret", clearDrive),
    driveRefreshToken: optionalSecret(input.driveRefreshToken, current.driveRefreshToken, "Google refresh token", clearDrive),
    driveFolderId: text(input.driveFolderId, current.driveFolderId, "Google Drive folder ID", 200),
    s3Endpoint: text(input.s3Endpoint, current.s3Endpoint, "S3 endpoint", 500),
    s3Bucket: text(input.s3Bucket, current.s3Bucket, "S3 bucket", 63),
    s3Region: text(input.s3Region, current.s3Region, "S3 region", 64) || "auto",
    s3AccessKeyId: optionalSecret(input.s3AccessKeyId, current.s3AccessKeyId, "S3 access key", clearS3),
    s3SecretAccessKey: optionalSecret(input.s3SecretAccessKey, current.s3SecretAccessKey, "S3 secret key", clearS3),
    s3Prefix: text(input.s3Prefix, current.s3Prefix, "S3 prefix", 120),
  });

  const encryptedSettings = sealBackupSettings(JSON.stringify(next));
  const existing = await findRecord();
  const { url } = config();
  const endpoint = existing ? `${url}/classes/${SETTINGS_CLASS}/${existing.objectId}` : `${url}/classes/${SETTINGS_CLASS}`;
  const response = await fetch(endpoint, {
    method: existing ? "PUT" : "POST",
    headers: writeHeaders(),
    body: JSON.stringify({ key: SETTINGS_KEY, encryptedSettings, ...scheduleFields(input) }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(body.error || `Parse returned ${response.status}.`);
  const saved = scheduleFields(input);
  const schedule = {
    enabled: typeof saved.scheduleEnabled === "boolean" ? saved.scheduleEnabled : recordSchedule(existing).enabled,
    frequency: saved.scheduleFrequency === "weekly" || saved.scheduleFrequency === "daily" ? saved.scheduleFrequency : recordSchedule(existing).frequency,
    lastAutoBackupAt: recordSchedule(existing).lastAutoBackupAt,
  };
  const env = envR2Credentials();
  const resolved = next.s3Endpoint || next.s3Bucket || next.s3AccessKeyId || next.s3SecretAccessKey || !env ? next : { ...next, ...env };
  return publicBackupSettings(resolved, schedule);
}

export function backupSettingsErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unable to load backup settings.";
}
