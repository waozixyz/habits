import { parseJson } from "ziran";
import { byteLength } from "ziran/text/utf8";
import { isObject } from "ziran/json/json";
import { open as openArchive } from "ziran/zip/zip";
import { openReadOnly } from "ziran/sqlite/sqlite";
import type { Database, SqlRow } from "ziran/sqlite/sqlite";
import { workspace } from "ziran/files/workspace";
import { readSqliteRecords } from "../data/migrate-account";
import { indexRows, recordGroups, rowId } from "../data/merge";
import type { Records } from "../data/records";
import { emptyRecords } from "../data/wire";

export interface BreezeBackup {
  sourceOwner: string;
  records: Records;
}

/** Rows of a backup that are missing here. An existing row always wins, so
    importing the same backup again changes nothing and adds no copies. */
export function breezeImportRows(
  current: Records,
  imported: Records
): Records | undefined {
  const result = emptyRecords(""),
    target = result as unknown as Record<string, unknown[]>,
    before = current as unknown as Record<string, unknown[]>,
    after = imported as unknown as Record<string, unknown[]>;
  result.initialized = true;
  let count = 0;
  for (let i = 0; i < recordGroups.length; i++) {
    const group = recordGroups[i],
      present = indexRows(before[group], group),
      rows = after[group];
    for (let j = 0; j < rows.length; j++) {
      if (
        present["$" + rowId(rows[j] as Record<string, unknown>, group)] === undefined
      ) {
        target[group].push(rows[j]);
        count++;
      }
    }
  }
  return count === 0 ? undefined : result;
}

const rowLimit = 100000;
const textLimit = 8 * 1024 * 1024;

function requireTable(database: Database, name: string) {
  const rows = database.query(
    "SELECT sql FROM sqlite_master WHERE type='table' AND name=? AND upper(sql) NOT LIKE 'CREATE VIRTUAL TABLE%'",
    [name]
  );
  if (rows.length !== 1 || typeof rows[0].sql !== "string") {
    throw "breeze.schema";
  }
}

function jsonArray(text: unknown) {
  if (typeof text !== "string") {
    throw "breeze.records";
  }
  if (text === "") {
    return [];
  }
  const value = parseJson(text);
  if (!value.ok || !Array.isArray(value.value)) {
    throw "breeze.records";
  }
  return value.value;
}

function contains(values: string[], value: unknown): boolean {
  for (let i = 0; i < values.length; i++) {
    if (values[i] === value) {
      return true;
    }
  }
  return false;
}

function checkChoices(rows: SqlRow[], field: string, questions: boolean) {
  const answers = ["text", "number", "time", "yes_no"];
  const goals = [
    "",
    "at_least",
    "at_most",
    "between",
    "yes",
    "no",
    "above_average",
    "below_average"
  ];
  for (let i = 0; i < rows.length; i++) {
    const choices = jsonArray(rows[i][field]);
    for (let j = 0; j < choices.length; j++) {
      const choice = choices[j];
      if (
        !isObject(choice) ||
        typeof choice.id !== "number" ||
        !contains(answers, choice.type) ||
        (questions &&
          (typeof choice.text !== "string" ||
            !contains(goals, choice.goal) ||
            typeof choice.low !== "number" ||
            typeof choice.high !== "number")) ||
        (!questions &&
          (typeof choice.question !== "string" || typeof choice.value !== "string"))
      ) {
        throw "breeze.records";
      }
    }
  }
}

function readDatabase(database: Database, owner: string): Records {
  database.exec("PRAGMA trusted_schema=OFF; PRAGMA query_only=ON");
  const integrity = database.query("PRAGMA quick_check", []);
  if (integrity.length !== 1 || integrity[0].quick_check !== "ok") {
    throw "breeze.integrity";
  }
  const tables = [
    "habits",
    "habit_days",
    "habit_entries",
    "habit_changes",
    "habit_rewards",
    "habit_coins",
    "settings"
  ];
  for (let i = 0; i < tables.length; i++) {
    requireTable(database, tables[i]);
  }
  const groups: Record<string, unknown> = {};
  let count = 0;
  let bytes = 0;
  for (let i = 0; i < recordGroups.length; i++) {
    const group = recordGroups[i];
    const table = tables[i];
    let sql = "SELECT * FROM " + table + " WHERE user_id=?";
    if (group === "days") {
      sql =
        "SELECT d.* FROM habit_days d JOIN habits h ON h.id=d.habit_id WHERE h.user_id=?";
    } else if (group === "settings") {
      sql +=
        " AND (key IN ('habit_shop_borrow_limit','habits_name_width'," +
        "'habit_stats_trend_selection','habits_guide_seen') OR key GLOB 'habit_stats_series.?*')";
    }
    const rows = database.query(sql + " LIMIT " + (rowLimit - count + 1), [owner]);
    count += rows.length;
    if (count > rowLimit) {
      throw "breeze.limit";
    }
    for (let j = 0; j < rows.length; j++) {
      const row: SqlRow = {};
      const fields = Object.keys(rows[j]);
      for (let k = 0; k < fields.length; k++) {
        const field = fields[k];
        if (field !== "user_id") {
          row[field] = rows[j][field];
        }
      }
      rows[j] = row;
    }
    bytes += byteLength(JSON.stringify(rows));
    if (bytes > textLimit) {
      throw "breeze.limit";
    }
    if (group === "habits") {
      checkChoices(rows, "questions", true);
    } else if (group === "entries") {
      checkChoices(rows, "answers", false);
    }
    if (Object.keys(indexRows(rows, group)).length !== rows.length) {
      throw "breeze.records";
    }
    groups[group] = rows;
  }
  const records = readSqliteRecords(groups);
  if (records === undefined) {
    throw "breeze.records";
  }
  for (let i = 0; i < records.habits.length; i++) {
    const habit = records.habits[i];
    const text = String(habit.schedule_text);
    let rules = 0;
    let content = false;
    for (let j = 0; j <= text.length; j++) {
      if (j === text.length || text.charCodeAt(j) === 10) {
        if (content) {
          rules++;
        }
        content = false;
      } else if (text.charCodeAt(j) > 32) {
        content = true;
      }
    }
    if (rules !== habit.schedules.length) {
      throw "breeze.records";
    }
  }
  const habits = indexRows(records.habits, "habits");
  for (let i = 0; i < records.entries.length; i++) {
    if (habits["$" + records.entries[i].habit_id] === undefined) {
      throw "breeze.records";
    }
  }
  for (let i = 0; i < records.changes.length; i++) {
    if (habits["$" + records.changes[i].habit_id] === undefined) {
      throw "breeze.records";
    }
  }
  return records;
}

/** Reads an original Breeze export without opening or changing a Habits store. */
export function readBreezeBackup(root: string, name: string): BreezeBackup {
  const archive = openArchive(root, name);
  try {
    if (!archive.ready()) {
      throw "breeze.archive";
    }
    const metadata = parseJson(archive.readText("inbe-data/metadata.json", 16384));
    if (
      !metadata.ok ||
      !isObject(metadata.value) ||
      metadata.value.format !== "inbe-data-sqlite" ||
      metadata.value.format_version !== 1 ||
      typeof metadata.value.user_id !== "string" ||
      metadata.value.user_id === "" ||
      byteLength(metadata.value.user_id) > 64
    ) {
      throw "breeze.metadata";
    }
    const scratch = workspace("habits-breeze-import");
    try {
      archive.extract("inbe-data/inbe.db", scratch.root(), "snapshot.db");
      const database = openReadOnly(scratch.root(), "snapshot.db");
      try {
        if (!database.ready()) {
          throw "breeze.database";
        }
        return {
          sourceOwner: metadata.value.user_id,
          records: readDatabase(database, metadata.value.user_id)
        };
      } finally {
        database.close();
      }
    } finally {
      scratch.close();
    }
  } finally {
    archive.close();
  }
}
