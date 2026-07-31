// Versioned SQLite migrations for Attendance+.
// Each migration runs once when upgrading from an older schema_version.

import * as SQLite from "expo-sqlite";

export type Migration = {
  version: number;
  description: string;
  up: (db: SQLite.SQLiteDatabase) => Promise<void>;
};

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    description: "Initial schema (handled by SCHEMA_SQL)",
    up: async () => {
      // Base tables are created by SCHEMA_SQL on first init.
    },
  },
  {
    version: 2,
    description: "Add schema_meta offline flags and indexes",
    up: async (db) => {
      await db.execAsync(`
        INSERT OR IGNORE INTO schema_meta (key, value) VALUES ('app_name', 'Attendance+');
        INSERT OR IGNORE INTO schema_meta (key, value) VALUES ('offline_mode', '1');
        CREATE INDEX IF NOT EXISTS idx_class_session_date ON class_session(date);
        CREATE INDEX IF NOT EXISTS idx_class_session_course ON class_session(course_id);
        CREATE INDEX IF NOT EXISTS idx_holiday_dates ON holiday(start_date, end_date);
      `);
    },
  },
];

export async function runMigrations(
  db: SQLite.SQLiteDatabase,
  currentVersion: number,
  targetVersion: number,
): Promise<void> {
  for (const migration of MIGRATIONS) {
    if (migration.version > currentVersion && migration.version <= targetVersion) {
      await migration.up(db);
      await db.runAsync(
        `INSERT INTO schema_meta (key, value) VALUES ('schema_version', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        [String(migration.version)],
      );
    }
  }
}
