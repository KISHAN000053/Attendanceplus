import * as SQLite from "expo-sqlite";

import { SCHEMA_SQL } from "./schema";

// Types --------------------------------------------------------------------

export type AttendanceStatus = "present" | "absent" | "cancelled" | "unmarked";
export type HolidayType = "short" | "long" | "exam" | "event" | "planning";
export type ResourceKind = "file" | "link";
export type LinkKind = "youtube" | "drive" | "website";

export interface Semester {
  id: number;
  name: string;
  number: number;
  start_date: string;
  end_date: string;
  is_active: number;
  created_at: string;
}

export interface Course {
  id: number;
  semester_id: number;
  name: string;
  code: string | null;
  faculty: string | null;
  credits: number | null;
  target_attendance: number;
  color: string | null;
  same_location: number;
  default_location: string | null;
  created_at: string;
}

export interface WeeklySchedule {
  id: number;
  course_id: number;
  weekday: number;
  start_time: string;
  end_time: string;
  location: string | null;
}

export interface ClassSession {
  id: number;
  course_id: number;
  schedule_id: number | null;
  date: string;
  start_time: string;
  end_time: string;
  location: string | null;
  status: AttendanceStatus;
  note: string | null;
}

export interface Holiday {
  id: number;
  semester_id: number;
  name: string;
  description: string | null;
  type: HolidayType;
  start_date: string;
  end_date: string;
}

export interface Resource {
  id: number;
  course_id: number;
  kind: ResourceKind;
  name: string;
  mime: string | null;
  file_uri: string | null;
  link_url: string | null;
  link_kind: LinkKind | null;
  size: number | null;
  created_at: string;
}

export interface UserProfile {
  id: number;
  name: string | null;
  roll_no: string | null;
  phone: string | null;
  email: string | null;
  institute: string | null;
  department: string | null;
  avatar: string | null;
}

// DB singleton -------------------------------------------------------------

let _db: SQLite.SQLiteDatabase | null = null;

export async function initDB(): Promise<SQLite.SQLiteDatabase> {
  if (_db) return _db;
  const db = await SQLite.openDatabaseAsync("attendance_plus.db");
  await db.execAsync(SCHEMA_SQL);
  _db = db;
  return db;
}

export function getDB(): SQLite.SQLiteDatabase {
  if (!_db) throw new Error("DB not initialised. Call initDB() first.");
  return _db;
}

export async function resetDB() {
  const db = getDB();
  await db.execAsync(`
    DROP TABLE IF EXISTS resource;
    DROP TABLE IF EXISTS class_session;
    DROP TABLE IF EXISTS weekly_schedule;
    DROP TABLE IF EXISTS course;
    DROP TABLE IF EXISTS holiday;
    DROP TABLE IF EXISTS semester;
    DROP TABLE IF EXISTS user_profile;
  `);
  await db.execAsync(SCHEMA_SQL);
}
