import { bounds, focus, signal } from "ziran";
import type { KeyEvent } from "ziran";
import { model, recordOwner } from "../data/client";
import type { HabitRecord, Links, Records } from "../data/records";
import { links } from "../links/client";
import { habits, ago, count, complete } from "../habit/selectors";
import { planned } from "../habit/schedules";
import { expandedHabitId, guideExpanded } from "../guide/state";
import { layout } from "./layout";
import { orderPreview } from "./order-preview";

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
    if (orderPreview.value.length > 0) {
      orderPreview.value = [];
    }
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
  return orderPreview.value.length > 0 ? orderPreview.value : active;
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
    heights.push(all[i].id === expanded && box ? 60 + box.height : 60);
  }
  return heights;
}

let shownRecords: Records | undefined;
let shownLinks: Links | undefined;
let shownToday = 0;
let shownDays: Record<string, boolean> = {};

export function hasDay(habit: HabitRecord, offset: number): boolean {
  const date = ago(offset);
  if (
    shownRecords !== model.value ||
    shownLinks !== links.value ||
    shownToday !== ago(0)
  ) {
    shownRecords = model.value;
    shownLinks = links.value;
    shownToday = ago(0);
    shownDays = {};
  }
  const key = habit.id + ":" + date;
  let shown = shownDays[key];
  if (shown === undefined) {
    shown =
      planned(habit, date) || count(habit.id, date) > 0 || complete(habit.id, date);
    shownDays[key] = shown;
  }
  return shown;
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
