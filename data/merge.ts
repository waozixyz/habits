import { copyDays } from "./indexed-days";
import { validScheduleDate } from "../habit/schedules";
import { dayRuns, lookupRun, runPosition, ranges, type Run, type DayRuns } from "./day-runs";
import { mergeObject } from "ziran/json/json";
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

// Replacements preserve the original run boundaries. Guest inserts append
// singleton runs. Keep only offsets, never stale weekly totals or row arrays.
let retained: Run[] | undefined;
export function historyRuns(days: DayRecord[]) {
  const index = dayRuns(days);
  if (index || !retained || edit?.after !== days) return index;
  const starts = retained.map(run => run.start);
  for (let i = retained[retained.length - 1].end; i < days.length; i++) starts.push(i);
  return ranges(days, starts);
}

// Award polls can span several taps. Keep only changed rows, never a chain of
// full history arrays. A different source, bulk edit or overflow breaks the
// sequence, so consumers can only replay a contiguous, identified suffix.
export interface DayDelta {
  previous?: DayRecord;
  row: DayRecord;
}
let sequence: DayDelta[] = [];
let sequenceDays: DayRecord[] | undefined;
export function daySequence(days: DayRecord[]) {
  if (sequenceDays !== days) {
    sequenceDays = days;
    sequence = [];
  }
  return sequence;
}

export function dayEdit(days: DayRecord[]): DayEdit | undefined {
  return edit !== undefined && edit.after === days ? edit : undefined;
}

// Share the overview lookup with the merger. Row references stay valid even
// when an ordered insert moves every later row to a different position.
let indexedDays: DayRecord[] | undefined;
let duplicateDays = false;
let baseRuns: DayRuns | undefined;
let dayBuckets: Record<string, Record<string, DayRecord>> = {};

function indexDay(row: DayRecord, replace: boolean) {
  let bucket = dayBuckets["$" + row.habit_id];
  if (bucket === undefined) {
    bucket = {};
    dayBuckets["$" + row.habit_id] = bucket;
  }
  const key = String(row.local_date);
  if (replace || bucket[key] === undefined) {
    bucket[key] = row;
  } else {
    duplicateDays = true;
  }
}

function indexDays(days: DayRecord[]) {
  if (indexedDays === days) {
    return;
  }
  const edit = dayEdit(days);
  if (edit !== undefined && edit.before === indexedDays) {
    indexDay(edit.row, true);
  } else {
    dayBuckets = {};
    duplicateDays = false;
    baseRuns = dayRuns(days);
    if (!baseRuns) fillDays(days);
  }
  indexedDays = days;
}

function fillDays(days: DayRecord[]) {
  for (let i = 0; i < days.length; i++) indexDay(days[i], false);
}

// The overview uses the first saved row for a date. Awards historically use
// the last. Share the index unless the document actually has duplicate days.
export function awardDays(days: DayRecord[]) {
  indexDays(days);
  if (baseRuns) {
    // Awards need the entire snapshot, including any intervening edits.
    baseRuns = undefined;
    dayBuckets = {};
    fillDays(days);
  }
  if (!duplicateDays) return dayBuckets;
  const grouped: Record<string, Record<string, DayRecord>> = {};
  for (const row of days) {
    const key = "$" + row.habit_id;
    if (!grouped[key]) grouped[key] = {};
    grouped[key][String(row.local_date)] = row;
  }
  return grouped;
}

export function indexedDay(days: DayRecord[], id: string, date: number): DayRecord | undefined {
  indexDays(days);
  const bucket = dayBuckets["$" + id];
  const row = bucket === undefined ? undefined : bucket[String(date)];
  return row === undefined && baseRuns ? lookupRun(baseRuns, id, date) : row;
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

function findSingle(rows: unknown[], change: Record<string, unknown>, group: string): number {
  const runs = group === "days" ? historyRuns(rows as DayRecord[]) : undefined;
  if (runs) {
    const day = change as DayRecord;
    return runPosition(runs, day.habit_id, day.local_date);
  }
  if (group === "days" && indexedDays !== undefined && rows === indexedDays) {
    const day = change as DayRecord;
    const known = indexedDay(indexedDays, day.habit_id, day.local_date);
    return known === undefined ? -1 : rows.indexOf(known);
  }
  return scan(rows, change, group);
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
  // A single-day edit repeats the previous lookup: the last merge knows the
  // row it changed and where it landed, so the next tap on that day skips
  // the scan of a long history.
  const day =
    group === "days" && changes.length === 1
      ? dayEdit(before as DayRecord[])
      : undefined;
  const rows = (group === "days" ? copyDays(before as DayRecord[]) : before.slice(0)) as Record<string, unknown>[],
    positions = changes.length > scanLimit ? indexRows(before, group) : undefined;
  for (let i = 0; i < changes.length; i++) {
    const change = changes[i] as Record<string, unknown>,
      key = positions === undefined ? "" : "$" + rowId(change, group),
      found =
        position !== undefined
          ? position < rows.length && sameRow(rows[position], change, group)
            ? position
            : -1
          : day !== undefined && sameRow(day.row, change, group)
            ? day.index
            : positions === undefined
              ? changes.length === 1
                ? findSingle(before, change, group)
                : scan(rows, change, group)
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
      if (sequenceDays !== before || sequence.length >= 32) sequence = [];
      sequenceDays = rows as DayRecord[];
      sequence.push({
        previous: at === undefined ? undefined : (previous as DayRecord),
        row: next as DayRecord
      });
      // Ordered account inserts can move the entire suffix after this merge.
      const base = dayRuns(before as DayRecord[]);
      if (base) retained = base.ordered;
      else if (edit?.after !== before) retained = undefined;
      if (retained && at === undefined && (position !== undefined ||
          !validScheduleDate((next as DayRecord).local_date) ||
          rows.length - retained[retained.length - 1].end >= 256)) retained = undefined;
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
  // Groups are replaced, never mutated: an unchanged group keeps the previous
  // array and a merged row is a new object, so only the envelope is copied
  // here. A deep copy of every history row made each check-in pay for the
  // whole document twice.
  const result = { ...before } as Records;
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
