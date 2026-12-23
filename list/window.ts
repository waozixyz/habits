import { bounds, focus, signal, viewport } from "ziran";
import { rowWindow } from "ziran/ui/virtual-list";
import type { RowWindow } from "ziran/ui/virtual-list";
import type { KeyEvent, PointerEvent } from "ziran";
import { model, recordOwner } from "../data/client";
import type { HabitRecord, Links, Records } from "../data/records";
import { links } from "../links/client";
import { habits, ago, count, complete } from "../habit/selectors";
import { planned } from "../habit/schedules";
import { layout } from "./layout";
import { orderPreview } from "./order-preview";

let snapshot: Records | undefined;
let owner = recordOwner.value;
let active: HabitRecord[] = [];
let inactive: HabitRecord[] = [];
const retained = signal("");

interface RowIndex {
  rows?: HabitRecord[];
  positions: Record<string, number>;
}

const activeIndex: RowIndex = { positions: {} };
const inactiveIndex: RowIndex = { positions: {} };

let previousRows: HabitRecord[] | undefined;
let previousFocus = "";
let previousDrag = "";
let previousIndices: number[] = [];
let previousFirst = 0;
let previousEnd = 0;

function rows() {
  if (owner !== recordOwner.value) {
    owner = recordOwner.value;
    retained.value = "";
    previousRows = undefined;
  }
  if (snapshot !== model.value) {
    if (orderPreview.value.length > 0) {
      orderPreview.value = [];
    }
    const unchanged = snapshot !== undefined && snapshot.habits === model.value.habits;
    snapshot = model.value;
    if (unchanged) {
      return;
    }
    previousRows = undefined;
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

export const activeRowHeight = 60;
let renderedWindow: RowWindow | undefined;

function screenWindow(count: number, top: number): RowWindow {
  const height = viewport().height;
  return rowWindow(
    count,
    activeRowHeight,
    top,
    height,
    Math.max(2, Math.ceil(height / activeRowHeight))
  );
}

// A touch pan can reuse the current tree until it needs a new virtual row.
// The scroll service moves measured bounds immediately on the native host.
export function panRows(
  event: PointerEvent,
  move: (event: PointerEvent) => void | false
) {
  const before =
    event.pointerType === "touch" ? bounds("habit-active-rows") : undefined;
  const changed = move(event);
  if (before !== undefined) {
    const after = bounds("habit-active-rows");
    if (after !== undefined && before.y !== after.y) {
      const list = bounds("habit-drop-list");
      if (list !== undefined && list.height > 0) {
        // Use the overscan of the actual rendered window across successive moves.
        // A new render invalidates this snapshot when it asks for retained rows.
        const count = activeHabits().length;
        const rendered = renderedWindow ?? screenWindow(count, before.y);
        renderedWindow = rendered;
        const top = list.y - after.y;
        if (
          (rendered.first === 0 || top >= rendered.first * activeRowHeight) &&
          (rendered.end === count ||
            top + list.height <= rendered.end * activeRowHeight)
        ) {
          return false;
        }
      }
    }
  }
  return changed;
}

export function inactiveHabits(): HabitRecord[] {
  rows();
  return inactive;
}

export function retainHabit(id: string) {
  rows();
  retained.value = id;
}

function rowIndex(all: HabitRecord[], paused: boolean): Record<string, number> {
  const index = paused ? inactiveIndex : activeIndex;
  if (index.rows !== all) {
    index.rows = all;
    index.positions = {};
    for (let i = 0; i < all.length; i++) {
      const key = "$" + all[i].id;
      if (index.positions[key] === undefined) {
        index.positions[key] = i;
      }
    }
  }
  return index.positions;
}

export function retainedRows(paused: boolean, dragging: string): number[] {
  if (!paused) {
    renderedWindow = undefined;
  }
  const all = paused ? inactiveHabits() : activeHabits();
  const focused = retained.value;
  let first = 0;
  let end = 0;
  if (!paused) {
    const box = bounds("habit-active-rows");
    const band = screenWindow(all.length, box === undefined ? 0 : box.y);
    first = band.first;
    end = band.end;
  }
  if (focused === "" && dragging === "" && first === end) {
    previousRows = undefined;
    return [];
  }
  if (
    previousRows === all &&
    previousFocus === focused &&
    previousDrag === dragging &&
    previousFirst === first &&
    previousEnd === end
  ) {
    return previousIndices;
  }
  // The range changes while scrolling. Resolve the exceptional rows only
  // when needed and rebuild their index when the ordering changes.
  const positions =
    focused === "" && dragging === "" ? undefined : rowIndex(all, paused);
  const focusIndex = positions?.["$" + focused] ?? -1;
  const dragIndex = positions?.["$" + dragging] ?? -1;
  const firstExtra = Math.min(focusIndex, dragIndex);
  const secondExtra = Math.max(focusIndex, dragIndex);
  const keep: number[] = [];
  if (firstExtra >= 0 && firstExtra < first) {
    keep.push(firstExtra);
  }
  if (secondExtra >= 0 && secondExtra < first && secondExtra !== firstExtra) {
    keep.push(secondExtra);
  }
  for (let i = first; i < end; i++) {
    keep.push(i);
  }
  if (firstExtra >= end) {
    keep.push(firstExtra);
  }
  if (secondExtra >= end && secondExtra !== firstExtra) {
    keep.push(secondExtra);
  }
  previousRows = all;
  previousFocus = focused;
  previousDrag = dragging;
  previousFirst = first;
  previousEnd = end;
  previousIndices = keep;
  return keep;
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
// list. Retain the destination before requesting focus so the host can render
// and reveal it.
export function rowTab(habit: HabitRecord, control: number, event: KeyEvent): boolean {
  if (event.key !== "Tab" || event.ctrlKey || event.altKey) {
    return false;
  }
  retainHabit(habit.id);
  const paused = habit.deactivated;
  const back = event.shiftKey && control === -1;
  const forward = !event.shiftKey && (paused || control === lastDay(habit));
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
      if (last >= 0) {
        id = `habit-day-${target.id}-${last}`;
      }
    }
    focus(id);
    return true;
  }
  return false;
}
