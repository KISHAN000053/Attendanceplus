// Backup / restore — export all tables as JSON, import validates & re-inserts.
// Uses SAF-based sharing on native.

import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

import { getDB, resetDB } from "../db";
import { regenerateAllSessions } from "../db/repo";

const CURRENT_BACKUP_VERSION = 2;

const TABLES = [
  "schema_meta",
  "semester",
  "course",
  "weekly_schedule",
  "class_session",
  "holiday",
  "resource",
  "user_profile",
];

export async function exportBackup(): Promise<string> {
  const db = getDB();
  const payload: Record<string, unknown> = {
    _app: "Attendance+",
    _version: CURRENT_BACKUP_VERSION,
    _exported_at: new Date().toISOString(),
  };
  for (const t of TABLES) {
    payload[t] = await db.getAllAsync(`SELECT * FROM ${t}`);
  }
  const json = JSON.stringify(payload, null, 2);
  const filename = `attendance-plus-backup-${Date.now()}.json`;
  const uri = `${FileSystem.documentDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(uri, json, { encoding: FileSystem.EncodingType.UTF8 });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: "application/json", dialogTitle: "Save Backup" });
  }
  return uri;
}

interface BackupPayload {
  _app?: string;
  _version?: number | string;
  [table: string]: unknown;
}

export async function importBackup(): Promise<{ ok: boolean; message: string }> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ["application/json", "text/*", "*/*"],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (picked.canceled) return { ok: false, message: "Cancelled" };
  const file = picked.assets?.[0];
  if (!file) return { ok: false, message: "No file selected" };

  let content: string;
  try {
    content = await FileSystem.readAsStringAsync(file.uri, {
      encoding: FileSystem.EncodingType.UTF8,
    });
  } catch (e) {
    return { ok: false, message: "Failed to read file" };
  }

  let payload: BackupPayload;
  try {
    payload = JSON.parse(content) as BackupPayload;
  } catch (e) {
    return { ok: false, message: "Invalid JSON backup file" };
  }
  const backupVersion = Number(payload._version ?? 1);
  if (payload._app !== "Attendance+" && payload._app !== "attendance_plus") {
    return { ok: false, message: "Not an Attendance+ backup file" };
  }
  if (backupVersion > CURRENT_BACKUP_VERSION) {
    return { ok: false, message: "This backup was created by a newer Attendance+ version" };
  }

  await resetDB();
  const db = getDB();

  for (const t of TABLES) {
    const rows = payload[t] as Record<string, unknown>[] | undefined;
    if (!rows || !Array.isArray(rows) || rows.length === 0) continue;
    for (const row of rows) {
      const keys = Object.keys(row);
      const placeholders = keys.map(() => "?").join(", ");
      const values = keys.map((k) => row[k] as string | number | null);
      await db.runAsync(
        `INSERT OR REPLACE INTO ${t} (${keys.join(", ")}) VALUES (${placeholders})`,
        values,
      );
    }
  }
  await regenerateAllSessions();
  return { ok: true, message: "Backup restored" };
}
