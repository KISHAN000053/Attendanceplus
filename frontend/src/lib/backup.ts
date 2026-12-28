// Backup / restore — export all tables as JSON, import validates & re-inserts.
// Uses SAF-based sharing on native.

import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

import { getDB } from "../db";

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

type BackupValue = string | number | null;
type BackupRow = Record<string, BackupValue>;

// SQL identifiers must come from our schema, never from an imported file.
const DATA_COLUMNS = {
  semester: ["id", "name", "number", "start_date", "end_date", "is_active", "created_at"],
  course: ["id", "semester_id", "name", "code", "faculty", "credits", "target_attendance", "color", "same_location", "default_location", "created_at"],
  weekly_schedule: ["id", "course_id", "weekday", "start_time", "end_time", "location"],
  class_session: ["id", "course_id", "schedule_id", "date", "start_time", "end_time", "location", "status", "note"],
  holiday: ["id", "semester_id", "name", "description", "type", "start_date", "end_date"],
  resource: ["id", "course_id", "kind", "name", "mime", "file_uri", "link_url", "link_kind", "size", "created_at"],
  user_profile: ["id", "name", "roll_no", "phone", "email", "institute", "department", "avatar"],
} as const;
type DataTable = keyof typeof DATA_COLUMNS;
const DATA_TABLES = Object.keys(DATA_COLUMNS) as DataTable[];
const REQUIRED_COLUMNS: Record<DataTable, readonly string[]> = {
  semester: ["id", "name", "number", "start_date", "end_date", "created_at"],
  course: ["id", "semester_id", "name", "created_at"],
  weekly_schedule: ["id", "course_id", "weekday", "start_time", "end_time"],
  class_session: ["id", "course_id", "date", "start_time", "end_time"],
  holiday: ["id", "semester_id", "name", "type", "start_date", "end_date"],
  resource: ["id", "course_id", "kind", "name", "created_at"],
  user_profile: ["id"],
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readBackupRows(payload: Record<string, unknown>, version: number) {
  const rows = {} as Record<DataTable, BackupRow[]>;
  for (const table of DATA_TABLES) {
    const value = payload[table];
    // Earlier exports may lack optional resources/profile. Core attendance
    // tables are mandatory in every version, even when empty.
    if (version === 1 && value === undefined && (table === "resource" || table === "user_profile")) {
      rows[table] = [];
      continue;
    }
    if (!Array.isArray(value)) throw new Error("Missing or invalid table");
    const ids = new Set<number>();
    rows[table] = value.map((row: unknown) => {
      if (!isObject(row) || typeof row.id !== "number" || !Number.isSafeInteger(row.id) ||
          row.id <= 0 || ids.has(row.id) || (table === "user_profile" && row.id !== 1)) {
        throw new Error("Invalid or duplicate row ID");
      }
      for (const key of Object.keys(row)) {
        const cell = row[key];
        if (!(DATA_COLUMNS[table] as readonly string[]).includes(key) ||
            !(cell === null || typeof cell === "string" ||
              (typeof cell === "number" && Number.isFinite(cell)))) {
          throw new Error("Invalid backup row");
        }
      }
      if (REQUIRED_COLUMNS[table].some((key) => row[key] === undefined || row[key] === null)) {
        throw new Error("Missing required value");
      }
      ids.add(row.id);
      return row as BackupRow;
    });
  }
  // Validate foreign-key references even in the in-memory web preview.
  const semesters = new Set(rows.semester.map((row) => row.id));
  const courses = new Set(rows.course.map((row) => row.id));
  const schedules = new Set(rows.weekly_schedule.map((row) => row.id));
  if ([...rows.course, ...rows.holiday].some((row) => !semesters.has(row.semester_id)) ||
      [...rows.weekly_schedule, ...rows.class_session, ...rows.resource].some((row) => !courses.has(row.course_id)) ||
      rows.class_session.some((row) => row.schedule_id != null && !schedules.has(row.schedule_id))) {
    throw new Error("Orphaned backup record");
  }
  return rows;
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

  let payload: unknown;
  try {
    payload = JSON.parse(content);
  } catch {
    return { ok: false, message: "Invalid JSON backup file" };
  }
  if (!isObject(payload) || (payload._app !== "Attendance+" && payload._app !== "attendance_plus")) {
    return { ok: false, message: "Not an Attendance+ backup file" };
  }
  const rawVersion = payload._version === undefined ? 1 : payload._version;
  const backupVersion = typeof rawVersion === "number" || typeof rawVersion === "string"
    ? Number(rawVersion) : NaN;
  if (!Number.isInteger(backupVersion) || backupVersion < 1) {
    return { ok: false, message: "Invalid backup version" };
  }
  if (backupVersion > CURRENT_BACKUP_VERSION) {
    return { ok: false, message: "This backup was created by a newer Attendance+ version" };
  }
  let rows: ReturnType<typeof readBackupRows>;
  try {
    rows = readBackupRows(payload, backupVersion);
  } catch {
    return { ok: false, message: "Backup is incomplete or contains invalid records" };
  }

  const db = getDB();
  try {
    // Roll back all replacement writes if any one fails. Keep the live schema
    // metadata, do not drop tables, and restore exact recorded sessions/notes.
    await db.withExclusiveTransactionAsync(async (txn) => {
      for (const table of [...DATA_TABLES].reverse()) {
        await txn.runAsync(`DELETE FROM ${table}`, []);
      }
      for (const table of DATA_TABLES) {
        for (const row of rows[table]) {
          const keys = Object.keys(row);
          const placeholders = keys.map(() => "?").join(", ");
          await txn.runAsync(
            `INSERT INTO ${table} (${keys.join(", ")}) VALUES (${placeholders})`,
            keys.map((key) => row[key]),
          );
        }
      }
      await txn.runAsync("INSERT OR IGNORE INTO user_profile (id) VALUES (1)", []);
      // The exclusive Expo SQLite transaction uses a separate connection:
      // its foreign_keys pragma may be off, so explicitly check before commit.
      if ((await txn.getAllAsync("PRAGMA foreign_key_check")).length !== 0) {
        throw new Error("Invalid backup references");
      }
    });
  } catch {
    return { ok: false, message: "Restore failed; existing data was kept" };
  }
  return { ok: true, message: "Backup restored" };
}
