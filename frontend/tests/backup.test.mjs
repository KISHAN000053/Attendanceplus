// Test the real importBackup entry point with synthetic SQLite, no native device or real records.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { SCHEMA_SQL } from "../src/db/schema.ts";

const h = (globalThis.__attendanceBackupTest = {});
function stub(source) {
  return { url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true };
}
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "expo-document-picker") return stub("export const getDocumentAsync = async () => ({canceled:false, assets:[{uri:'synthetic.json'}]})");
    if (specifier === "expo-file-system/legacy") return stub("export const EncodingType={UTF8:'utf8'}; export const documentDirectory='synthetic/'; export const readAsStringAsync=async()=>globalThis.__attendanceBackupTest.json; export const writeAsStringAsync=async(_uri, content)=>{globalThis.__attendanceBackupTest.json=content}");
    if (specifier === "expo-sharing") return stub("export const isAvailableAsync=async()=>false");
    if (specifier === "../db" && context.parentURL?.endsWith("/backup.ts")) {
      return stub("export const getDB=()=>globalThis.__attendanceBackupTest.adapter; export const resetDB=()=>globalThis.__attendanceBackupTest.reset()");
    }
    if (specifier === "../db/repo" && context.parentURL?.endsWith("/backup.ts")) return stub("export const regenerateAllSessions=async()=>{}");
    return next(specifier, context);
  },
});
const { importBackup, exportBackup } = await import("../src/lib/backup.ts");

const semester = { id: 2, name: "Synthetic semester", number: 1, start_date: "2026-01-01", end_date: "2026-02-01", is_active: 1, created_at: "2026-01-01" };
const course = { id: 10, semester_id: 2, name: "Synthetic course", created_at: "2026-01-01", target_attendance:75 };
const session = { id: 8, course_id: 10, schedule_id: null, date: "2026-01-02", start_time:"10:00", end_time:"11:00", status:"present", note:"Synthetic attendance note" };
function payload() {
  return { _app:"Attendance+", _version:2, schema_meta:[], semester:[semester], course:[course], weekly_schedule:[], class_session:[session], holiday:[], resource:[], user_profile:[] };
}
function install(t) {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(SCHEMA_SQL);
  sqlite.prepare("INSERT INTO semester(id,name,number,start_date,end_date,created_at) VALUES(1,'Existing synthetic record',1,'2026-01-01','2026-02-01','2026-01-01')").run();
  sqlite.prepare("INSERT INTO course(id,semester_id,name,created_at) VALUES(1,1,'Existing synthetic course','2026-01-01')").run();
  sqlite.prepare("INSERT INTO class_session(id,course_id,date,start_time,end_time,status) VALUES(1,1,'2026-01-02','10:00','11:00','present')").run();
  h.adapter = {
    runAsync: async (sql, values=[]) => sqlite.prepare(sql).run(...values),
    getAllAsync: async (sql, values=[]) => sqlite.prepare(sql).all(...values),
    withExclusiveTransactionAsync: async (task) => {
      sqlite.exec("BEGIN IMMEDIATE");
      try { await task(h.adapter); sqlite.exec("COMMIT"); }
      catch (e) { sqlite.exec("ROLLBACK"); throw e; }
    }
  };
  // Match the old destructive native reset path.
  h.reset = async () => {
    sqlite.exec("DROP TABLE resource; DROP TABLE class_session; DROP TABLE weekly_schedule; DROP TABLE course; DROP TABLE holiday; DROP TABLE semester; DROP TABLE user_profile; DROP TABLE schema_meta;");
    sqlite.exec(SCHEMA_SQL);
  };
  t.after(()=>sqlite.close());
  return sqlite;
}
function existingStillPresent(db) {
  assert.equal(db.prepare("SELECT name FROM semester WHERE id=1").get()?.name, "Existing synthetic record");
  assert.equal(db.prepare("SELECT status FROM class_session WHERE id=1").get()?.status, "present");
}
test("correct app marker with absent tables cannot wipe existing attendance", async t => {
  const db=install(t); h.json=JSON.stringify({_app:"Attendance+", _version:2});
  const result=await importBackup();
  existingStillPresent(db);
  assert.equal(result.ok,false);
});
test("corrupt SQL column cannot erase existing attendance", async t => {
  const db=install(t); const p=payload(); p.course=[{...course, unknown_column:"bad"}]; h.json=JSON.stringify(p);
  const result=await importBackup();
  existingStillPresent(db); assert.equal(result.ok,false);
});
test("orphaned foreign key fails and preserves current database", async t => {
  const db=install(t); const p=payload(); p.course=[{...course, semester_id:999}]; h.json=JSON.stringify(p);
  const result=await importBackup();
  existingStillPresent(db); assert.equal(result.ok,false);
});
test("valid backup restores exact status and note without importing schema metadata", async t => {
  const db=install(t); const p=payload(); p.schema_meta=[{key:"schema_version",value:"1"}]; h.json=JSON.stringify(p);
  const result=await importBackup(); assert.equal(result.ok,true);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM semester").get().n,1);
  assert.equal(db.prepare("SELECT status FROM class_session WHERE id=8").get().status,"present");
  assert.equal(db.prepare("SELECT note FROM class_session WHERE id=8").get().note,"Synthetic attendance note");
  assert.equal(db.prepare("SELECT value FROM schema_meta WHERE key='schema_version'").get().value,"2");
  assert.equal(db.prepare("SELECT id FROM user_profile WHERE id=1").get().id,1);
});

test("insertion failure after deletion rolls back every table", async t => {
  const db=install(t); const p=payload(); h.json=JSON.stringify(p);
  const run=h.adapter.runAsync;
  let reachedInsert=false;
  h.adapter.runAsync=async (sql,values) => {
    if (sql.startsWith("INSERT INTO course ")) { reachedInsert=true; throw new Error("Synthetic disk failure"); }
    return run(sql,values);
  };
  const result=await importBackup(); assert.equal(reachedInsert,true);
  existingStillPresent(db); assert.equal(result.ok,false);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM semester").get().n,1);
});
test("duplicate row IDs and non-object rows rejected before transaction", async t => {
  const db=install(t);
  let invoked=0;
  const transaction=h.adapter.withExclusiveTransactionAsync;
  h.adapter.withExclusiveTransactionAsync=async task=>{invoked++;return transaction(task);};
  for (const value of [[course,course],[null],["bad"]]) {
    const p=payload(); p.course=value; h.json=JSON.stringify(p);
    assert.equal((await importBackup()).ok,false); existingStillPresent(db);
  }
  assert.equal(invoked,0);
});
test("invalid versions cannot erase data", async t => {
  const db=install(t);
  for (const version of ["banana",null,0,2.5,3]) {
    h.json=JSON.stringify({...payload(),_version:version});
    assert.equal((await importBackup()).ok,false); existingStillPresent(db);
  }
});
test("legacy v1 marker and optional old tables remain restorable", async t => {
  const db=install(t); const p=payload(); p._app="attendance_plus"; p._version="1";
  delete p.resource; delete p.user_profile; delete p.schema_meta; h.json=JSON.stringify(p);
  assert.equal((await importBackup()).ok,true);
  assert.equal(db.prepare("SELECT status FROM class_session WHERE id=8").get().status,"present");
});
test("empty complete v2 export is a valid replacement", async t => {
  const db=install(t); const p=payload();
  for (const key of ["semester","course","weekly_schedule","class_session","holiday","resource","user_profile"]) p[key]=[];
  h.json=JSON.stringify(p);
  assert.equal((await importBackup()).ok,true);
  assert.equal(db.prepare("SELECT count(*) AS n FROM class_session").get().n,0);
  assert.equal(db.prepare("SELECT id FROM user_profile").get().id,1);
});
test("explicit foreign_key_check failure aborts otherwise successful writes", async t => {
  const db=install(t); h.json=JSON.stringify(payload());
  const read=h.adapter.getAllAsync;
  h.adapter.getAllAsync=async (sql,values)=> sql==="PRAGMA foreign_key_check" ? [{table:"course"}] : read(sql,values);
  assert.equal((await importBackup()).ok,false); existingStillPresent(db);
});

test("web preview transaction restores rows on failure", async () => {
  const { getDB, resetDB }=await import("../src/db/index.web.ts");
  await resetDB(); const db=getDB();
  await db.runAsync("INSERT INTO semester (id, name) VALUES (?, ?)",[10,"Web synthetic"]);
  await assert.rejects(db.withExclusiveTransactionAsync(async txn=>{
    await txn.runAsync("DELETE FROM semester",[]);
    await txn.runAsync("INSERT INTO semester (id, name) VALUES (?, ?)",[11,"Other synthetic"]);
    throw Error("Synthetic transaction failure");
  }));
  const rows=await db.getAllAsync("SELECT * FROM semester");
  assert.deepEqual(rows,[{id:10,name:"Web synthetic"}]);
});

test("the actual exporter round-trips all original tables and profile fields", async t => {
  const db=install(t);
  db.prepare("UPDATE user_profile SET name=?,email=? WHERE id=1").run("Synthetic user","synthetic@example.invalid");
  db.prepare("UPDATE class_session SET note=? WHERE id=1").run("Synthetic note");
  await exportBackup();
  assert.equal(JSON.parse(h.json)._app,"Attendance+");
  db.prepare("UPDATE class_session SET status='absent',note=NULL WHERE id=1").run();
  db.prepare("UPDATE user_profile SET name=NULL WHERE id=1").run();
  const result=await importBackup();
  assert.equal(result.ok,true);
  assert.equal(db.prepare("SELECT status FROM class_session WHERE id=1").get().status,"present");
  assert.equal(db.prepare("SELECT note FROM class_session WHERE id=1").get().note,"Synthetic note");
  assert.equal(db.prepare("SELECT name FROM user_profile WHERE id=1").get().name,"Synthetic user");
});
