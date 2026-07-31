// SQLite schema for Attendance+ (all local, no cloud).

export const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT OR IGNORE INTO schema_meta (key, value) VALUES ('schema_version', '2');
INSERT OR IGNORE INTO schema_meta (key, value) VALUES ('app_name', 'Attendance+');
INSERT OR IGNORE INTO schema_meta (key, value) VALUES ('offline_mode', '1');

CREATE TABLE IF NOT EXISTS semester (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  number INTEGER NOT NULL,
  start_date TEXT NOT NULL,  -- YYYY-MM-DD
  end_date   TEXT NOT NULL,
  is_active  INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS course (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  semester_id INTEGER NOT NULL REFERENCES semester(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  faculty TEXT,
  credits REAL,
  target_attendance REAL NOT NULL DEFAULT 75,
  color TEXT,
  same_location INTEGER NOT NULL DEFAULT 0,
  default_location TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS weekly_schedule (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES course(id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL,  -- 0 Sun, 1 Mon, ... 6 Sat
  start_time TEXT NOT NULL,  -- HH:mm
  end_time TEXT NOT NULL,
  location TEXT
);

CREATE TABLE IF NOT EXISTS class_session (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES course(id) ON DELETE CASCADE,
  schedule_id INTEGER REFERENCES weekly_schedule(id) ON DELETE SET NULL,
  date TEXT NOT NULL,        -- YYYY-MM-DD
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  location TEXT,
  status TEXT NOT NULL DEFAULT 'unmarked',  -- present | absent | cancelled | unmarked
  note TEXT
);

CREATE INDEX IF NOT EXISTS idx_class_session_date ON class_session(date);
CREATE INDEX IF NOT EXISTS idx_class_session_course ON class_session(course_id);

CREATE TABLE IF NOT EXISTS holiday (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  semester_id INTEGER NOT NULL REFERENCES semester(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL,        -- short | long | exam | event
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_holiday_dates ON holiday(start_date, end_date);

CREATE TABLE IF NOT EXISTS resource (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES course(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,        -- file | link
  name TEXT NOT NULL,
  mime TEXT,
  file_uri TEXT,             -- for kind=file (local doc-dir uri)
  link_url TEXT,             -- for kind=link
  link_kind TEXT,            -- youtube | drive | website (for kind=link)
  size INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT,
  roll_no TEXT,
  phone TEXT,
  email TEXT,
  institute TEXT,
  department TEXT,
  avatar TEXT
);
INSERT OR IGNORE INTO user_profile (id) VALUES (1);
`;
