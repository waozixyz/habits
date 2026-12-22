import { parseJson } from "ziran";
import { byteLength } from "ziran/text/utf8";
import { isObject } from "ziran/json/json";
import type { Database, SqlRow } from "ziran/sqlite/sqlite";
import { readSqliteRecords } from "../data/migrate-account";
import { indexRows, recordGroups } from "../data/merge";
import type { Records } from "../data/records";

const rowLimit = 100000;
const textLimit = 8 * 1024 * 1024;

export function requireBreezeTable(database: Database, name: string) {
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
            // Released Breeze omitted the goal fields for questions without a goal.
            (choice.goal !== undefined && !contains(goals, choice.goal)) ||
            (choice.low !== undefined && typeof choice.low !== "number") ||
            (choice.high !== undefined && typeof choice.high !== "number"))) ||
        (!questions &&
          (typeof choice.question !== "string" || typeof choice.value !== "string"))
      ) {
        throw "breeze.records";
      }
    }
  }
}

// Breeze before 2.1.43 (Inner Breeze 1.x, 2.0 and early 2.1) kept habits and
// their days without the tables added later. Each layout is the exact set of
// habit columns that release left on disk; the newer columns get the values
// Breeze 2.1 gave them when it upgraded such a database (its schema_sql.zi):
// the column defaults, and coins earned from the day of the upgrade.
const baseColumns =
  "id,user_id,name,color_r,color_g,color_b,sync_mode,sync_activity,counter_enabled,sort_order,deleted_at,updated_at";
const olderLayouts = [
  // 1.4.3 to 1.7.0
  { columns: baseColumns, missing: "habit_entries,habit_changes,habit_rewards,habit_coins" },
  // 1.7.1 to 1.9.0
  { columns: baseColumns + ",description", missing: "habit_entries,habit_changes,habit_rewards,habit_coins" },
  // 1.9.1 to 1.9.19
  {
    columns: baseColumns + ",description,weekdays,reminder_hour",
    missing: "habit_entries,habit_changes,habit_rewards,habit_coins"
  },
  // 2.0.0 to 2.1.31
  {
    columns: baseColumns + ",description,counter_target,weekdays,reminder_hour",
    missing: "habit_entries,habit_changes,habit_rewards,habit_coins"
  },
  // 2.1.32 to 2.1.42
  {
    columns:
      baseColumns +
      ",description,counter_target,weekdays,reminder_hour,deactivated,icon,schedule,questions,span,span_goal,span_low,span_high",
    missing: "habit_rewards,habit_coins"
  }
];
const upgradedColumns: Record<string, string> = {
  $description: "''",
  $counter_target: "1",
  $weekdays: "0",
  $reminder_hour: "-1",
  $deactivated: "0",
  $icon: "0",
  $schedule: "''",
  $questions: "''",
  $span: "0",
  $span_goal: "0",
  $span_low: "0",
  $span_high: "0",
  $custom_coins: "0",
  $coin_halves: "0",
  $difficulty: "0",
  $coins_from: "CAST(strftime('%Y%m%d','now','localtime') AS INTEGER)"
};
const dayColumns = "habit_id,local_date,completed,count,session_count,updated_at";

function columnNames(database: Database, table: string): string {
  const rows = database.query("SELECT name FROM pragma_table_info(?) ORDER BY name", [table]);
  const names: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    names.push(String(rows[i].name));
  }
  return names.join(",");
}

function sortedNames(list: string): string {
  return list.split(",").sort().join(",");
}

function tablePresent(database: Database, name: string): boolean {
  return (
    database.query("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", [name]).length > 0
  );
}

// The habit columns an older layout lacks, as SQL that adds their upgraded
// values, or "" for the current layout. Any other layout is an error.
function olderLayoutColumns(database: Database, missing: string[]): string {
  if (missing.length === 0) {
    return "";
  }
  const habits = columnNames(database, "habits");
  for (let i = 0; i < olderLayouts.length; i++) {
    const layout = olderLayouts[i];
    if (
      habits === sortedNames(layout.columns) &&
      missing.join(",") === layout.missing &&
      columnNames(database, "habit_days") === sortedNames(dayColumns)
    ) {
      let sql = "";
      const names = Object.keys(upgradedColumns);
      const present = "," + layout.columns + ",";
      for (let j = 0; j < names.length; j++) {
        const name = names[j].slice(1);
        if (present.indexOf("," + name + ",") < 0) {
          sql += "," + upgradedColumns[names[j]] + " AS " + name;
        }
      }
      return sql;
    }
  }
  throw "breeze.schema";
}

export function readBreezeDatabase(database: Database, owner: string): Records {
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
  const missing: string[] = [];
  for (let i = 0; i < tables.length; i++) {
    if (i >= 2 && i <= 5 && !tablePresent(database, tables[i])) {
      missing.push(tables[i]);
    } else {
      requireBreezeTable(database, tables[i]);
    }
  }
  const upgraded = olderLayoutColumns(database, missing);
  const groups: Record<string, unknown> = {};
  let count = 0;
  let bytes = 0;
  for (let i = 0; i < recordGroups.length; i++) {
    const group = recordGroups[i];
    const table = tables[i];
    if (contains(missing, table)) {
      groups[group] = [];
      continue;
    }
    let sql =
      "SELECT *" + (group === "habits" ? upgraded : "") + " FROM " + table + " WHERE user_id=?";
    let order = " ORDER BY id";
    if (group === "days") {
      sql =
        "SELECT d.* FROM habit_days d JOIN habits h ON h.id=d.habit_id WHERE h.user_id=?";
      order = " ORDER BY d.habit_id,d.local_date";
    } else if (group === "settings") {
      order = " ORDER BY key";
      sql +=
        " AND (key IN ('habit_shop_borrow_limit','habits_name_width'," +
        "'habit_stats_trend_selection','habits_guide_seen') OR key GLOB 'habit_stats_series.?*')";
    }
    const rows = database.query(sql + order + " LIMIT " + (rowLimit - count + 1), [owner]);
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
  // Released Breeze prunes or merges habits independently of their audit history.
  return records;
}
