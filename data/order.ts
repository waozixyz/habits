import { copyObject } from "ziran/json/json";
import { orderedIndices } from "ziran/records/order";
import { dayEdit, mergeRecords, recordGroups } from "./merge";
import type { DayRecord, Records } from "./records";

let ordered: Records | undefined;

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
  const at =
    ordered !== undefined && before.days === ordered.days && changes.days.length === 1
      ? dayPosition(before.days, changes.days[0], before.days.length)
      : undefined;
  return orderRecords(mergeRecords(before, changes, revision, timestamp, at));
}

// mergeRecords replaces a day in place or appends it to a new array. Only
// the appended row can be out of order when the old snapshot was ordered.
function orderDay(days: DayRecord[]): boolean {
  const change = dayEdit(days);
  if (change === undefined || ordered === undefined || ordered.days !== change.before) {
    return false;
  }
  if (change.previous === undefined) {
    const low =
      change.position === undefined
        ? dayPosition(days, change.row, change.index)
        : change.position;
    for (let i = change.index; i > low; i--) {
      days[i] = days[i - 1];
    }
    days[low] = change.row;
    change.index = low;
  }
  return true;
}

// Match the original SQL snapshot ordering, independently of arrival/page order.
export function orderRecords(before: Records): Records {
  const records = copyObject(before) as Records;
  for (let i = 0; i < recordGroups.length; i++) {
    const group = recordGroups[i],
      source = before[group] as Record<string, unknown>[],
      keys: string[] = [];
    if (
      (ordered !== undefined && source === ordered[group]) ||
      (group === "days" && orderDay(before.days))
    ) {
      continue;
    }
    let sorted = true;
    for (let j = 0; j < source.length; j++) {
      const row = source[j];
      const key =
        group === "days"
          ? dayKey(row as DayRecord)
          : String(group === "settings" ? row.key : row.id);
      sorted = sorted && (j === 0 || keys[j - 1] <= key);
      keys.push(key);
    }
    if (sorted) {
      continue;
    }
    const indices = orderedIndices(keys),
      rows: Record<string, unknown>[] = [];
    for (let j = 0; j < indices.length; j++) {
      rows.push(source[indices[j]]);
    }
    records[group] = rows;
  }
  ordered = records;
  return records;
}
