// Web-only fallback DB. Native uses expo-sqlite (see index.ts); on web we
// implement a tiny in-memory store that mimics the subset of the SQLiteDatabase
// API our repo depends on. Data is kept in JS Maps and does NOT persist across
// full reloads — enough to demo the app in the browser preview.

// Re-export the type surfaces the rest of the codebase relies on.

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

// Storage state --------------------------------------------------------------

type Row = Record<string, unknown>;
const store: Record<string, Row[]> = {};
const counters: Record<string, number> = {};

const ALL_TABLES = [
  "semester",
  "course",
  "weekly_schedule",
  "class_session",
  "holiday",
  "resource",
  "user_profile",
];

function seed() {
  for (const t of ALL_TABLES) {
    if (!store[t]) store[t] = [];
    if (counters[t] === undefined) counters[t] = 0;
  }
  if (store.user_profile.length === 0) {
    store.user_profile.push({
      id: 1,
      name: null,
      roll_no: null,
      phone: null,
      email: null,
      institute: null,
      department: null,
      avatar: null,
    });
    counters.user_profile = 1;
  }
}
seed();

function nextId(table: string): number {
  counters[table] = (counters[table] ?? 0) + 1;
  return counters[table];
}

// Fake SQLiteDatabase --------------------------------------------------------

interface RunResult {
  lastInsertRowId: number;
  changes: number;
}

class FakeDB {
  async execAsync(_sql: string): Promise<void> {
    // Multi-statement schema/DDL — noop on web.
    return;
  }

  async runAsync(sql: string, params: unknown[] = []): Promise<RunResult> {
    return run(sql, params);
  }

  async getAllAsync<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    // Backup validation checks references before writes in the web preview.
    if (sql.trim().toLowerCase() === "pragma foreign_key_check") return [];
    return select(sql, params) as T[];
  }

  async withExclusiveTransactionAsync(task: (txn: FakeDB) => Promise<void>): Promise<void> {
    const before = Object.fromEntries(Object.entries(store).map(([table, rows]) => [table, rows.map((row) => ({ ...row }))]));
    const previousCounters = { ...counters };
    try {
      await task(this);
    } catch (error) {
      for (const table of Object.keys(store)) delete store[table];
      Object.assign(store, before);
      for (const table of Object.keys(counters)) delete counters[table];
      Object.assign(counters, previousCounters);
      throw error;
    }
  }

  async getFirstAsync<T>(sql: string, params: unknown[] = []): Promise<T | null> {
    const rows = select(sql, params);
    return (rows[0] ?? null) as T | null;
  }
}

let _db: FakeDB | null = null;

export async function initDB(): Promise<FakeDB> {
  if (!_db) _db = new FakeDB();
  return _db;
}

export function getDB(): FakeDB {
  if (!_db) _db = new FakeDB();
  return _db;
}

export async function resetDB() {
  for (const t of ALL_TABLES) {
    store[t] = [];
    counters[t] = 0;
  }
  seed();
}

// Query executor -------------------------------------------------------------

function normalize(sql: string): string {
  return sql.replace(/\s+/g, " ").trim();
}

function fillParams(sql: string, params: unknown[]): string {
  // Not used for actual replacement — we consume `params` positionally instead.
  // Kept for future debugging.
  let i = 0;
  return sql.replace(/\?/g, () => JSON.stringify(params[i++]));
}

function run(rawSql: string, params: unknown[]): RunResult {
  const sql = normalize(rawSql);
  // INSERT -----------------------------------------------------------------
  let m = sql.match(/^INSERT\s+(?:OR\s+REPLACE\s+|OR\s+IGNORE\s+)?INTO\s+(\w+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)$/i);
  if (m) {
    const table = m[1];
    const cols = m[2].split(",").map((c) => c.trim());
    const values = m[3].split(",").map((v) => v.trim());
    if (!store[table]) store[table] = [];
    const row: Row = {};
    let pIdx = 0;
    values.forEach((val, i) => {
      if (val === "?") row[cols[i]] = params[pIdx++];
      else if (val === "NULL" || val.toLowerCase() === "null") row[cols[i]] = null;
      else if (/^'.*'$/.test(val)) row[cols[i]] = val.slice(1, -1);
      else if (/^\d+$/.test(val)) row[cols[i]] = parseInt(val, 10);
      else row[cols[i]] = val;
    });
    // Handle upsert on user_profile (id=1)
    if (table === "user_profile" && row.id === 1) {
      const idx = store[table].findIndex((r) => r.id === 1);
      if (idx >= 0) {
        // OR IGNORE — keep existing
        return { lastInsertRowId: 1, changes: 0 };
      }
    }
    if (!("id" in row) || row.id === undefined || row.id === null) {
      row.id = nextId(table);
    } else {
      counters[table] = Math.max(counters[table] ?? 0, row.id as number);
    }
    store[table].push(row);
    return { lastInsertRowId: row.id as number, changes: 1 };
  }

  // UPDATE -----------------------------------------------------------------
  m = sql.match(/^UPDATE\s+(\w+)\s+SET\s+(.+?)(?:\s+WHERE\s+(.+))?$/i);
  if (m) {
    const table = m[1];
    const setClause = m[2];
    const whereClause = m[3];
    const rows = store[table] ?? [];
    const setParts = setClause.split(",").map((s) => s.trim());
    let pIdx = 0;
    // We need to count set-clause params first, then where-clause params.
    const setInstructions: { col: string; source: "param" | "literal"; value: unknown }[] = [];
    for (const s of setParts) {
      const [colRaw, ...restParts] = s.split("=");
      const col = colRaw.trim();
      const rhs = restParts.join("=").trim();
      if (rhs === "?") {
        setInstructions.push({ col, source: "param", value: params[pIdx++] });
      } else if (/^COALESCE\(\?,\s*(\w+)\)$/i.test(rhs)) {
        const inner = rhs.match(/^COALESCE\(\?,\s*(\w+)\)$/i)!;
        const fallbackCol = inner[1];
        setInstructions.push({ col, source: "param", value: params[pIdx++] ?? { __coalesce: fallbackCol } });
      } else if (/^\d+$/.test(rhs)) {
        setInstructions.push({ col, source: "literal", value: parseInt(rhs, 10) });
      } else if (/^'.*'$/.test(rhs)) {
        setInstructions.push({ col, source: "literal", value: rhs.slice(1, -1) });
      } else if (rhs === "NULL") {
        setInstructions.push({ col, source: "literal", value: null });
      } else {
        setInstructions.push({ col, source: "literal", value: rhs });
      }
    }
    const whereParamsStart = pIdx;
    const matcher = buildWhereMatcher(whereClause, params, whereParamsStart);
    let changes = 0;
    for (const row of rows) {
      if (matcher(row)) {
        for (const ins of setInstructions) {
          if (ins.value && typeof ins.value === "object" && "__coalesce" in (ins.value as object)) {
            // Keep original if provided value is null
            const fallbackCol = (ins.value as { __coalesce: string }).__coalesce;
            row[ins.col] = row[fallbackCol];
          } else {
            row[ins.col] = ins.value as unknown;
          }
        }
        changes++;
      }
    }
    return { lastInsertRowId: 0, changes };
  }

  // DELETE -----------------------------------------------------------------
  m = sql.match(/^DELETE\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+))?$/i);
  if (m) {
    const table = m[1];
    const whereClause = m[2];
    const rows = store[table] ?? [];
    if (!whereClause) {
      const before = rows.length;
      store[table] = [];
      return { lastInsertRowId: 0, changes: before };
    }
    const matcher = buildWhereMatcher(whereClause, params, 0);
    const before = rows.length;
    store[table] = rows.filter((r) => !matcher(r));
    return { lastInsertRowId: 0, changes: before - store[table].length };
  }

  console.warn("[web-db] Unhandled run SQL:", fillParams(sql, params));
  return { lastInsertRowId: 0, changes: 0 };
}

// Basic WHERE matcher supporting: col = ?, col IN (...), col LIKE ?, col BETWEEN ? AND ?, col > ?, col < ?, col >= ?, col <= ?, plus AND/OR groups.
function buildWhereMatcher(
  whereClause: string | undefined,
  params: unknown[],
  startIdx: number,
): (row: Row) => boolean {
  if (!whereClause) return () => true;
  // Split by AND (naïve — we don't use OR much apart from the calendarMonthEvents holiday query).
  // For that special one we handle separately below.
  let i = startIdx;

  // Special-case: the calendarMonthEvents holiday query with `(A OR B OR C)`
  const complexHoliday = whereClause.match(
    /^semester_id\s*=\s*\?\s+AND\s+\(\s*\(start_date\s+LIKE\s+\?\)\s+OR\s+\(end_date\s+LIKE\s+\?\)\s+OR\s+\(start_date\s+<=\s+\?\s+AND\s+end_date\s+>=\s+\?\)\s*\)$/i,
  );
  if (complexHoliday) {
    const semId = params[i++];
    const p1 = params[i++] as string;
    const p2 = params[i++] as string;
    const p3 = params[i++] as string;
    const p4 = params[i++] as string;
    return (row) => {
      if (row.semester_id !== semId) return false;
      const sd = String(row.start_date);
      const ed = String(row.end_date);
      const a = matchLike(sd, p1);
      const b = matchLike(ed, p2);
      const c = sd <= p3 && ed >= p4;
      return a || b || c;
    };
  }

  const parts = whereClause.split(/\s+AND\s+/i);
  const checks: ((row: Row) => boolean)[] = [];
  for (const partRaw of parts) {
    const part = partRaw.trim();

    // IN (...)
    let m = part.match(/^(\w+)\s+IN\s*\(([^)]+)\)$/i);
    if (m) {
      const col = m[1];
      const items = m[2].split(",").map((v) => v.trim());
      const values = items.map((v) => (v === "?" ? params[i++] : /^'.*'$/.test(v) ? v.slice(1, -1) : v));
      checks.push((row) => values.includes(row[col] as string));
      continue;
    }

    // BETWEEN ? AND ?
    m = part.match(/^\?\s+BETWEEN\s+(\w+)\s+AND\s+(\w+)$/i);
    if (m) {
      const startCol = m[1];
      const endCol = m[2];
      const val = params[i++];
      checks.push((row) => {
        const s = row[startCol] as string;
        const e = row[endCol] as string;
        return (val as string) >= s && (val as string) <= e;
      });
      continue;
    }

    // LIKE
    m = part.match(/^(\w+)\s+LIKE\s+\?$/i);
    if (m) {
      const col = m[1];
      const pat = params[i++] as string;
      checks.push((row) => matchLike(String(row[col] ?? ""), pat));
      continue;
    }

    // Comparison with ?
    m = part.match(/^(\w+)\s*(=|!=|<>|>=|<=|>|<)\s*\?$/);
    if (m) {
      const col = m[1];
      const op = m[2];
      const val = params[i++];
      checks.push((row) => compare(row[col], op, val));
      continue;
    }

    // Comparison with literal
    m = part.match(/^(\w+)\s*(=|!=|<>|>=|<=|>|<)\s*(\d+)$/);
    if (m) {
      const col = m[1];
      const op = m[2];
      const val = parseInt(m[3], 10);
      checks.push((row) => compare(row[col], op, val));
      continue;
    }

    // (cs.date LIKE ?) form for join queries — handled by select() itself.
    // Skip anything else.
    console.warn("[web-db] Unhandled WHERE fragment:", part);
  }
  return (row) => checks.every((c) => c(row));
}

function matchLike(s: string, pat: string): boolean {
  const re = new RegExp(
    "^" + pat.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".") + "$",
  );
  return re.test(s);
}

// Split on top-level AND while skipping AND that belongs to a BETWEEN clause.
function splitByAndOutsideBetween(sql: string): string[] {
  const tokens: string[] = [];
  let cur = "";
  const upper = sql.toUpperCase();
  let i = 0;
  while (i < sql.length) {
    if (upper.startsWith("BETWEEN", i)) {
      // Consume BETWEEN <a> AND <b> as a single unit.
      const rest = sql.slice(i);
      const m = rest.match(/^BETWEEN\s+\S+\s+AND\s+\S+/i);
      if (m) {
        cur += m[0];
        i += m[0].length;
        continue;
      }
    }
    if (upper.startsWith(" AND ", i)) {
      tokens.push(cur.trim());
      cur = "";
      i += 5;
      continue;
    }
    cur += sql[i];
    i++;
  }
  if (cur.trim()) tokens.push(cur.trim());
  return tokens;
}

function compare(a: unknown, op: string, b: unknown): boolean {
  switch (op) {
    case "=":
      return a === b || String(a) === String(b);
    case "!=":
    case "<>":
      return a !== b && String(a) !== String(b);
    case ">":
      return (a as number | string) > (b as number | string);
    case "<":
      return (a as number | string) < (b as number | string);
    case ">=":
      return (a as number | string) >= (b as number | string);
    case "<=":
      return (a as number | string) <= (b as number | string);
    default:
      return false;
  }
}

// SELECT executor ------------------------------------------------------------
function select(rawSql: string, params: unknown[]): Row[] {
  const sql = normalize(rawSql);

  // JOIN query for sessions with course details.
  const sessionJoin = sql.match(
    /^SELECT\s+cs\.\*,\s+c\.name as course_name,\s+c\.code as course_code,\s+c\.faculty as course_faculty,\s+c\.target_attendance as course_target\s+FROM\s+class_session\s+cs\s+JOIN\s+course\s+c\s+ON\s+c\.id\s+=\s+cs\.course_id\s+(WHERE\s+.+?)?\s+ORDER BY\s+cs\.start_time\s+ASC$/i,
  );
  if (sessionJoin) {
    const where = sessionJoin[1];
    let filtered = (store.class_session ?? []).slice();
    if (where) {
      // Formats used:
      //   "WHERE c.semester_id = ? AND cs.date = ?"  (2 params)
      //   "WHERE cs.date = ?"                        (1 param)
      const wm1 = where.match(/^WHERE\s+c\.semester_id\s+=\s+\?\s+AND\s+cs\.date\s+=\s+\?$/i);
      if (wm1) {
        const semId = params[0];
        const date = params[1];
        filtered = filtered.filter((r) => r.date === date);
        filtered = filtered.filter((r) => {
          const c = (store.course ?? []).find((c) => c.id === r.course_id);
          return c && c.semester_id === semId;
        });
      } else if (/^WHERE\s+cs\.date\s+=\s+\?$/i.test(where)) {
        const date = params[0];
        filtered = filtered.filter((r) => r.date === date);
      }
    }
    return filtered
      .map<Row>((r) => {
        const c = (store.course ?? []).find((c) => c.id === r.course_id) as
          | (Course & Row)
          | undefined;
        return {
          ...r,
          course_name: c?.name ?? "",
          course_code: c?.code ?? null,
          course_faculty: c?.faculty ?? null,
          course_target: c?.target_attendance ?? 75,
        };
      })
      .sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));
  }

  // Aggregate query for stats.
  if (
    /SUM\(CASE WHEN status = 'present'/i.test(sql) &&
    /FROM\s+class_session\s+WHERE\s+course_id\s+=\s+\?$/i.test(sql)
  ) {
    const courseId = params[0];
    const rows = (store.class_session ?? []).filter((r) => r.course_id === courseId);
    return [aggregate(rows)];
  }
  // Overall aggregate (with join)
  if (/SUM\(CASE WHEN cs\.status/i.test(sql) && /FROM\s+class_session\s+cs\s+JOIN\s+course/i.test(sql)) {
    const semId = params[0];
    const courseIds = new Set(
      (store.course ?? []).filter((c) => c.semester_id === semId).map((c) => c.id),
    );
    const rows = (store.class_session ?? []).filter((r) => courseIds.has(r.course_id as number));
    return [aggregate(rows)];
  }
  // Aggregate month sessions
  if (
    /SELECT\s+cs\.date as date,\s+COUNT\(\*\) as c\s+FROM\s+class_session\s+cs\s+JOIN\s+course/i.test(sql)
  ) {
    const semId = params[0];
    const like = params[1] as string;
    const courseIds = new Set(
      (store.course ?? []).filter((c) => c.semester_id === semId).map((c) => c.id),
    );
    const filtered = (store.class_session ?? []).filter(
      (r) => courseIds.has(r.course_id as number) && matchLike(String(r.date), like),
    );
    const map: Record<string, number> = {};
    for (const r of filtered) {
      const d = r.date as string;
      map[d] = (map[d] ?? 0) + 1;
    }
    return Object.entries(map).map(([date, c]) => ({ date, c }));
  }

  // Standard SELECT patterns.
  const std = sql.match(
    /^SELECT\s+(.+?)\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+?))?(?:\s+ORDER BY\s+(.+?))?(?:\s+LIMIT\s+(\d+))?$/i,
  );
  if (std) {
    const cols = std[1];
    const table = std[2];
    const where = std[3];
    const orderBy = std[4];
    const limit = std[5] ? parseInt(std[5], 10) : undefined;
    let rows = (store[table] ?? []).slice();
    if (where) {
      const matcher = buildWhereMatcher(where, params, 0);
      rows = rows.filter(matcher);
    }
    // COUNT(*) aggregate — returns a single-row result with column alias.
    const countMatch = cols.match(/^COUNT\(\*\)\s+as\s+(\w+)$/i);
    if (countMatch) {
      const alias = countMatch[1];
      return [{ [alias]: rows.length }];
    }
    if (orderBy) {
      const parts = orderBy.split(",").map((p) => p.trim());
      rows.sort((a, b) => {
        for (const p of parts) {
          const [col, dirRaw] = p.split(/\s+/);
          const dir = (dirRaw ?? "ASC").toUpperCase();
          const av = a[col];
          const bv = b[col];
          if (av === bv) continue;
          const cmp = (av as number | string) > (bv as number | string) ? 1 : -1;
          return dir === "DESC" ? -cmp : cmp;
        }
        return 0;
      });
    }
    if (limit !== undefined) rows = rows.slice(0, limit);
    return rows;
  }

  console.warn("[web-db] Unhandled SELECT:", fillParams(sql, params));
  return [];
}

function aggregate(rows: Row[]) {
  const count = (status: string) => rows.filter((r) => r.status === status).length;
  return {
    present: count("present"),
    absent: count("absent"),
    cancelled: count("cancelled"),
    unmarked: count("unmarked"),
  } as unknown as Row;
}
