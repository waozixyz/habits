import { parseJson } from "ziran";
import { backupArray, backupObject } from "./backup-array";
import { copyObject, isObject } from "ziran/json/json";
import { languageCodes } from "ziran/i18n/languages";
import { validId } from "waozi/entity/inbe-cursor";
import { starterHabits } from "../habit/starters";
import { recordGroups, rowId } from "./merge";
import type {
  ChangeRecord,
  DayRecord,
  EntryRecord,
  HabitRecord,
  Records
} from "./records";
import { schemas } from "./sync/collections";
import { bothDays, bothRows } from "./sync/rows";
import { sharesText } from "./sync/shares";
import { canonical, emptyRecords, validate } from "./wire";

// Everything Habits puts into a backup and takes out of one. Breeze packs the files.

type Row = Record<string, unknown>;

const lastSecond = 253402300799;
const daySeconds = 86400;
const [habits, days, , changes, rewards, wallet, settings] = [0, 1, 2, 3, 4, 5, 6];
/** They belong to this device: the language moved to Entity long ago. */
const ownSettings = ["entity_language_migrated", "habit_language"];

export interface HabitsPlan {
  /** Habits and days that are not here yet or whose version in the backup is newer. */
  habits: number;
  days: number;
  /** Habits, notes and rewards that were deleted here since. */
  deleted: number;
}

export interface HabitsMerge extends HabitsPlan {
  records: Records;
  /** The rows that differ from before, in the state they have now. */
  changed: Records;
}

function rowsOf(records: Records, index: number): Row[] {
  return records[recordGroups[index]] as Row[];
}

function visible(row: Row, index: number, known: Record<string, boolean>): boolean {
  return (
    !row.deleted_at &&
    (index === habits ||
      index >= rewards ||
      known["$" + String(row.habit_id)] === true) &&
    (index !== settings || !ownSettings.includes(String(row.key)))
  );
}

/** What is there for a person: no deleted rows and nothing of deleted habits. */
function living(records: Records): Records {
  const result = emptyRecords(""),
    known: Record<string, boolean> = {};
  result.initialized = true;
  for (let index = 0; index < recordGroups.length; index++) {
    const rows = rowsOf(records, index).filter((row) => visible(row, index, known));
    if (index === habits) {
      for (const row of rows) {
        known["$" + String(row.id)] = true;
      }
    }
    result[recordGroups[index]] = rows;
  }
  return result;
}

/** The fields of a record, and when its parts were changed on which device. */
function plain(row: Row, index: number): Row {
  const result = canonical(row, schemas[index]);
  if (index === days && row.shares !== undefined) {
    result.shares = sharesText(row.shares);
  }
  if (typeof row.times === "string") {
    result.times = row.times;
  }
  return result;
}

export function countHabits(records: Records): { habits: number; days: number } {
  const live = living(records);
  return { habits: live.habits.length, days: live.days.length };
}

/** Habits as in the list, days by habit and date, everything else by its id. */
function compare(first: Row, second: Row, index: number): number {
  const dates = index === days ? "local_date" : index === habits ? "sort_order" : "",
    names = index === days ? "habit_id" : index === settings ? "key" : "id",
    order = dates === "" ? 0 : (first[dates] as number) - (second[dates] as number),
    one = String(first[names]),
    two = String(second[names]),
    byName = one < two ? -1 : one > two ? 1 : 0;
  return index === habits ? order || byName : byName || order;
}

/** Readable JSON with one record in a line. */
export function writeHabitsBackup(records: Records): string {
  const live = living(records);
  const groups = recordGroups.map((group, index) => {
    const rows = rowsOf(live, index)
      .sort((first, second) => compare(first, second, index))
      .map((row) => JSON.stringify(plain(row, index)));
    return `"${group}": [${rows.length > 0 ? "\n" : ""}${rows.join(",\n")}]`;
  });
  return `{\n"version": 1,\n${groups.join(",\n")}\n}\n`;
}

function validDate(date: number): boolean {
  const month = Math.floor(date / 100) % 100,
    day = date % 100;
  return (
    date >= 19700101 &&
    date <= 99991231 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= 31
  );
}

function validRow(row: Row, index: number): boolean {
  const updated = row.updated_at as number;
  return (
    updated >= 0 &&
    updated <= lastSecond &&
    (index === settings || validId(rowId(row, recordGroups[index]))) &&
    ((index !== days && index !== 2) || validDate(row.local_date as number)) &&
    (index === days || index === settings || (row.deleted_at as number) >= 0)
  );
}

export const backupBatch = 500;
export type BackupState = "working" | "done" | "failed";

/** Validate every row, including hidden ones, before exposing any of the file. */
export function startBackupRead(
  text: string
): { step: () => BackupState; records: Records; progress: () => number } | undefined {
  const envelope = backupObject(text),
    source = envelope.fields;
  let scanned = false, validated = 0;
  const length = Math.max(1, text.length);
  const records = emptyRecords("");
  records.initialized = true;
  const known: Record<string, boolean> = {};
  let index = 0,
    seen: Record<string, boolean> = {},
    reader: ReturnType<typeof backupArray> | undefined;
  function step(): BackupState {
    if (!scanned) {
      const status = envelope.step();
      if (status !== "done") return status;
      if (parseJson(source.$version ?? "").value !== 1) return "failed";
      for (const key of Object.keys(source)) {
        if (!recordGroups.includes(key.slice(1)) && !parseJson(source[key]).ok)
          return "failed";
      }
      scanned = true;
      return "working";
    }
    if (index === recordGroups.length) return "done";
    const group = recordGroups[index];
    if (reader === undefined) {
      const value = source["$" + group];
      if (value === undefined) return "failed";
      reader = backupArray(value);
    }
    const status = reader.step((value) => {
      if (!validate(value, schemas[index])) return false;
      const row = value as Row;
      if (!validRow(row, index)) return false;
      const key = "$" + rowId(row, group);
      if (seen[key]) return false;
      seen[key] = true;
      const plainRow = plain(row, index);
      if (visible(plainRow, index, known)) {
        rowsOf(records, index).push(plainRow);
        if (index === habits) known[key] = true;
      }
      return true;
    });
    if (status !== "done") return status;
    validated += source["$" + group].length;
    index++;
    seen = {};
    reader = undefined;
    return index === recordGroups.length ? "done" : "working";
  }
  // Scan the envelope once, then validate the arrays in bounded passes.
  function progress() {
    if (!scanned) return envelope.scanned() / (2 * length);
    if (index === recordGroups.length) return 1;
    return (1 + (validated + (reader?.scanned() ?? 0)) / length) / 2;
  }
  return { step, records, progress };
}

let starters: Record<string, string[]> | undefined;

function definition(habit: HabitRecord): string {
  const row = canonical(habit, "habit");
  row.sort_order = row.coins_from = row.updated_at = 0;
  return JSON.stringify(row);
}

/** One of the habits a new profile begins with, as nobody changed it yet. */
function isStarter(habit: HabitRecord): boolean {
  if (starters === undefined) {
    starters = {};
    for (let locale = 0; locale < languageCodes.length; locale++) {
      for (const starter of starterHabits(locale)) {
        (starters["$" + starter.id] ??= []).push(definition(starter));
      }
    }
  }
  return starters["$" + habit.id]?.includes(definition(habit)) === true;
}

/** Without an account a new profile begins with habits that nobody asked for. They go
    where a backup brings the same ones, and all of them while nothing else is here. */
function withoutStarters(
  here: Records,
  from: Records,
  used: Record<string, boolean>
): Records {
  const spare = here.habits.filter(
    (habit) => used["$" + habit.id] === undefined && isStarter(habit)
  );
  const fresh =
    spare.length === here.habits.length &&
    here.wallet.length === 0 &&
    here.rewards.length === 0;
  const names = from.habits.map((habit) => habit.name.toLowerCase());
  const gone =
    from.habits.length === 0
      ? []
      : fresh
        ? spare
        : spare.filter((habit) => names.includes(habit.name.toLowerCase()));
  if (gone.length === 0) {
    return here;
  }
  const records = copyObject(here) as Records;
  records.habits = here.habits.filter((habit) => !gone.includes(habit));
  return records;
}

function same(first: Row, second: Row, index: number): boolean {
  return JSON.stringify(plain(first, index)) === JSON.stringify(plain(second, index));
}

/** The later state, or that of both where two devices changed different parts. */
function join(here: Row, there: Row, index: number): Row | undefined {
  if (
    here.updated_at === there.updated_at &&
    here.shares === there.shares &&
    here.times === there.times
  ) {
    return here;
  }
  if (index === days) {
    return bothDays(here, there);
  }
  if (index === changes || index === wallet || index === settings) {
    return (there.updated_at as number) > (here.updated_at as number) ? there : here;
  }
  if (index === habits && isStarter(here as HabitRecord)) {
    const mine = here as HabitRecord,
      theirs = there as HabitRecord;
    return definition(mine) === definition(theirs)
      ? here
      : { ...there, updated_at: Math.max(theirs.updated_at, mine.updated_at + 1) };
  }
  return bothRows(here, there, index);
}

/** Adds what the backup has and this profile hasn't. Newer entries here stay as they
    are. RESTORE brings back what was deleted here since, as a change of now. */
export function startBackupMerge(
  before: Records,
  backup: Records,
  restore: boolean,
  account: boolean,
  now: number
) {
  const from = { ...backup, habits: backup.habits.filter((row) => !row.deleted_at) },
    records = copyObject(before) as Records,
    changed = emptyRecords(""),
    result: HabitsMerge = { records, changed, habits: 0, days: 0, deleted: 0 },
    gone: Record<string, boolean> = {},
    returned: Record<string, boolean> = {};
  const known: Record<string, boolean> = {},
    used: Record<string, boolean> = {};
  let visited = 0;
  let total = 0;
  for (let group = 0; group < recordGroups.length; group++) {
    total += rowsOf(before, group).length + rowsOf(from, group).length;
  }
  let usage = account || !before.habits.some(isStarter) ? changes : days;
  let index = 0,
    cursor = 0,
    indexed = 0,
    rows: Row[] = [],
    positions: Record<string, number> = {};
  function step(): BackupState {
    let left = backupBatch;
    while (usage < changes) {
      const history = rowsOf(before, usage);
      while (cursor < history.length) {
        if (left-- === 0) return "working";
        used["$" + String(history[cursor++].habit_id)] = true;
      }
      cursor = 0;
      usage++;
      if (usage === changes)
        records.habits = withoutStarters(before, from, used).habits;
    }
    while (index < recordGroups.length) {
      const group = recordGroups[index],
        source = rowsOf(from, index),
        local = rowsOf(records, index),
        edits = rowsOf(changed, index);
      while (indexed < local.length) {
        if (left-- === 0) return "working";
        visited++;
        const row = local[indexed],
          key = "$" + rowId(row, group);
        if (positions[key] === undefined) positions[key] = indexed;
        // Restore coins in the same bounded pass that copies wallet rows.
        // The key matches the original deletion event, including its name.
        if (
          index === wallet &&
          row.kind === 2 &&
          row.deleted_at === 0 &&
          returned[JSON.stringify([row.at, row.name])]
        ) {
          const updated = Math.max(now, (row.updated_at as number) + 1),
            coin = { ...row, updated_at: updated, deleted_at: updated };
          rows.push(coin);
          edits.push(coin);
        } else {
          rows.push(row);
        }
        indexed++;
      }
      while (cursor < source.length) {
        if (left-- === 0) return "working";
        visited++;
        const found = source[cursor++];
        if (!visible(found, index, known)) continue;
        if (index === habits) known["$" + String(found.id)] = true;
        const there = copyObject(found);
        if ((there.updated_at as number) > now + daySeconds) {
          there.updated_at = now;
        }
        if (!account) {
          delete there.shares;
          delete there.times;
        }
        if (
          (index === days || index === 2 || index === changes) &&
          gone["$" + String((there as DayRecord | EntryRecord | ChangeRecord).habit_id)]
        ) {
          continue;
        }
        const at = positions["$" + rowId(there, group)],
          old = at === undefined ? undefined : rows[at];
        let row: Row = there;
        if (old !== undefined && !old.deleted_at) {
          const joined = join(old, there, index);
          if (joined === undefined) {
            return "failed";
          }
          row = joined;
          if (index === habits) {
            // Days from before the start of the coins earn none.
            const start = (there as HabitRecord).coins_from;
            if (start > 0 && start < (row as HabitRecord).coins_from) {
              row = { ...row, coins_from: start };
            }
          }
          if (row === old || same(row, old, index)) {
            continue;
          }
        } else if (old !== undefined) {
          if ((there.updated_at as number) <= (old.updated_at as number)) {
            if (index !== changes && index !== wallet) {
              result.deleted++;
            }
            if (!restore) {
              if (index === habits) {
                gone["$" + String(old.id)] = true;
              }
              continue;
            }
            row = {
              ...there,
              updated_at: Math.max(now, (old.updated_at as number) + 1)
            };
            delete row.times;
          }
          if (index === habits) {
            returned[JSON.stringify([old.deleted_at, old.name])] = true;
          }
        }
        if (index === habits) {
          result.habits++;
        } else if (index === days) {
          result.days++;
        }
        if (at === undefined) {
          rows.push(row);
        } else {
          rows[at] = row;
        }
        edits.push(row);
      }
      if (edits.length > 0) {
        records[group] = rows;
        records.initialized = changed.initialized = true;
      }
      index++;
      cursor = indexed = 0;
      rows = [];
      positions = {};
    }
    return "done";
  }
  return { step, result, progress: () => visited / Math.max(1, total) };
}
