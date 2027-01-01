import { insertDay } from "./indexed-days";
import { copyObject } from "ziran/json/json";
import { orderedIndices } from "ziran/records/order";
import { dayRuns } from "./day-runs";
import { dayEdit, mergeRecords, recordGroups } from "./merge";
import type { DayRecord, Records } from "./records";

let ordered: Records | undefined;
let orderedDays: DayRecord[] | undefined;

// A reopened account loses object identity. Verify its actual day order once
// before using a binary insertion. Other groups still undergo normal sorting.
function checkDayOrder(days: DayRecord[]) {
  if (days === orderedDays) return;
  let previous = "";
  const index = dayRuns(days);
  if (index) {
    // Calendar dates have the same order in padded day keys. Inside each
    // validated run only the direction matters, including singleton runs.
    for (const run of index.ordered) {
      if (!run.ascending || previous > dayKey(days[run.start])) return;
      previous = dayKey(days[run.end - 1]);
    }
    orderedDays = days;
    return;
  }
  for (const row of days) {
    const key = dayKey(row);
    if (previous > key) return;
    previous = key;
  }
  orderedDays = days;
}

function dayKey(row: DayRecord): string {
  let date = String(row.local_date);
  while (date.length < 10) {
    date = "0" + date;
  }
  return row.habit_id + "\0" + date;
}

function dayPosition(days: DayRecord[], row: DayRecord, end: number): number {
  const key = dayKey(row);
  let low = 0,
    high = end;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (dayKey(days[mid]) < key) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low;
}

// Only a known ordered snapshot can use a binary lookup. Guest documents
// and untrusted imports can arrive in arbitrary order.
export function mergeAccountRecords(
  before: Records,
  changes: Records,
  revision: string,
  timestamp: number
): Records {
  if (changes.days.length === 1) checkDayOrder(before.days);
  const at =
    before.days === orderedDays && changes.days.length === 1
      ? dayPosition(before.days, changes.days[0], before.days.length)
      : undefined;
  return orderRecords(mergeRecords(before, changes, revision, timestamp, at));
}

// mergeRecords replaces a day in place or appends it to a new array. Only
// the appended row can be out of order when the old snapshot was ordered.
function orderDay(days: DayRecord[]): boolean {
  const change = dayEdit(days);
  if (change === undefined || orderedDays !== change.before) {
    return false;
  }
  if (change.previous === undefined) {
    const low =
      change.position === undefined
        ? dayPosition(days, change.row, change.index)
        : change.position;
    if (low !== change.index) {
      // The merged row is last. Move the suffix once in the runtime.
      days.pop();
      insertDay(days, low, change.row);
      change.index = low;
    }
  }
  return true;
}

// Match the original SQL snapshot ordering, independently of arrival/page order.
// A backup can yield while making keys and gathering the sorted rows. Ordinary
// commits drain the same operation immediately and retain the single-day path.
export function startOrdering(before: Records) {
  const records = copyObject(before) as Records;
  let i = 0,
    keys: string[] = [],
    sorted = true,
    indices: number[] | undefined,
    rows: Record<string, unknown>[] = [];
  function step(left: number): boolean {
    while (i < recordGroups.length) {
      const group = recordGroups[i],
        source = before[group] as Record<string, unknown>[];
      if (
        keys.length === 0 &&
        ((ordered !== undefined && source === ordered[group]) ||
          (group === "days" && orderDay(before.days)))
      ) {
        i++;
        continue;
      }
      while (keys.length < source.length) {
        if (left-- === 0) return false;
        const j = keys.length,
          row = source[j];
        const key =
          group === "days"
            ? dayKey(row as DayRecord)
            : String(group === "settings" ? row.key : row.id);
        sorted = sorted && (j === 0 || keys[j - 1] <= key);
        keys.push(key);
      }
      if (!sorted) {
        indices ??= orderedIndices(keys);
        while (rows.length < indices.length) {
          if (left-- === 0) return false;
          rows.push(source[indices[rows.length]]);
        }
        records[group] = rows;
      }
      i++;
      keys = [];
      rows = [];
      indices = undefined;
      sorted = true;
    }
    ordered = records;
    orderedDays = records.days;
    return true;
  }
  return { step, records };
}

export function orderRecords(before: Records): Records {
  const job = startOrdering(before);
  job.step(9007199254740991);
  return job.records;
}
