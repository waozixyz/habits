import type { Links, HabitRecord } from "../data/records";
import { linkedCounts } from "./sessions";
import { hasLinkedTargets } from "./targets";

let previous: Links | undefined,
  counts: Record<string, Record<string, number>> = {};
// Link snapshots are replaced on refresh. Habits with the same linked targets
// share one date index instead of scanning every session for every day cell.
export function sessionCounts(
  links: Links,
  habit: HabitRecord
): Record<string, number> {
  if (previous !== links) {
    previous = links;
    counts = {};
  }
  const keys = habit.linked_targets;
  const key =
    String(habit.sync_activity) + (keys === undefined ? "" : JSON.stringify(keys));
  if (counts[key] === undefined) {
    counts[key] = linkedCounts(links, habit);
  }
  return counts[key];
}

export function sessionCount(links: Links, habit: HabitRecord, date: number): number {
  return hasLinkedTargets(habit) ? sessionCounts(links, habit)[String(date)] || 0 : 0;
}
