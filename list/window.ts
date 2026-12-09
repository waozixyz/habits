import { bounds, focus, signal } from "ziran/ui";
import type { KeyEvent } from "ziran/ui";
import { model, recordOwner } from "../data/client";
import type { HabitRecord, Records } from "../data/records";
import { habits, ago, count, complete } from "../habit/selectors";
import { planned } from "../habit/schedules";
import { expandedHabitId, guideExpanded } from "../guide/state";
import { layout } from "./layout";

let snapshot: Records | undefined;
let owner = recordOwner.value;
let active: HabitRecord[] = [];
let inactive: HabitRecord[] = [];
const retained = signal("");

function rows() {
  if (owner !== recordOwner.value) {
    owner = recordOwner.value;
    retained.value = "";
  }
  if (snapshot !== model.value) {
    snapshot = model.value;
    active = [];
    inactive = [];
    const all = habits();
    for (let i = 0; i < all.length; i++) {
      (all[i].deactivated ? inactive : active).push(all[i]);
    }
  }
}

export function activeHabits(): HabitRecord[] {
  rows();
  return active;
}

export function inactiveHabits(): HabitRecord[] {
  rows();
  return inactive;
}

export function retainHabit(id: string) {
  rows();
  retained.value = id;
}

export function retainedRows(paused: boolean, dragging: string): number[] {
  const all = paused ? inactiveHabits() : activeHabits();
  const keep: number[] = [];
  const expanded = paused ? "" : expandedHabitId();
  for (let i = 0; i < all.length; i++) {
    if (
      all[i].id === retained.value ||
      all[i].id === dragging ||
      all[i].id === expanded
    ) {
      keep.push(i);
    }
  }
  return keep;
}

export function habitRowHeights(): number[] {
  const all = activeHabits(),
    expanded = expandedHabitId(),
    box = expanded ? bounds(`habit-expanded-${expanded}`) : undefined,
    heights: number[] = [];
  for (let i = 0; i < all.length; i++) {
    heights.push(all[i].id === expanded ? 76 + (box ? box.height : 0) : 60);
  }
  return heights;
}

export function hasDay(habit: HabitRecord, offset: number): boolean {
  return (
    planned(habit, ago(offset)) ||
    count(habit.id, ago(offset)) > 0 ||
    complete(habit.id, ago(offset))
  );
}

function lastDay(habit: HabitRecord): number {
  for (let i = layout().days - 1; i >= 0; i--) {
    if (hasDay(habit, i)) {
      return i;
    }
  }
  return -1;
}

// Crossing a virtual window must follow the same tab order as the complete
// list. Retain the destination before requesting focus, so the host can render
// and reveal it. Expanded actions remain between this row's days and the next.
export function rowTab(
  habit: HabitRecord,
  control: number | "actions",
  event: KeyEvent
): boolean {
  if (event.key !== "Tab" || event.ctrlKey || event.altKey) {
    return false;
  }
  retainHabit(habit.id);
  const paused = habit.deactivated;
  const back = event.shiftKey && control === -1;
  const forward =
    !event.shiftKey &&
    (paused ||
      control === "actions" ||
      (!guideExpanded(habit.id) && control === lastDay(habit)));
  if (!back && !forward) {
    return false;
  }
  const all = paused ? inactiveHabits() : activeHabits();
  for (let i = 0; i < all.length; i++) {
    if (all[i].id !== habit.id) {
      continue;
    }
    const next = i + (back ? -1 : 1);
    if (next < 0 || next >= all.length) {
      return false;
    }
    const target = all[next];
    retainHabit(target.id);
    let id = paused ? `inactive-${target.id}` : `habit-name-${target.id}`;
    if (back && !paused) {
      const last = lastDay(target);
      if (guideExpanded(target.id)) {
        id = `habit-statistics-${target.id}`;
      } else if (last >= 0) {
        id = `habit-day-${target.id}-${last}`;
      }
    }
    focus(id);
    return true;
  }
  return false;
}
