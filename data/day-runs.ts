import type { DayDelta } from "./merge";
import type { DayRecord } from "./records";

// The compact decoder identifies strictly monotone stretches while it already
// has each date in hand. Keep only the most recent immutable snapshot. A habit
// may recur in several stretches, including duplicate dates in file order.
export interface Run { start: number; end: number; ascending: boolean }
export interface WeekTotals {
  owners?: string[]; // Original range owners before a checkpoint split.
  edits?: DayDelta[];
  weeks?: number[]; // Seven Monday-first counts per range.
  totals?: number[]; // Alternating local date and number of completed habits.
}
export interface DayRuns extends WeekTotals {
  days: DayRecord[];
  newestDate: number;
  ordered: Run[];
  byHabit: Record<string, Run[]>;
}
let latest: DayRuns | undefined;

export function dayRuns(days: DayRecord[]) {
  return latest?.days === days ? latest : undefined;
}

export function rememberRuns(days: DayRecord[], starts: number[], summary?: WeekTotals) {
  if (starts.length) latest = ranges(days, starts, summary);
}

export function ranges(days: DayRecord[], starts: number[], summary?: WeekTotals): DayRuns {
  const ordered: Run[] = [], byHabit: Record<string, Run[]> = {};
  let newestDate = 0;
  for (let i = 0; i < starts.length; i++) {
    const start = starts[i], end = starts[i + 1] ?? days.length;
    const key = "$" + days[start].habit_id;
    const run = { start, end, ascending: days[start].local_date <= days[end - 1].local_date };
    newestDate = Math.max(newestDate, days[run.ascending ? end - 1 : start].local_date);
    ordered.push(run);
    if (!byHabit[key]) byHabit[key] = [];
    byHabit[key].push(run);
  }
  return { days, newestDate, ordered, byHabit, weeks: summary?.weeks, totals: summary?.totals,
    owners: summary?.owners, edits: summary?.edits };
}

// First date >= the target in ascending order, or <= in descending order.
export function dayBoundary(days: DayRecord[], run: Run, date: number) {
  let low = run.start, high = run.end;
  while (low < high) {
    const mid = Math.floor((low + high) / 2), value = days[mid].local_date;
    if (run.ascending ? value < date : value > date) low = mid + 1;
    else high = mid;
  }
  return low;
}

export function runPosition(index: DayRuns, id: string, date: number) {
  const runs = index.byHabit["$" + id];
  if (!runs) return -1;
  for (const run of runs) {
    // Today is usually newer than every saved date when the overview opens.
    // Check the newest endpoint before walking the range for each habit.
    const newest = index.days[run.ascending ? run.end - 1 : run.start];
    if (date > newest.local_date) continue;
    if (date === newest.local_date) return run.ascending ? run.end - 1 : run.start;
    const at = dayBoundary(index.days, run, date);
    if (at < run.end && index.days[at].local_date === date) return at;
  }
  return -1;
}

export function lookupRun(index: DayRuns, id: string, date: number) {
  const at = runPosition(index, id, date);
  return at < 0 ? undefined : index.days[at];
}

// Validate inserts against the immutable base before splicing shifts its
// offsets. A repeated date needs the ordinary last-row-wins recount.
export function checkpointTotals(days: DayRecord[], starts: number[], summary: WeekTotals,
                                 inserted: DayRecord[]): WeekTotals | undefined {
  if (!summary.weeks || !summary.totals) return undefined;
  const base = ranges(days, starts);
  const seen: Record<string, boolean> = {};
  for (const row of inserted) {
    const key = "$" + row.habit_id + ":" + row.local_date;
    if (seen[key] || lookupRun(base, row.habit_id, row.local_date)) return undefined;
    seen[key] = true;
  }
  return { weeks: summary.weeks, totals: summary.totals, edits: [],
    owners: starts.map(start => days[start].habit_id) };
}

// Preserve file order across split runs. Callers differ on whether the first
// or last duplicate day wins, so they still receive every matching row.
export function habitDays(index: DayRuns, id: string, first = 0, last = 99991231) {
  const rows: DayRecord[] = [];
  const days = index.days;
  for (const run of index.byHabit["$" + id] ?? []) {
    const start = dayBoundary(days, run, run.ascending ? first : last);
    const end = dayBoundary(days, run, run.ascending ? last + 1 : first - 1);
    for (let i = start; i < end; i++) rows.push(days[i]);
  }
  return rows;
}
