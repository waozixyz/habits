import { copyObject, mergeObject } from "ziran/json/json";
import type { DayRecord, Records } from "./records";

export const recordGroups = [
  "habits",
  "days",
  "entries",
  "changes",
  "rewards",
  "wallet",
  "settings"
];

// Snapshots are immutable. Keep just the last changed day, so validation,
// the outbox and the overview can reuse the merge's lookup.
interface DayEdit {
  before: DayRecord[];
  after: DayRecord[];
  previous?: DayRecord;
  row: DayRecord;
  index: number;
  position?: number;
}

let edit: DayEdit | undefined;

export function dayEdit(days: DayRecord[]): DayEdit | undefined {
  return edit !== undefined && edit.after === days ? edit : undefined;
}

export function rowId(row: Record<string, unknown>, group: string): string {
  return group === "days"
    ? String(row.habit_id) + ":" + String(row.local_date)
    : String(group === "settings" ? row.key : row.id);
}

export function indexRows(rows: unknown[], group: string): Record<string, number> {
  const positions: Record<string, number> = {};
  for (let i = 0; i < rows.length; i++) {
    const key = "$" + rowId(rows[i] as Record<string, unknown>, group);
    if (positions[key] === undefined) {
      positions[key] = i;
    }
  }
  return positions;
}

function sameRow(
  row: Record<string, unknown>,
  other: Record<string, unknown>,
  group: string
): boolean {
  if (group === "days") {
    return row.habit_id === other.habit_id && row.local_date === other.local_date;
  }
  return group === "settings" ? row.key === other.key : row.id === other.id;
}

function scan(rows: unknown[], row: Record<string, unknown>, group: string): number {
  for (let i = 0; i < rows.length; i++) {
    if (sameRow(rows[i] as Record<string, unknown>, row, group)) {
      return i;
    }
  }
  return -1;
}

const scanLimit = 8;

export function rowFinder(
  rows: unknown[],
  group: string,
  lookups: number
): (row: unknown) => number {
  const day = group === "days" ? dayEdit(rows as DayRecord[]) : undefined;
  if (day !== undefined && lookups === 1) {
    return (row: unknown) =>
      sameRow(day.row, row as DayRecord, group)
        ? day.index
        : scan(rows, row as DayRecord, group);
  }
  if (lookups <= scanLimit) {
    return (row: unknown) => scan(rows, row as Record<string, unknown>, group);
  }
  const positions = indexRows(rows, group);
  return (row: unknown) => {
    const at = positions["$" + rowId(row as Record<string, unknown>, group)];
    return at === undefined ? -1 : at;
  };
}

function mergeRows(
  before: unknown[],
  changes: unknown[],
  group: string,
  timestamp: number,
  position?: number
): unknown[] {
  if (!changes.length) {
    return before;
  }
  const rows: Record<string, unknown>[] = [],
    positions = changes.length > scanLimit ? indexRows(before, group) : undefined;
  for (let i = 0; i < before.length; i++) {
    rows.push(before[i] as Record<string, unknown>);
  }
  for (let i = 0; i < changes.length; i++) {
    const change = changes[i] as Record<string, unknown>,
      key = positions === undefined ? "" : "$" + rowId(change, group),
      found =
        position !== undefined
          ? position < rows.length && sameRow(rows[position], change, group)
            ? position
            : -1
          : positions === undefined
            ? scan(rows, change, group)
            : -1,
      at = positions === undefined ? (found < 0 ? undefined : found) : positions[key];
    const previous = at !== undefined ? rows[at] : {};
    const next = mergeObject(previous, change);
    if (timestamp > 0) {
      next.updated_at = Math.max(
        timestamp,
        change.updated_at as number,
        at !== undefined ? (previous.updated_at as number) + 1 : 0
      );
    }
    if (group === "days" && changes.length === 1) {
      edit = {
        before: before as DayRecord[],
        after: rows as DayRecord[],
        previous: at === undefined ? undefined : (previous as DayRecord),
        row: next as DayRecord,
        position,
        index: at === undefined ? rows.length : at
      };
    }
    if (at !== undefined) {
      rows[at] = next;
    } else {
      if (positions !== undefined) {
        positions[key] = rows.length;
      }
      rows.push(next);
    }
  }
  return rows;
}

export function mergeRecords(
  before: Records,
  changes: Records,
  revision: string,
  timestamp = 0,
  dayPosition?: number
): Records {
  const result = copyObject(before) as Records;
  result.revision = revision;
  result.initialized = before.initialized || changes.initialized;
  for (let i = 0; i < recordGroups.length; i++) {
    const group = recordGroups[i];
    result[group] = mergeRows(
      before[group] as unknown[],
      changes[group] as unknown[],
      group,
      timestamp,
      group === "days" && changes.days.length === 1 ? dayPosition : undefined
    );
  }
  return result;
}
