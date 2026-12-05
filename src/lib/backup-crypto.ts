import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";

const ARCHIVE_MAGIC = Buffer.from("UMPTBACKUP1\n", "ascii");
export const MAX_BACKUP_ARCHIVE_BYTES = 250 * 1024 * 1024;
const MAX_BACKUP_JSON_BYTES = 500 * 1024 * 1024;

function encryptionKey() {
  const secret = process.env.BACKUP_ENCRYPTION_KEY;
  if (!secret || secret.trim().length < 32) {
    throw new Error("Set BACKUP_ENCRYPTION_KEY to a random secret of at least 32 characters before using backups.");
  }
  return createHash("sha256").update(secret).digest();
}

export function isBackupEncryptionConfigured() {
  return Boolean(process.env.BACKUP_ENCRYPTION_KEY && process.env.BACKUP_ENCRYPTION_KEY.trim().length >= 32);
}

export function sealBackupSettings(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(Buffer.from("umpt-backup-settings-v1", "ascii"));
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return { iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: encrypted.toString("base64") };
}

export function openBackupSettings(value: { iv: string; tag: string; data: string }) {
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(value.iv, "base64"));
  decipher.setAAD(Buffer.from("umpt-backup-settings-v1", "ascii"));
  decipher.setAuthTag(Buffer.from(value.tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(value.data, "base64")), decipher.final()]).toString("utf8");
}

export function encryptBackup(value: Buffer) {
  if (value.byteLength > MAX_BACKUP_JSON_BYTES) throw new Error("The backup data is larger than the 500 MB processing limit.");
  const compressed = gzipSync(value, { level: 6 });
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(ARCHIVE_MAGIC);
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const archive = Buffer.concat([ARCHIVE_MAGIC, iv, cipher.getAuthTag(), encrypted]);
  if (archive.byteLength > MAX_BACKUP_ARCHIVE_BYTES) throw new Error("The encrypted backup exceeds the 250 MB storage limit.");
  return archive;
}

export function decryptBackup(archive: Buffer) {
  const headerLength = ARCHIVE_MAGIC.byteLength + 12 + 16;
  if (archive.byteLength > MAX_BACKUP_ARCHIVE_BYTES) throw new Error("The backup file exceeds the 250 MB limit.");
  if (archive.byteLength <= headerLength || !archive.subarray(0, ARCHIVE_MAGIC.byteLength).equals(ARCHIVE_MAGIC)) {
    throw new Error("This is not a supported UMPT encrypted backup.");
  }

  const ivStart = ARCHIVE_MAGIC.byteLength;
  const tagStart = ivStart + 12;
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), archive.subarray(ivStart, tagStart));
  decipher.setAAD(ARCHIVE_MAGIC);
  decipher.setAuthTag(archive.subarray(tagStart, headerLength));
  const compressed = Buffer.concat([decipher.update(archive.subarray(headerLength)), decipher.final()]);
  const json = gunzipSync(compressed, { maxOutputLength: MAX_BACKUP_JSON_BYTES });
  if (json.byteLength > MAX_BACKUP_JSON_BYTES) throw new Error("The backup data exceeds the 500 MB restore limit.");
  return JSON.parse(json.toString("utf8")) as unknown;
}
