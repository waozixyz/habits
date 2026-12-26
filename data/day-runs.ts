import type { DayRecord } from "./records";

// The compact decoder identifies strictly monotone stretches while it already
// has each date in hand. Keep only the most recent immutable snapshot. A habit
// may recur in several stretches, including duplicate dates in file order.
interface Run { start: number; end: number; ascending: boolean }
export interface WeekTotals {
  weeks?: number[]; // Seven Monday-first counts per range.
  totals?: number[]; // Alternating local date and number of completed habits.
}
export interface DayRuns extends WeekTotals {
  days: DayRecord[];
  ordered: Run[];
  byHabit: Record<string, Run[]>;
}
let latest: DayRuns | undefined;

export function dayRuns(days: DayRecord[]) {
  return latest?.days === days ? latest : undefined;
}

export function rememberRuns(days: DayRecord[], starts: number[], summary?: WeekTotals) {
  if (!starts.length) return;
  const ordered: Run[] = [], byHabit: Record<string, Run[]> = {};
  for (let i = 0; i < starts.length; i++) {
    const start = starts[i], end = starts[i + 1] ?? days.length;
    const key = "$" + days[start].habit_id;
    const run = { start, end, ascending: days[start].local_date <= days[end - 1].local_date };
    ordered.push(run);
    if (!byHabit[key]) byHabit[key] = [];
    byHabit[key].push(run);
  }
  latest = { days, ordered, byHabit, weeks: summary?.weeks, totals: summary?.totals };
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

export function lookupRun(index: DayRuns, id: string, date: number) {
  const runs = index.byHabit["$" + id];
  if (!runs) return undefined;
  for (const run of runs) {
    const at = dayBoundary(index.days, run, date);
    if (at < run.end && index.days[at].local_date === date) return index.days[at];
  }
  return undefined;
}
