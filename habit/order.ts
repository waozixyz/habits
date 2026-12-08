import type { HabitRecord } from "../data/records";

export type ReorderAction = "move" | "activate" | "deactivate";

// Original MoveHabit insertion rules: inactive records retain their place in
// the complete ordering while the drop position counts only active habits.
export function reorderedHabits(
  all: HabitRecord[],
  id: string,
  position: number,
  action: ReorderAction
): HabitRecord[] {
  if (position !== Math.floor(position)) {
    return all;
  }
  let index = -1;
  const active: number[] = [];
  for (let i = 0; i < all.length; i++) {
    if (all[i].id === id) {
      index = i;
    }
    if (!all[i].deactivated) {
      active.push(i);
    }
  }
  if (index < 0) {
    return all;
  }
  const paused = all[index].deactivated;
  let target = index;
  if (action === "deactivate") {
    if (paused) {
      return all;
    }
  } else {
    if (paused !== (action === "activate")) {
      return all;
    }
    if (paused) {
      if (position >= 0 && position < active.length) {
        const before = active[position];
        target = index < before ? before - 1 : before;
      } else if (active.length) {
        const after = active[active.length - 1];
        target = index < after ? after : after + 1;
      }
    } else if (active.length) {
      target =
        active[
          position >= 0 && position < active.length ? position : active.length - 1
        ];
    }
  }
  if (target === index && paused === (action === "deactivate")) {
    return all;
  }
  const ordered: HabitRecord[] = [];
  let source = 0;
  for (let i = 0; i < all.length; i++) {
    if (i === target) {
      ordered.push(all[index]);
    } else {
      if (source === index) {
        source++;
      }
      ordered.push(all[source++]);
    }
  }
  return ordered;
}
