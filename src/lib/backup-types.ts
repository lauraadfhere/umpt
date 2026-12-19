export type BackupCredentials = {
  driveClientId: string;
  driveClientSecret: string;
  driveRefreshToken: string;
  driveFolderId: string;
  s3Endpoint: string;
  s3Bucket: string;
  s3Region: string;
  s3AccessKeyId: string;
  s3SecretAccessKey: string;
  s3Prefix: string;
};

export type BackupSchedule = {
  enabled: boolean;
  frequency: "daily" | "weekly";
  lastAutoBackupAt: string;
};

export const DEFAULT_BACKUP_SCHEDULE: BackupSchedule = { enabled: false, frequency: "daily", lastAutoBackupAt: "" };

export type BackupPublicSettings = {
  encryptionConfigured: boolean;
  driveConnected: boolean;
  driveClientId: string;
  driveFolderId: string;
  s3Configured: boolean;
  s3Endpoint: string;
  s3Bucket: string;
  s3Region: string;
  s3Prefix: string;
  scheduleEnabled: boolean;
  scheduleFrequency: "daily" | "weekly";
  lastAutoBackupAt: string;
};

export type BackupListItem = {
  provider: "drive" | "s3";
  id: string;
  name: string;
  createdAt: string;
  size: number | null;
};

export const EMPTY_BACKUP_CREDENTIALS: BackupCredentials = {
  driveClientId: "",
  driveClientSecret: "",
  driveRefreshToken: "",
  driveFolderId: "",
  s3Endpoint: "",
  s3Bucket: "",
  s3Region: "auto",
  s3AccessKeyId: "",
  s3SecretAccessKey: "",
  s3Prefix: "umpt-backups",
};
