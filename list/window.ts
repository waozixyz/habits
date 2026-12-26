import { bounds, focus, signal, viewport } from "ziran";
import type { KeyEvent, ScrollEvent, ScrollPhaseEvent } from "ziran";
import { model, recordOwner } from "../data/client";
import type { HabitRecord, Links, Records } from "../data/records";
import { dayEdit } from "../data/merge";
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
// The rows that are built. Each picture of a moving list is the last one, moved, as
// long as they cover it. So nothing here may measure the list while it is drawn.
const band = signal<RowBand>({ first: 0, end: 0 });
const restTime = 150;

interface RowBand {
  first: number;
  end: number;
}

let listTop = 0;
let listHeight = 0;
let moved = false;
let refillAfter = -1;
let restsAt = -1;
let glideVelocity = 0;

// A release can be followed by a fast glide or by another drag. Observe
// the velocity here and wait for actual movement before changing the window.
export function listScrollPhase(event: ScrollPhaseEvent): boolean {
  glideVelocity = event.phase === "glide" ? event.velocityY : 0;
  return false;
}

// Even in the embedded view the summary button (44 + two 8px margins)
// and fixed heading (40) cannot scroll or shrink. Until layout supplies
// the actual list height, exclude only that guaranteed space. Keep partial
// rows and the normal scroll reserve once the list has been measured.
function visibleRows(count: number): RowBand {
  const height = listHeight || Math.max(0, viewport().height - (44 + 2 * 8 + 40));
  const end = Math.min(count, Math.ceil((listTop + height) / activeRowHeight));
  return { first: Math.min(end, Math.floor(listTop / activeRowHeight)), end };
}

function setBand(first: number, end: number): boolean {
  if (first === band.value.first && end === band.value.end) {
    return false;
  }
  band.value = { first, end };
  return true;
}

// The renderer may travel a screen between callbacks, in either direction.
// Refill only when the next screen in either direction would expose a gap.
export function prepareRows(count: number, settled: boolean, idle = false, travel = 0): boolean {
  const seen = visibleRows(count);
  const reserve = Math.ceil((listHeight || viewport().height) / activeRowHeight);
  const ahead = reserve + Math.ceil(reserve / 2);
  // Spend idle time on a wider window, shifting any space beyond an
  // endpoint to the opposite side. Keep ordinary refills small during motion.
  const capacity = Math.max(reserve + 1 + 2 * ahead, Math.min(64, 6 * reserve));
  if (idle) {
    const extra = Math.floor((capacity - (seen.end - seen.first)) / 2);
    // Keep a warm window through small corrections. Recenter only when
    // a side has less than two screens left, or the viewport changed size.
    const margin = Math.min(extra, 2 * reserve);
    const ready = band.value;
    if (
      ready.end <= count &&
      ready.end - ready.first === Math.min(count, capacity) &&
      ready.first <= Math.max(0, seen.first - margin) &&
      ready.end >= Math.min(count, seen.end + margin)
    ) {
      return false;
    }
    const start = Math.max(0, Math.min(seen.first - extra, count - capacity));
    return setBand(start, Math.min(count, start + capacity));
  }
  // Begin the next refill while the previous picture still has room to glide.
  // Keep a full screen for reversals. At an edge keep the three-screen window
  // intact for the first screen of travel, including a change of direction.
  // On the Moto a replacement took eight display intervals. A glide can
  // exhaust the reserve in that time, even if its first sample is less than
  // one row past release. A drag or reversal still needs a full row.
  const fastGlide = glideVelocity * travel > 0 && Math.abs(glideVelocity) * 150 >= reserve * activeRowHeight;
  const step = fastGlide ? 0 : activeRowHeight;
  const forward = travel >= step && seen.first > reserve;
  const backward = travel <= -step && seen.end + reserve < count;
  // When leaving a warm edge, keep the prepared lead through successive
  // refills. Merely requesting a smaller band earlier shortens the next
  // glide by exactly that distance. Never grow past the idle budget.
  const warm = band.value.end - band.value.first > reserve + 1 + 2 * ahead;
  // Spend the same extra rows on the trigger and the replacement. This
  // keeps the distance between refills while buying time to build each one.
  // Leave one slot free so a directional band stays distinct from a centered
  // idle window even when both ends of the viewport cut through a row.
  const extraLead = Math.max(0, Math.min(Math.ceil(reserve / 2), capacity - 5 * reserve - 3));
  const lead = Math.min(3 * reserve + extraLead, capacity - 2 * reserve - 2);
  const moving = warm && lead > 2 * reserve &&
    seen.first >= band.value.first && seen.end <= band.value.end;
  // A centered idle window already covers a reversal. Spending its extra
  // margin during release would rebuild rows synchronously under the finger.
  const centered = band.value.first > 0 && band.value.end < count &&
    band.value.end - band.value.first === capacity;
  // In a centered band leave a screen of travel plus two partial rows for
  // the drag and lift. Use the rest of that side to start the first refill
  // early enough for a fast reversal without mounting additional rows.
  const margin = Math.floor((capacity - reserve) / 2);
  const reversal = Math.max(reserve, margin - reserve - 2);
  // Leave three rows of travel after a short batch. Restore the normal
  // trigger as each successive batch increases the prepared lead.
  const width = band.value.end - band.value.first;
  const partial = moving && !centered && width < lead + 2 * reserve + 1;
  const rolling = 2 * reserve + extraLead;
  const trigger = !moving ? reserve : centered && !fastGlide ? reversal
    : partial ? Math.min(rolling, width - 2 * reserve - 4) : rolling;
  const first = Math.max(0, seen.first - (backward ? trigger : reserve));
  const end = Math.min(count, seen.end + (forward ? trigger : reserve));
  if (
    band.value.first <= first &&
    band.value.end >= end &&
    band.value.end - band.value.first <= capacity
  ) {
    return false;
  }
  // At an endpoint the clipped side needs no reserve. Keep enough of that
  // space on the other side to reverse a full screen before the next refill.
  const edgeRows = settled ? 0 : 3 * reserve;
  // The first refill from a centered window replaces many more rows than
  // a rolling refill. At release we may still be waiting for the velocity
  // event. Keep three screens then, and split again for a confirmed fast
  // glide or when even the last complete screen has been consumed.
  let far = moving ? lead : 2 * ahead - reserve - 1;
  if ((centered || partial) && moving && (forward || backward)) {
    const remaining = forward ? band.value.end - seen.end : seen.first - band.value.first;
    const urgent = fastGlide || remaining + 1 < reserve;
    const initial = urgent ? Math.max(2 * reserve + 3, remaining + reserve + 2) : 3 * reserve;
    // Restoring the whole lead in the second batch only moves the stall
    // to the next boundary. Limit new rows while the list catches up.
    const follow = Math.max(2 * reserve + 3, remaining + ahead);
    far = Math.min(lead, partial ? follow : initial);
  }
  const before = forward ? reserve + 1 : backward ? far : ahead;
  const after = backward ? reserve + 1 : forward ? far : ahead;
  const start = Math.max(0, Math.min(seen.first - before, count - edgeRows));
  const stop = Math.min(count, Math.max(seen.end + after, edgeRows));
  return setBand(start, stop);
}

// The list is about to show another place. Returns whether it needs new rows first.
export function listScrolled(event: ScrollEvent): boolean {
  const list = event.currentTarget;
  const previous = listTop;
  listTop = Math.max(0, list.scrollTop);
  listHeight = list.clientHeight;
  moved = true;
  return prepareRows(activeHabits().length, false, false, listTop - previous);
}

export function listAtRest(time: number): boolean {
  return !moved && (restsAt < 0 || time >= restsAt);
}

// The next ordinary account poll may be a second away. A quiet window
// must still wake for both the first settled measurement and the refill.
export function listDeadline(time: number, next: number): number {
  if (restsAt > time) next = Math.min(next, restsAt);
  if (refillAfter > time) next = Math.min(next, refillAfter);
  return next;
}

// Builds rows ahead while nobody touches the list.
export function buildRowsAhead(time: number, busy: boolean): boolean {
  // Leave the edge animation alone. Only a real scroll schedules extra rows,
  // so opening the tab and checking off a day keep their small working set.
  if (moved || (busy && refillAfter >= 0)) {
    refillAfter = time + 750;
  }
  if (moved || busy) {
    moved = false;
    restsAt = time + restTime;
  }
  if (busy || !listAtRest(time)) {
    return false;
  }
  // Its box stays where it is, so asking for it doesn't disturb a moving list.
  const list = bounds("habit-drop-list");
  if (list === undefined) {
    return false;
  }
  // At an endpoint the offset stops before the glow or stretch. Leave
  // urgent coverage to listScrolled and keep the pending refill until a
  // quiet sample. The deadline also wakes a sleeping host to check again.
  if (list.scrollEdgeActive) {
    restsAt = time + restTime;
    return false;
  }
  listTop = Math.max(0, list.scrollY);
  listHeight = list.height;
  const idle = refillAfter >= 0 && time >= refillAfter;
  if (idle) refillAfter = -1;
  return prepareRows(activeHabits().length, true, idle);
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
  const all = paused ? inactiveHabits() : activeHabits();
  const focused = retained.value;
  let first = 0;
  let end = 0;
  if (!paused) {
    const built = band.value.end > 0 ? band.value : visibleRows(all.length);
    // When removals clamp the scroll offset, shift the prepared window back
    // with it before the next scroll callback. Never leave an empty tail.
    end = Math.min(built.end, all.length);
    first = Math.max(0, end - (built.end - built.first));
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
  const next = model.value;
  const today = ago(0);
  if (
    shownRecords === undefined ||
    shownRecords.habits !== next.habits ||
    shownLinks !== links.value ||
    shownToday !== today
  ) {
    shownLinks = links.value;
    shownToday = today;
    shownDays = {};
  } else if (shownRecords.days !== next.days) {
    const edit = dayEdit(next.days);
    if (edit !== undefined && edit.before === shownRecords.days) {
      // An unscheduled day can appear or disappear when its count changes.
      delete shownDays[edit.row.habit_id + ":" + edit.row.local_date];
    } else {
      shownDays = {};
    }
  }
  shownRecords = next;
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
