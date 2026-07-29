// Repository — all DB reads/writes go through here.
// Session generation from weekly schedules × semester date range.

import {
  AttendanceStatus,
  ClassSession,
  Course,
  getDB,
  Holiday,
  HolidayType,
  LinkKind,
  Resource,
  Semester,
  UserProfile,
  WeeklySchedule,
} from ".";
import { addDays, eachDay, fromISODate, toISODate } from "../lib/date";

// -------- Semester --------

export async function createSemester(input: {
  name: string;
  number: number;
  start_date: string;
  end_date: string;
}): Promise<number> {
  const db = getDB();
  // Deactivate others.
  await db.runAsync(`UPDATE semester SET is_active = 0`);
  const result = await db.runAsync(
    `INSERT INTO semester (name, number, start_date, end_date, is_active, created_at)
     VALUES (?, ?, ?, ?, 1, ?)`,
    [input.name, input.number, input.start_date, input.end_date, new Date().toISOString()],
  );
  return result.lastInsertRowId as number;
}

export async function updateSemester(id: number, patch: Partial<Semester>): Promise<void> {
  const db = getDB();
  const fields = ["name", "number", "start_date", "end_date"] as const;
  const sets: string[] = [];
  const vals: (string | number)[] = [];
  for (const f of fields) {
    if (patch[f] !== undefined) {
      sets.push(`${f} = ?`);
      vals.push(patch[f] as string | number);
    }
  }
  if (!sets.length) return;
  vals.push(id);
  await db.runAsync(`UPDATE semester SET ${sets.join(", ")} WHERE id = ?`, vals);
}

export async function getActiveSemester(): Promise<Semester | null> {
  const db = getDB();
  const row = await db.getFirstAsync<Semester>(
    `SELECT * FROM semester WHERE is_active = 1 ORDER BY id DESC LIMIT 1`,
  );
  return row ?? null;
}

export async function listSemesters(): Promise<Semester[]> {
  const db = getDB();
  return db.getAllAsync<Semester>(`SELECT * FROM semester ORDER BY id DESC`);
}

// -------- Course --------

export async function createCourse(input: {
  semester_id: number;
  name: string;
  code?: string | null;
  faculty?: string | null;
  credits?: number | null;
  target_attendance?: number;
  color?: string | null;
  same_location?: boolean;
  default_location?: string | null;
}): Promise<number> {
  const db = getDB();
  const result = await db.runAsync(
    `INSERT INTO course
       (semester_id, name, code, faculty, credits, target_attendance, color, same_location, default_location, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.semester_id,
      input.name,
      input.code ?? null,
      input.faculty ?? null,
      input.credits ?? null,
      input.target_attendance ?? 75,
      input.color ?? null,
      input.same_location ? 1 : 0,
      input.default_location ?? null,
      new Date().toISOString(),
    ],
  );
  return result.lastInsertRowId as number;
}

export async function updateCourse(
  id: number,
  patch: {
    name?: string;
    code?: string | null;
    faculty?: string | null;
    credits?: number | null;
    target_attendance?: number;
    color?: string | null;
    same_location?: boolean;
    default_location?: string | null;
  },
): Promise<void> {
  const db = getDB();
  const sets: string[] = [];
  const vals: (string | number | null)[] = [];
  const map: Record<string, string | number | null | undefined> = {
    name: patch.name,
    code: patch.code,
    faculty: patch.faculty,
    credits: patch.credits,
    target_attendance: patch.target_attendance,
    color: patch.color,
    same_location: patch.same_location === undefined ? undefined : patch.same_location ? 1 : 0,
    default_location: patch.default_location,
  };
  for (const k of Object.keys(map)) {
    if (map[k] !== undefined) {
      sets.push(`${k} = ?`);
      vals.push(map[k] as string | number | null);
    }
  }
  if (!sets.length) return;
  vals.push(id);
  await db.runAsync(`UPDATE course SET ${sets.join(", ")} WHERE id = ?`, vals);
}

export async function deleteCourse(id: number): Promise<void> {
  const db = getDB();
  await db.runAsync(`DELETE FROM course WHERE id = ?`, [id]);
}

export async function listCourses(semesterId: number): Promise<Course[]> {
  const db = getDB();
  return db.getAllAsync<Course>(
    `SELECT * FROM course WHERE semester_id = ? ORDER BY created_at ASC`,
    [semesterId],
  );
}

export async function getCourse(id: number): Promise<Course | null> {
  const db = getDB();
  const row = await db.getFirstAsync<Course>(`SELECT * FROM course WHERE id = ?`, [id]);
  return row ?? null;
}

// -------- Weekly schedule --------

export async function addSchedule(input: {
  course_id: number;
  weekday: number;
  start_time: string;
  end_time: string;
  location?: string | null;
}): Promise<number> {
  const db = getDB();
  const result = await db.runAsync(
    `INSERT INTO weekly_schedule (course_id, weekday, start_time, end_time, location)
     VALUES (?, ?, ?, ?, ?)`,
    [input.course_id, input.weekday, input.start_time, input.end_time, input.location ?? null],
  );
  return result.lastInsertRowId as number;
}

export async function listSchedules(courseId: number): Promise<WeeklySchedule[]> {
  const db = getDB();
  return db.getAllAsync<WeeklySchedule>(
    `SELECT * FROM weekly_schedule WHERE course_id = ? ORDER BY weekday, start_time`,
    [courseId],
  );
}

export async function deleteSchedule(id: number): Promise<void> {
  const db = getDB();
  await db.runAsync(`DELETE FROM weekly_schedule WHERE id = ?`, [id]);
}

export async function replaceSchedules(
  courseId: number,
  entries: {
    weekday: number;
    start_time: string;
    end_time: string;
    location?: string | null;
  }[],
): Promise<void> {
  const db = getDB();
  await db.runAsync(`DELETE FROM weekly_schedule WHERE course_id = ?`, [courseId]);
  for (const e of entries) {
    await db.runAsync(
      `INSERT INTO weekly_schedule (course_id, weekday, start_time, end_time, location)
       VALUES (?, ?, ?, ?, ?)`,
      [courseId, e.weekday, e.start_time, e.end_time, e.location ?? null],
    );
  }
}

// -------- Holiday --------

export async function addHoliday(input: {
  semester_id: number;
  name: string;
  description?: string | null;
  type: HolidayType;
  start_date: string;
  end_date: string;
}): Promise<number> {
  const db = getDB();
  const r = await db.runAsync(
    `INSERT INTO holiday (semester_id, name, description, type, start_date, end_date)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      input.semester_id,
      input.name,
      input.description ?? null,
      input.type,
      input.start_date,
      input.end_date,
    ],
  );
  return r.lastInsertRowId as number;
}

export async function listHolidays(semesterId: number): Promise<Holiday[]> {
  const db = getDB();
  return db.getAllAsync<Holiday>(
    `SELECT * FROM holiday WHERE semester_id = ? ORDER BY start_date`,
    [semesterId],
  );
}

export async function deleteHoliday(id: number): Promise<void> {
  const db = getDB();
  await db.runAsync(`DELETE FROM holiday WHERE id = ?`, [id]);
}

export async function holidaysOnDate(semesterId: number, iso: string): Promise<Holiday[]> {
  const db = getDB();
  return db.getAllAsync<Holiday>(
    `SELECT * FROM holiday WHERE semester_id = ? AND ? BETWEEN start_date AND end_date`,
    [semesterId, iso],
  );
}

export async function isDateFullBlockingHoliday(
  semesterId: number,
  iso: string,
): Promise<boolean> {
  // Short / Long holidays cancel classes; Exam & Event do not.
  const db = getDB();
  const row = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) as c FROM holiday
     WHERE semester_id = ? AND type IN ('short','long')
     AND ? BETWEEN start_date AND end_date`,
    [semesterId, iso],
  );
  return (row?.c ?? 0) > 0;
}

// -------- Class Sessions --------

export interface SessionWithCourse extends ClassSession {
  course_name: string;
  course_code: string | null;
  course_faculty: string | null;
  course_target: number;
}

export async function listSessionsOn(
  date: string,
  semesterId?: number,
): Promise<SessionWithCourse[]> {
  const db = getDB();
  const sql = `
    SELECT cs.*, c.name as course_name, c.code as course_code,
           c.faculty as course_faculty, c.target_attendance as course_target
    FROM class_session cs
    JOIN course c ON c.id = cs.course_id
    ${semesterId ? "WHERE c.semester_id = ? AND cs.date = ?" : "WHERE cs.date = ?"}
    ORDER BY cs.start_time ASC
  `;
  const params = semesterId ? [semesterId, date] : [date];
  return db.getAllAsync<SessionWithCourse>(sql, params);
}

export async function setSessionStatus(
  id: number,
  status: AttendanceStatus,
): Promise<void> {
  const db = getDB();
  await db.runAsync(`UPDATE class_session SET status = ? WHERE id = ?`, [status, id]);
}

export async function setSessionNote(id: number, note: string): Promise<void> {
  const db = getDB();
  await db.runAsync(`UPDATE class_session SET note = ? WHERE id = ?`, [note, id]);
}

export async function updateSession(
  id: number,
  patch: {
    start_time?: string;
    end_time?: string;
    location?: string | null;
    status?: AttendanceStatus;
    note?: string | null;
  },
): Promise<void> {
  const db = getDB();
  const sets: string[] = [];
  const vals: (string | number | null)[] = [];
  const keys = ["start_time", "end_time", "location", "status", "note"] as const;
  for (const k of keys) {
    if (patch[k] !== undefined) {
      sets.push(`${k} = ?`);
      vals.push(patch[k] as string | null);
    }
  }
  if (!sets.length) return;
  vals.push(id);
  await db.runAsync(`UPDATE class_session SET ${sets.join(", ")} WHERE id = ?`, vals);
}

// Rebuild sessions for a course based on its weekly schedules & active semester,
// preserving existing status/note where session (course_id, date, start_time) matches.
export async function regenerateSessionsForCourse(courseId: number): Promise<void> {
  const db = getDB();
  const course = await getCourse(courseId);
  if (!course) return;
  const sem = await db.getFirstAsync<Semester>(
    `SELECT * FROM semester WHERE id = ?`,
    [course.semester_id],
  );
  if (!sem) return;
  const schedules = await listSchedules(courseId);
  if (!schedules.length) {
    // No schedule -> delete unmarked sessions.
    await db.runAsync(
      `DELETE FROM class_session WHERE course_id = ? AND status = 'unmarked'`,
      [courseId],
    );
    return;
  }

  // Read existing (to preserve manual edits/marks).
  const existing = await db.getAllAsync<ClassSession>(
    `SELECT * FROM class_session WHERE course_id = ?`,
    [courseId],
  );
  const byKey = new Map<string, ClassSession>();
  for (const s of existing) byKey.set(`${s.date}|${s.start_time}`, s);

  const days = eachDay(sem.start_date, sem.end_date);
  const wantedKeys = new Set<string>();

  for (const iso of days) {
    const blocked = await isDateFullBlockingHoliday(sem.id, iso);
    if (blocked) continue;
    const wd = fromISODate(iso).getDay();
    const todays = schedules.filter((s) => s.weekday === wd);
    for (const s of todays) {
      const key = `${iso}|${s.start_time}`;
      wantedKeys.add(key);
      const prev = byKey.get(key);
      const location = s.location ?? course.default_location ?? null;
      if (prev) {
        // update times/location, keep status & note.
        await db.runAsync(
          `UPDATE class_session
           SET schedule_id = ?, end_time = ?, location = COALESCE(?, location)
           WHERE id = ?`,
          [s.id, s.end_time, location, prev.id],
        );
      } else {
        await db.runAsync(
          `INSERT INTO class_session
             (course_id, schedule_id, date, start_time, end_time, location, status, note)
           VALUES (?, ?, ?, ?, ?, ?, 'unmarked', NULL)`,
          [courseId, s.id, iso, s.start_time, s.end_time, location],
        );
      }
    }
  }

  // Delete stale unmarked sessions no longer in the schedule.
  for (const s of existing) {
    const key = `${s.date}|${s.start_time}`;
    if (!wantedKeys.has(key) && s.status === "unmarked") {
      await db.runAsync(`DELETE FROM class_session WHERE id = ?`, [s.id]);
    }
  }
}

export async function regenerateAllSessions(): Promise<void> {
  const sem = await getActiveSemester();
  if (!sem) return;
  const courses = await listCourses(sem.id);
  for (const c of courses) {
    await regenerateSessionsForCourse(c.id);
  }
}

// -------- Stats --------

export interface CourseStats {
  course_id: number;
  present: number;
  absent: number;
  cancelled: number;
  unmarked: number;
  total_held: number; // present + absent
  percentage: number; // present / (present + absent)
}

export async function courseStats(courseId: number): Promise<CourseStats> {
  const db = getDB();
  const row = await db.getFirstAsync<{
    present: number;
    absent: number;
    cancelled: number;
    unmarked: number;
  }>(
    `SELECT
       SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present,
       SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent,
       SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
       SUM(CASE WHEN status = 'unmarked' THEN 1 ELSE 0 END) as unmarked
     FROM class_session WHERE course_id = ?`,
    [courseId],
  );
  const present = row?.present ?? 0;
  const absent = row?.absent ?? 0;
  const cancelled = row?.cancelled ?? 0;
  const unmarked = row?.unmarked ?? 0;
  const total_held = present + absent;
  const percentage = total_held === 0 ? 0 : (present / total_held) * 100;
  return { course_id: courseId, present, absent, cancelled, unmarked, total_held, percentage };
}

export interface OverallStats {
  present: number;
  absent: number;
  cancelled: number;
  unmarked: number;
  total_held: number;
  percentage: number;
}

export async function overallStats(semesterId: number): Promise<OverallStats> {
  const db = getDB();
  const row = await db.getFirstAsync<{
    present: number;
    absent: number;
    cancelled: number;
    unmarked: number;
  }>(
    `SELECT
       SUM(CASE WHEN cs.status = 'present' THEN 1 ELSE 0 END) as present,
       SUM(CASE WHEN cs.status = 'absent' THEN 1 ELSE 0 END) as absent,
       SUM(CASE WHEN cs.status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
       SUM(CASE WHEN cs.status = 'unmarked' THEN 1 ELSE 0 END) as unmarked
     FROM class_session cs
     JOIN course c ON c.id = cs.course_id
     WHERE c.semester_id = ?`,
    [semesterId],
  );
  const present = row?.present ?? 0;
  const absent = row?.absent ?? 0;
  const cancelled = row?.cancelled ?? 0;
  const unmarked = row?.unmarked ?? 0;
  const total_held = present + absent;
  const percentage = total_held === 0 ? 0 : (present / total_held) * 100;
  return { present, absent, cancelled, unmarked, total_held, percentage };
}

// Aggregate day counts (for calendar dots).
export async function calendarMonthEvents(
  semesterId: number,
  yearMonthPrefix: string,  // "YYYY-MM"
): Promise<{
  sessionsByDate: Record<string, number>;
  holidayByDate: Record<string, HolidayType>;
  holidays: Holiday[];
}> {
  const db = getDB();
  const sessions = await db.getAllAsync<{ date: string; c: number }>(
    `SELECT cs.date as date, COUNT(*) as c
     FROM class_session cs
     JOIN course c ON c.id = cs.course_id
     WHERE c.semester_id = ? AND cs.date LIKE ?
     GROUP BY cs.date`,
    [semesterId, `${yearMonthPrefix}-%`],
  );
  const holidays = await db.getAllAsync<Holiday>(
    `SELECT * FROM holiday WHERE semester_id = ? AND
     ( (start_date LIKE ?) OR (end_date LIKE ?) OR (start_date <= ? AND end_date >= ?) )`,
    [
      semesterId,
      `${yearMonthPrefix}-%`,
      `${yearMonthPrefix}-%`,
      `${yearMonthPrefix}-31`,
      `${yearMonthPrefix}-01`,
    ],
  );

  const sessionsByDate: Record<string, number> = {};
  for (const s of sessions) sessionsByDate[s.date] = s.c;

  const holidayByDate: Record<string, HolidayType> = {};
  const priority: Record<HolidayType, number> = { exam: 5, event: 4, long: 3, short: 2, planning: 1 };
  for (const h of holidays) {
    // Fill every day in range that falls in this month.
    let d = fromISODate(h.start_date);
    const end = fromISODate(h.end_date);
    while (d <= end) {
      const iso = toISODate(d);
      if (iso.startsWith(yearMonthPrefix)) {
        const prev = holidayByDate[iso];
        if (!prev || priority[h.type] > priority[prev]) holidayByDate[iso] = h.type;
      }
      d = addDays(d, 1);
    }
  }

  return { sessionsByDate, holidayByDate, holidays };
}

// -------- Resources --------

export async function addResource(input: {
  course_id: number;
  kind: "file";
  name: string;
  mime: string | null;
  file_uri: string;
  size: number | null;
}): Promise<number>;
export async function addResource(input: {
  course_id: number;
  kind: "link";
  name: string;
  link_url: string;
  link_kind: LinkKind;
}): Promise<number>;
export async function addResource(input: {
  course_id: number;
  kind: "file" | "link";
  name: string;
  mime?: string | null;
  file_uri?: string;
  link_url?: string;
  link_kind?: LinkKind;
  size?: number | null;
}): Promise<number> {
  const db = getDB();
  const r = await db.runAsync(
    `INSERT INTO resource
       (course_id, kind, name, mime, file_uri, link_url, link_kind, size, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.course_id,
      input.kind,
      input.name,
      input.mime ?? null,
      input.file_uri ?? null,
      input.link_url ?? null,
      input.link_kind ?? null,
      input.size ?? null,
      new Date().toISOString(),
    ],
  );
  return r.lastInsertRowId as number;
}

export async function listResources(courseId: number): Promise<Resource[]> {
  const db = getDB();
  return db.getAllAsync<Resource>(
    `SELECT * FROM resource WHERE course_id = ? ORDER BY created_at DESC`,
    [courseId],
  );
}

export async function deleteResource(id: number): Promise<void> {
  const db = getDB();
  await db.runAsync(`DELETE FROM resource WHERE id = ?`, [id]);
}

export async function renameResource(id: number, name: string): Promise<void> {
  const db = getDB();
  await db.runAsync(`UPDATE resource SET name = ? WHERE id = ?`, [name, id]);
}

// -------- Profile --------

export async function getProfile(): Promise<UserProfile> {
  const db = getDB();
  const row = await db.getFirstAsync<UserProfile>(`SELECT * FROM user_profile WHERE id = 1`);
  return (
    row ?? {
      id: 1,
      name: null,
      roll_no: null,
      phone: null,
      email: null,
      institute: null,
      department: null,
      avatar: null,
    }
  );
}

export async function saveProfile(p: Partial<UserProfile>): Promise<void> {
  const db = getDB();
  const keys = ["name", "roll_no", "phone", "email", "institute", "department", "avatar"] as const;
  const sets: string[] = [];
  const vals: (string | null)[] = [];
  for (const k of keys) {
    if (p[k] !== undefined) {
      sets.push(`${k} = ?`);
      vals.push(p[k] as string | null);
    }
  }
  if (!sets.length) return;
  vals.push();
  await db.runAsync(`UPDATE user_profile SET ${sets.join(", ")} WHERE id = 1`, vals);
}
