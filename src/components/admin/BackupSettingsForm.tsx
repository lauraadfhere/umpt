"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Panel } from "@/components/ui/SectionTitle";
import type { BackupListItem, BackupPublicSettings } from "@/lib/backup-types";

const inputClass = "w-full border border-rule bg-white px-3 py-2 text-[14px] outline-none focus:border-link";
const labelClass = "mb-1 block text-[13px] font-semibold text-text";

type SettingsDraft = BackupPublicSettings & {
  driveClientSecret: string;
  driveRefreshToken: string;
  s3AccessKeyId: string;
  s3SecretAccessKey: string;
  clearDriveCredentials: boolean;
  clearS3Credentials: boolean;
};

const emptyDraft: SettingsDraft = {
  encryptionConfigured: false,
  driveConnected: false,
  driveClientId: "",
  driveFolderId: "",
  driveClientSecret: "",
  driveRefreshToken: "",
  s3Configured: false,
  s3Endpoint: "",
  s3Bucket: "",
  s3Region: "auto",
  s3Prefix: "umpt-backups",
  s3AccessKeyId: "",
  s3SecretAccessKey: "",
  scheduleEnabled: false,
  scheduleFrequency: "daily",
  lastAutoBackupAt: "",
  clearDriveCredentials: false,
  clearS3Credentials: false,
};

type BackupResponse = { backups?: BackupListItem[]; warnings?: string[]; error?: string };

export function BackupSettingsForm({ initial }: { initial: BackupPublicSettings }) {
  const t = useTranslations("dashboard.backups");
  const fileInput = useRef<HTMLInputElement>(null);
  const [settings, setSettings] = useState<SettingsDraft>({ ...emptyDraft, ...initial });
  const [backups, setBackups] = useState<BackupListItem[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  async function loadBackups() {
    try {
      const response = await fetch("/api/admin/backups", { cache: "no-store" });
      const data = (await response.json().catch(() => ({}))) as BackupResponse;
      if (!response.ok) throw new Error(data.error || t("listError"));
      setBackups(data.backups ?? []);
      setWarnings(data.warnings ?? []);
    } catch (reason) {
      setWarnings([reason instanceof Error ? reason.message : t("listError")]);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/backups", { cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json().catch(() => ({}))) as BackupResponse;
        if (!response.ok) throw new Error(data.error || t("listError"));
        return data;
      })
      .then((data) => {
        if (!active) return;
        setBackups(data.backups ?? []);
        setWarnings(data.warnings ?? []);
      })
      .catch((reason: unknown) => {
        if (active) setWarnings([reason instanceof Error ? reason.message : t("listError")]);
      });
    return () => {
      active = false;
    };
  }, [t]);

  function update(key: keyof SettingsDraft, value: string | boolean) {
    setSettings((current) => ({ ...current, [key]: value }));
    setStatus("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch("/api/admin/backup-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = (await response.json().catch(() => ({}))) as BackupPublicSettings & { error?: string };
      if (!response.ok) throw new Error(data.error || t("saveError"));
      setSettings((current) => ({ ...current, ...data, driveClientSecret: "", driveRefreshToken: "", s3AccessKeyId: "", s3SecretAccessKey: "", clearDriveCredentials: false, clearS3Credentials: false }));
      setStatus(t("saved"));
      await loadBackups();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("saveError"));
    } finally {
      setSaving(false);
    }
  }

  async function create(destination: "download" | "drive" | "s3") {
    setBusy(true);
    setError("");
    setStatus(t("working"));
    try {
      const response = await fetch("/api/admin/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: destination }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || t("createError"));
      }
      if (destination === "download") {
        const archive = await response.blob();
        const disposition = response.headers.get("content-disposition") ?? "";
        const filename = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? `umpt-backup-${new Date().toISOString().slice(0, 10)}.umptbackup`;
        const url = URL.createObjectURL(archive);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      setStatus(destination === "download" ? t("downloadReady") : t("created"));
      if (destination !== "download") await loadBackups();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("createError"));
    } finally {
      setBusy(false);
    }
  }

  async function runAutoNow() {
    setBusy(true);
    setError("");
    setStatus(t("working"));
    try {
      const response = await fetch("/api/admin/backups/auto", { method: "POST" });
      const result = (await response.json().catch(() => ({}))) as BackupListItem & { error?: string; skipped?: string };
      if (!response.ok) throw new Error(result.error || result.skipped || t("createError"));
      setStatus(t("autoDone"));
      setSettings((current) => ({ ...current, lastAutoBackupAt: result.createdAt ?? current.lastAutoBackupAt }));
      await loadBackups();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("createError"));
    } finally {
      setBusy(false);
    }
  }

  async function restore(source: { provider: "drive" | "s3"; id: string }) {
    if (!window.confirm(t("confirmRestore"))) return;
    setBusy(true);
    setError("");
    setStatus(t("working"));
    try {
      const response = await fetch("/api/admin/backups", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(source),
      });
      const result = (await response.json().catch(() => ({}))) as { created?: number; skipped?: number; warnings?: string[]; error?: string };
      if (!response.ok) throw new Error(result.error || t("restoreError"));
      setStatus(t("restoreDone", { created: result.created ?? 0, skipped: result.skipped ?? 0 }));
      setWarnings(result.warnings ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("restoreError"));
    } finally {
      setBusy(false);
    }
  }

  async function restoreFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".umptbackup")) {
      setError(t("invalidFile"));
      return;
    }
    if (!window.confirm(t("confirmRestore"))) return;
    setBusy(true);
    setError("");
    setStatus(t("working"));
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/admin/backups", { method: "PUT", body: form });
      const result = (await response.json().catch(() => ({}))) as { created?: number; skipped?: number; warnings?: string[]; error?: string };
      if (!response.ok) throw new Error(result.error || t("restoreError"));
      setStatus(t("restoreDone", { created: result.created ?? 0, skipped: result.skipped ?? 0 }));
      setWarnings(result.warnings ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("restoreError"));
    } finally {
      setBusy(false);
    }
  }

  function field(key: keyof SettingsDraft, label: string, type = "text", placeholder = "") {
    return (
      <div key={key}>
        <label htmlFor={`backup-${key}`} className={labelClass}>{label}</label>
        <input
          id={`backup-${key}`}
          type={type}
          autoComplete="off"
          value={String(settings[key])}
          placeholder={placeholder}
          onChange={(event) => update(key, event.target.value)}
          className={inputClass}
        />
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {error ? <p role="alert" className="border-s-4 border-new bg-panel px-4 py-3 text-[14px] text-new">{error}</p> : null}
      {status ? <p role="status" className="border-s-4 border-edition bg-panel px-4 py-3 text-[14px] text-text">{status}</p> : null}
      {!settings.encryptionConfigured ? (
        <p role="alert" className="border-s-4 border-new bg-panel px-4 py-3 text-[14px] text-text">{t("encryptionMissing")}</p>
      ) : null}
      <form onSubmit={save} className="space-y-6">
        <Panel title={t("driveTitle")}>
          <p className="mb-4 text-[13px] text-muted">{t("driveHint")}</p>
          <div className="grid gap-4 md:grid-cols-2">
            {field("driveClientId", t("clientId"))}
            {field("driveClientSecret", t("clientSecret"), "password", t("secretUnchanged"))}
            {field("driveRefreshToken", t("refreshToken"), "password", t("secretUnchanged"))}
            {field("driveFolderId", t("folderId"))}
          </div>
          <label className="mt-4 flex items-center gap-2 text-[13px] text-text">
            <input type="checkbox" checked={settings.clearDriveCredentials} onChange={(event) => update("clearDriveCredentials", event.target.checked)} />
            {t("clearDrive")}
          </label>
        </Panel>

        <Panel title={t("s3Title")}>
          <p className="mb-4 text-[13px] text-muted">{t("s3Hint")}</p>
          <div className="grid gap-4 md:grid-cols-2">
            {field("s3Endpoint", t("endpoint"), "url", "https://<account>.r2.cloudflarestorage.com")}
            {field("s3Bucket", t("bucket"))}
            {field("s3Region", t("region"), "text", "auto")}
            {field("s3Prefix", t("prefix"))}
            {field("s3AccessKeyId", t("accessKey"), "password", t("secretUnchanged"))}
            {field("s3SecretAccessKey", t("secretKey"), "password", t("secretUnchanged"))}
          </div>
          <label className="mt-4 flex items-center gap-2 text-[13px] text-text">
            <input type="checkbox" checked={settings.clearS3Credentials} onChange={(event) => update("clearS3Credentials", event.target.checked)} />
            {t("clearS3")}
          </label>
        </Panel>
        <Panel title={t("scheduleTitle")}>
          <p className="mb-4 text-[13px] text-muted">{t("scheduleHint")}</p>
          <label className="flex items-center gap-2 text-[14px] font-semibold text-text">
            <input
              type="checkbox"
              checked={settings.scheduleEnabled}
              disabled={!settings.s3Configured && !settings.driveConnected}
              onChange={(event) => update("scheduleEnabled", event.target.checked)}
            />
            {t("scheduleEnable")}
          </label>
          {!settings.s3Configured && !settings.driveConnected ? (
            <p className="mt-2 text-[12px] text-muted">{t("scheduleNeedsDestination")}</p>
          ) : null}
          <div className="mt-4 max-w-xs">
            <label htmlFor="backup-scheduleFrequency" className={labelClass}>{t("scheduleFrequency")}</label>
            <select
              id="backup-scheduleFrequency"
              value={settings.scheduleFrequency}
              onChange={(event) => update("scheduleFrequency", event.target.value)}
              className={inputClass}
            >
              <option value="daily">{t("daily")}</option>
              <option value="weekly">{t("weekly")}</option>
            </select>
          </div>
          <p className="mt-4 text-[13px] text-muted">
            {t("scheduleLast")}: <span className="font-semibold text-text">{settings.lastAutoBackupAt ? new Date(settings.lastAutoBackupAt).toLocaleString() : t("never")}</span>
          </p>
          <button
            type="button"
            disabled={busy || saving || !settings.encryptionConfigured || (!settings.s3Configured && !settings.driveConnected)}
            onClick={() => void runAutoNow()}
            className="mt-4 border border-rule px-4 py-2 text-[13px] font-semibold text-text hover:bg-panel disabled:opacity-50"
          >
            {t("runAutoNow")}
          </button>
        </Panel>

        <button type="submit" disabled={saving || busy} className="bg-link px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-link-hover disabled:opacity-60">
          {saving ? t("saving") : t("save")}
        </button>
      </form>

      <Panel title={t("createTitle")}>
        <p className="mb-4 text-[13px] text-muted">{t("encryptedHint")}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || saving || !settings.encryptionConfigured} onClick={() => void create("download")} className="border border-rule px-4 py-2 text-[13px] font-semibold text-text hover:bg-panel disabled:opacity-50">{t("download")}</button>
          <button type="button" disabled={busy || saving || !settings.encryptionConfigured || !settings.driveConnected} onClick={() => void create("drive")} className="border border-rule px-4 py-2 text-[13px] font-semibold text-text hover:bg-panel disabled:opacity-50">{t("saveDrive")}</button>
          <button type="button" disabled={busy || saving || !settings.encryptionConfigured || !settings.s3Configured} onClick={() => void create("s3")} className="border border-rule px-4 py-2 text-[13px] font-semibold text-text hover:bg-panel disabled:opacity-50">{t("saveS3")}</button>
        </div>
      </Panel>

      <Panel title={t("restoreTitle")}>
        <p className="mb-4 text-[13px] text-muted">{t("restoreHint")}</p>
        <div className="mb-5">
          <input ref={fileInput} type="file" accept=".umptbackup,application/vnd.umpt.backup" onChange={restoreFile} className="block max-w-full text-[13px] text-text file:me-3 file:border file:border-rule file:bg-white file:px-3 file:py-2 file:text-[13px] file:font-semibold file:text-text" />
        </div>
        {backups.length ? (
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[620px] border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-rule text-left text-[12px] text-muted">
                  <th scope="col" className="py-2 pe-4 font-semibold">{t("colName")}</th>
                  <th scope="col" className="py-2 pe-4 font-semibold">{t("colProvider")}</th>
                  <th scope="col" className="py-2 pe-4 font-semibold">{t("colDate")}</th>
                  <th scope="col" className="py-2 pe-4 text-right font-semibold">{t("colSize")}</th>
                  <th scope="col" className="py-2"><span className="sr-only">{t("restore")}</span></th>
                </tr>
              </thead>
              <tbody>
                {backups.map((backup) => (
                  <tr key={`${backup.provider}:${backup.id}`} className="border-b border-rule last:border-0">
                    <td className="max-w-[300px] break-all py-2.5 pe-4 font-semibold text-text">{backup.name}</td>
                    <td className="whitespace-nowrap py-2.5 pe-4 text-muted">{backup.provider === "drive" ? t("googleDrive") : t("s3Compatible")}</td>
                    <td className="whitespace-nowrap py-2.5 pe-4 tabular-nums text-muted">{backup.createdAt ? new Date(backup.createdAt).toLocaleString() : t("dateUnknown")}</td>
                    <td className="whitespace-nowrap py-2.5 pe-4 text-right tabular-nums text-muted">{backup.size ? `${(backup.size / 1024 / 1024).toFixed(1)} MB` : t("sizeUnknown")}</td>
                    <td className="py-2.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={`/api/admin/backups?provider=${encodeURIComponent(backup.provider)}&id=${encodeURIComponent(backup.id)}`}
                          title={t("downloadBackup")}
                          aria-label={t("downloadBackup")}
                          className="inline-flex items-center border border-rule p-2 text-text hover:bg-panel"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" y1="15" x2="12" y2="3" />
                          </svg>
                        </a>
                        <button type="button" disabled={busy || saving} onClick={() => void restore({ provider: backup.provider, id: backup.id })} className="border border-rule px-3 py-1.5 text-[13px] font-semibold text-text hover:bg-panel disabled:opacity-50">{t("restore")}</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mb-5 text-[13px] text-muted">{t("empty")}</p>
        )}
        {warnings.length ? (
          <div className="mt-4 space-y-1 border-t border-rule pt-3">
            {warnings.map((warning, index) => <p key={`${index}:${warning}`} className="text-[12px] text-muted">{warning}</p>)}
          </div>
        ) : null}
      </Panel>
      <p className="max-w-3xl text-[12px] leading-5 text-muted">{t("limitations")}</p>
      <button type="button" onClick={() => void loadBackups()} disabled={busy || saving} className="text-[13px] font-semibold text-link underline underline-offset-2 disabled:opacity-50">{t("refresh")}</button>
    </div>
  );
}
