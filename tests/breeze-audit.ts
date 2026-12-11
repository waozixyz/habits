import { print } from "ziran";
import { open } from "ziran/sqlite/sqlite";
import type { Database } from "ziran/sqlite/sqlite";
import { documents } from "ziran/storage/documents";
import { createAccountStore } from "../data/account";
import { readBreezeDatabase } from "../imports/breeze-sqlite";
import { legacyBatchId, validLegacyBatch } from "../imports/breeze-contract";

function check(ok: boolean, message: string) {
  if (!ok) {
    throw message;
  }
}

function rejected(database: Database, user: string): boolean {
  try {
    readBreezeDatabase(database, user);
  } catch (error) {
    return error === "breeze.records";
  }
  return false;
}

const database = open("breeze-audit-fixture");
try {
  database.exec(`
    CREATE TABLE habits(id TEXT PRIMARY KEY,user_id TEXT NOT NULL);
    CREATE TABLE habit_days(habit_id TEXT,local_date INTEGER);
    CREATE TABLE habit_entries(id TEXT PRIMARY KEY,user_id TEXT,habit_id TEXT,local_date INTEGER,
      started_at INTEGER,ended_at INTEGER,answers TEXT,deleted_at INTEGER,updated_at INTEGER);
    CREATE TABLE habit_changes(id TEXT PRIMARY KEY,user_id TEXT,habit_id TEXT,
      changed_at INTEGER,kind INTEGER,question INTEGER,question_text TEXT,old_value TEXT,
      new_value TEXT,deleted_at INTEGER,updated_at INTEGER,source_note TEXT);
    CREATE TABLE habit_rewards(id TEXT PRIMARY KEY,user_id TEXT);
    CREATE TABLE habit_coins(id TEXT PRIMARY KEY,user_id TEXT);
    CREATE TABLE settings(user_id TEXT,key TEXT,value TEXT,updated_at INTEGER);
    INSERT INTO habit_changes VALUES
      ('change-1','selected-user','pruned-habit',1700000001,1,0,'','before','after',0,1700000001,'keep'),
      ('change-2','selected-user','pruned-habit',1700000002,4,0,'','before','after',0,1700000002,''),
      ('change-3','selected-user','pruned-habit',1700000003,6,0,'','before','after',0,1700000003,''),
      ('change-4','selected-user','pruned-habit',1700000004,17,0,'','before','after',0,1700000004,''),
      ('change-5','bad-change','',1700000003,6,0,'','before','after',0,1700000003,''),
      ('change-6','other-user','pruned-habit',1700000004,17,0,'','before','after',0,1700000004,'');
    INSERT INTO habit_entries VALUES
      ('entry-1','bad-entry','pruned-habit',20231114,1700000001,1700000002,'',0,1700000002);
  `);
  const sourceUser = "selected-user";
  const records = readBreezeDatabase(database, sourceUser);
  check(
    records.habits.length === 0 && records.changes.length === 4,
    "scoped pruned-habit history"
  );
  check(records.changes[0].source_note === "keep", "unknown audit field retained");
  check(rejected(database, "bad-change"), "empty audit reference must remain invalid");
  check(rejected(database, "bad-entry"), "orphan entry must remain invalid");

  records.revision = "";
  const batch = { id: legacyBatchId(sourceUser, records), sourceUser, records };
  check(validLegacyBatch(batch, JSON.stringify(batch)), "valid import batch");
  const storage = documents("habits-test-breeze-audit");
  const scope = { owner: "fixture-owner", node: "https://fixture.invalid" };
  const store = createAccountStore(storage, scope);
  let result = store.importLegacy(batch);
  for (let i = 0; i < 20000 && result.status === "pending"; i++) {
    result = store.importLegacy(batch);
  }
  check(result.status === "ok" && result.changed, "durable import receipt");

  const reopened = createAccountStore(storage, scope);
  const saved = reopened.read();
  check(
    saved.status === "ok" && saved.records.habits.length === 0,
    "no fabricated habit"
  );
  check(
    JSON.stringify(saved.records.changes) === JSON.stringify(records.changes),
    "original audit rows reopened"
  );
  check(reopened.uploads(4).writes.length === 4, "audit changes queued for sync");
  const retry = reopened.importLegacy(batch);
  check(retry.status === "ok" && !retry.changed, "durable batch retry");
  print("PASS Habits import of audit history after a habit was pruned");
} finally {
  database.close();
}
