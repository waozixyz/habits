import { print } from "ziran";
import { open } from "ziran/sqlite/sqlite";
import type { Database } from "ziran/sqlite/sqlite";
import { documents } from "ziran/storage/documents";
import { createAccountStore } from "../data/account";
import { newHabit } from "../data/defaults";
import { emptyRecords } from "../data/wire";
import { readBreezeDatabase } from "../imports/breeze-sqlite";
import { legacyBatchId } from "../imports/breeze-contract";

function check(ok: boolean, message: string) {
  if (!ok) {
    throw message;
  }
}

// The tables as each older Breeze release created them, copied from its own
// source: v1.4.3 src/storage/storage.c, v1.7.1 src/storage/db.c, v1.9.19 and
// v2.0.0 src/storage/db.kry (with their ALTERs), v2.1.32 schema_sql.zi.
const habits143 =
  "CREATE TABLE IF NOT EXISTS habits( id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, color_r INTEGER NOT NULL, color_g INTEGER NOT NULL, color_b INTEGER NOT NULL, sync_mode INTEGER NOT NULL, sync_activity INTEGER NOT NULL, counter_enabled INTEGER NOT NULL DEFAULT 0, sort_order INTEGER NOT NULL, deleted_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0);";
const habits171 =
  "CREATE TABLE IF NOT EXISTS habits( id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', color_r INTEGER NOT NULL, color_g INTEGER NOT NULL, color_b INTEGER NOT NULL, sync_mode INTEGER NOT NULL, sync_activity INTEGER NOT NULL, counter_enabled INTEGER NOT NULL DEFAULT 0, sort_order INTEGER NOT NULL, deleted_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0);";
const habits200 =
  "CREATE TABLE IF NOT EXISTS habits( id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', color_r INTEGER NOT NULL, color_g INTEGER NOT NULL, color_b INTEGER NOT NULL, sync_mode INTEGER NOT NULL, sync_activity INTEGER NOT NULL, counter_enabled INTEGER NOT NULL DEFAULT 0, counter_target INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL, deleted_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL DEFAULT 0);";
const weekdays =
  "ALTER TABLE habits ADD COLUMN weekdays INTEGER NOT NULL DEFAULT 0;" +
  "ALTER TABLE habits ADD COLUMN reminder_hour INTEGER NOT NULL DEFAULT -1;";
const span =
  "ALTER TABLE habits ADD COLUMN deactivated INTEGER NOT NULL DEFAULT 0;" +
  "ALTER TABLE habits ADD COLUMN icon INTEGER NOT NULL DEFAULT 0;" +
  "ALTER TABLE habits ADD COLUMN schedule TEXT NOT NULL DEFAULT '';" +
  "ALTER TABLE habits ADD COLUMN questions TEXT NOT NULL DEFAULT '';" +
  "ALTER TABLE habits ADD COLUMN span INTEGER NOT NULL DEFAULT 0;" +
  "ALTER TABLE habits ADD COLUMN span_goal INTEGER NOT NULL DEFAULT 0;" +
  "ALTER TABLE habits ADD COLUMN span_low INTEGER NOT NULL DEFAULT 0;" +
  "ALTER TABLE habits ADD COLUMN span_high INTEGER NOT NULL DEFAULT 0;";
const entries =
  "CREATE TABLE IF NOT EXISTS habit_entries( id TEXT PRIMARY KEY, user_id TEXT NOT NULL, habit_id TEXT NOT NULL, local_date INTEGER NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER NOT NULL DEFAULT 0, answers TEXT NOT NULL DEFAULT '', deleted_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL);" +
  "CREATE TABLE IF NOT EXISTS habit_changes( id TEXT PRIMARY KEY, user_id TEXT NOT NULL, habit_id TEXT NOT NULL, changed_at INTEGER NOT NULL, kind INTEGER NOT NULL, question INTEGER NOT NULL DEFAULT 0, question_text TEXT NOT NULL DEFAULT '', old_value TEXT NOT NULL DEFAULT '', new_value TEXT NOT NULL DEFAULT '', deleted_at INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL);";
const days =
  "CREATE TABLE IF NOT EXISTS habit_days( habit_id TEXT NOT NULL, local_date INTEGER NOT NULL, completed INTEGER NOT NULL, count INTEGER NOT NULL DEFAULT 0, session_count INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL, PRIMARY KEY(habit_id,local_date));";
const settings =
  "CREATE TABLE IF NOT EXISTS settings( user_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY(user_id,key));";

const user = "local-1750400000-1804289383";
const rows =
  "INSERT INTO habits(id,user_id,name,color_r,color_g,color_b,sync_mode,sync_activity,counter_enabled,sort_order,deleted_at,updated_at) VALUES" +
  "('h-read','" + user + "','Leer 📚 café',200,100,50,0,0,0,1,0,1766300000)," +
  "('h-breathe','" + user + "','Breathe',0,0,255,1,1,1,0,0,1766300001)," +
  "('h-gone','" + user + "','Gone',1,2,3,0,0,0,2,1766300002,1766300002)," +
  "('h-other','local-other','Other user',1,2,3,0,0,0,0,0,1766300000);" +
  "INSERT INTO habit_days VALUES" +
  "('h-read',20251220,1,1,0,1766300000)," +
  "('h-read',20251221,0,0,0,1766300000)," +
  "('h-breathe',20251220,1,3,2,1766300001)," +
  "('h-other',20251220,1,1,0,1766300000);" +
  "INSERT INTO settings VALUES('" + user + "','language','es',1766300000);";

const layouts = [
  { name: "1.4.3", sql: habits143 + days + settings },
  { name: "1.7.1", sql: habits171 + days + settings },
  { name: "1.9.19", sql: habits171 + weekdays + days + settings },
  { name: "2.0.0", sql: habits200 + weekdays + days + settings },
  { name: "2.1.32", sql: habits200 + weekdays + span + entries + days + settings }
];

function fixture(name: string, sql: string): Database {
  const database = open("breeze-layout-" + name);
  database.exec(
    "DROP TABLE IF EXISTS habits; DROP TABLE IF EXISTS habit_days; DROP TABLE IF EXISTS settings;" +
      "DROP TABLE IF EXISTS habit_entries; DROP TABLE IF EXISTS habit_changes;" +
      "DROP TABLE IF EXISTS habit_rewards; DROP TABLE IF EXISTS habit_coins;"
  );
  database.exec(sql);
  return database;
}

function schemaError(name: string, sql: string): boolean {
  const database = fixture(name, sql);
  try {
    readBreezeDatabase(database, user);
  } catch (error) {
    return error === "breeze.schema";
  } finally {
    database.close();
  }
  return false;
}

let read143: ReturnType<typeof readBreezeDatabase> | undefined;
for (let i = 0; i < layouts.length; i++) {
  const layout = layouts[i];
  const database = fixture(layout.name, layout.sql);
  try {
    database.exec(rows);
    const today = Number(
      database.query("SELECT CAST(strftime('%Y%m%d','now','localtime') AS INTEGER) AS d", [])[0].d
    );
    const records = readBreezeDatabase(database, user);
    const ids = records.habits.map((habit) => habit.id).join(",");
    check(ids === "h-breathe,h-gone,h-read", layout.name + ": the user's habits " + ids);
    const read = records.habits[2];
    check(read.name === "Leer 📚 café" && read.sort_order === 1, layout.name + ": name and order");
    check(
      read.description === "" &&
        read.counter_target === 1 &&
        read.weekdays === 0 &&
        read.reminder_hour === -1 &&
        read.deactivated === false &&
        read.icon === 0 &&
        read.questions.length === 0 &&
        read.schedules.length === 0 &&
        read.span === false &&
        read.custom_coins === false &&
        read.coin_halves === 0 &&
        read.difficulty === 0,
      layout.name + ": columns added with Breeze 2.1's upgrade values"
    );
    check(read.coins_from === today, layout.name + ": coins earned from the upgrade day");
    check(records.habits[0].counter_enabled === true, layout.name + ": counter habit");
    check(records.habits[1].deleted_at === 1766300002, layout.name + ": deleted habit stays deleted");
    check(records.days.length === 3, layout.name + ": the user's days");
    check(
      records.days[0].habit_id === "h-breathe" &&
        records.days[0].count === 3 &&
        records.days[0].session_count === 2 &&
        records.days[1].local_date === 20251220 &&
        records.days[1].completed === true &&
        records.days[2].completed === false,
      layout.name + ": days, counts and dates"
    );
    check(
      records.entries.length === 0 &&
        records.changes.length === 0 &&
        records.rewards.length === 0 &&
        records.wallet.length === 0,
      layout.name + ": no entries, changes, rewards or coins"
    );
    if (i === 0) {
      read143 = records;
    }
  } finally {
    database.close();
  }
}

check(schemaError("no-habits", days + settings), "habits table required");
check(schemaError("no-days", habits143 + settings), "habit_days table required");
check(
  schemaError("unknown-column", habits171 + "ALTER TABLE habits ADD COLUMN mood INTEGER;" + days + settings),
  "an unknown habit column is not a known layout"
);
check(
  schemaError("missing-column", habits143.replace(" counter_enabled INTEGER NOT NULL DEFAULT 0,", "") + days + settings),
  "a missing habit column is not a known layout"
);
check(
  schemaError("day-column", habits143 + days.replace(" session_count INTEGER NOT NULL DEFAULT 0,", "") + settings),
  "wrong habit_days columns"
);
check(
  schemaError("only-some", habits143 + entries + days + settings),
  "1.x columns with 2.1.32 tables"
);
check(
  schemaError("all-missing", habits200 + weekdays + span + days + settings),
  "2.1.32 columns without its tables"
);

// A habit created since 2.2 stays next to the imported ones, and a retry adds nothing.
const records = read143 as ReturnType<typeof readBreezeDatabase>;
records.revision = "";
const batch = { id: legacyBatchId(user, records), sourceUser: user, records };
const store = createAccountStore(documents("habits-test-breeze-layouts"), {
  owner: "fixture-owner",
  node: "https://fixture.invalid"
});
const since = emptyRecords("");
since.habits.push(newHabit("h-since", "Created in 2.2", 5));
const seeded = store.commit({ base: store.read().records.revision, id: "since", records: since });
check(seeded.status === "ok", "habit created since");
if (seeded.write !== undefined) {
  for (let i = 0; i < 20000 && !seeded.write.done(); i++) {
    check(!seeded.write.failed() && !seeded.write.conflict(), "durable habit created since");
  }
}
let result = store.importLegacy(batch);
for (let i = 0; i < 20000 && result.status === "pending"; i++) {
  result = store.importLegacy(batch);
}
check(result.status === "ok" && result.changed, "1.x habits imported");
const saved = store.read();
check(saved.status === "ok", "records readable");
const names = saved.records.habits.map((habit) => habit.id).sort().join(",");
check(names === "h-breathe,h-gone,h-read,h-since", "imported next to the habit created since: " + names);
check(saved.records.days.length === 3, "imported days");
const again = store.importLegacy(batch);
check(again.status === "ok" && !again.changed, "a retry changes nothing");
print("PASS Habits import of Breeze 1.x, 2.0 and early 2.1 layouts");
