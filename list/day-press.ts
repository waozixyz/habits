import type { ClickEvent, PointerEvent } from "ziran";
import { pressGesture } from "ziran/ui/press";
import { scrollBy } from "ziran/scroll/index";
import { model, readStatus, recordOwner, writeStatus } from "../data/client";
import type { Records } from "../data/records";
import { findHabit } from "../habit/selectors";
import { toggleDay } from "../habit/actions";
import { state } from "../state";
import { panRows, retainHabit } from "./window";

let owner = -1,
  records: Records | undefined;
let habitId = "",
  localDate = 0,
  target = "";
let screen = "",
  openId = "",
  activeDate = 0,
  habitTab = "",
  monthOffset = 0;

// Taps in the list while an earlier one is being saved, which takes a moment
// with a long history. They are saved one after the other.
interface Tap {
  owner: number;
  id: string;
  date: number;
  decrement: boolean;
}
let waiting: Tap[] = [];

function sameView(): boolean {
  if (
    owner !== recordOwner.value ||
    state.screen.value !== screen ||
    state.dialog.value !== ""
  ) {
    return false;
  }
  // A saved tap selects its habit and day, which the list doesn't show.
  return (
    screen === "overview" ||
    (state.openId.value === openId &&
      state.activeDate.value === activeDate &&
      state.habitTab.value === habitTab &&
      state.monthOffset.value === monthOffset)
  );
}

function writable(): boolean {
  return readStatus.value === "ok" && writeStatus.value !== "pending";
}

function valid(): boolean {
  return (
    sameView() &&
    records === model.value &&
    writable() &&
    findHabit(habitId) !== undefined
  );
}

function apply(id: string, decrement: boolean) {
  if (id !== target) {
    return;
  }
  if (waiting.length === 0 && valid()) {
    retainHabit(habitId);
    toggleDay(habitId, localDate, decrement);
  } else if (screen === "overview" && sameView() && readStatus.value === "ok") {
    waiting.push({ owner, id: habitId, date: localDate, decrement });
  }
}

// Saves the next waiting tap, once the one before it is saved.
function flush(): boolean {
  if (waiting.length === 0) {
    return false;
  }
  if (waiting[0].owner !== recordOwner.value) {
    waiting = [];
    return false;
  }
  if (state.screen.value !== "overview" || state.dialog.value !== "" || !writable()) {
    return false;
  }
  const tap = waiting[0];
  waiting = waiting.slice(1);
  retainHabit(tap.id);
  toggleDay(tap.id, tap.date, tap.decrement);
  return true;
}

const gesture = pressGesture({
  scrollBy: (pixels) =>
    scrollBy(pixels, state.screen.value === "overview" ? "habit-drop-list" : undefined),
  tap: (id: string) => apply(id, false),
  hold: (id: string) => apply(id, true)
});

function remember(id: string, date: number) {
  owner = recordOwner.value;
  records = writable() ? model.value : undefined;
  habitId = id;
  localDate = date;
  target = id + ":" + String(date);
  screen = state.screen.value;
  openId = state.openId.value;
  activeDate = state.activeDate.value;
  habitTab = state.habitTab.value;
  monthOffset = state.monthOffset.value;
}

export const dayPress = {
  active: gesture.active,
  flush,
  start: (id: string, date: number, event: PointerEvent) => {
    if (event.button !== 0) {
      return;
    }
    const habit = findHabit(id);
    if (!habit || (state.screen.value !== "overview" && !writable())) {
      return;
    }
    remember(id, date);
    retainHabit(id);
    gesture.start(target, event, habit.counter_enabled);
    // Only counters need a frame callback to detect long presses. The other
    // cells need their pressed style until a tap or a pan changes the list.
    if (!habit.counter_enabled && state.screen.value === "overview") {
      return false;
    }
  },
  move: (event: PointerEvent) => {
    if (!sameView()) {
      gesture.cancel();
      return false;
    }
    return panRows(event, gesture.move);
  },
  release: (event: PointerEvent) => {
    if (!(screen === "overview" ? sameView() : valid())) {
      gesture.cancel();
    }
    gesture.release(event);
  },
  cancel: gesture.cancel,
  click: (id: string, date: number, event: ClickEvent) => {
    if (event.detail !== 0) {
      return;
    }
    remember(id, date);
    gesture.click(target, event);
  },
  frame: (time: number): boolean => {
    // A check-in or sync can invalidate this tap without interrupting its pan.
    if (!(screen === "overview" ? sameView() : valid())) {
      gesture.cancel();
      return false;
    }
    return gesture.frame(time);
  }
};
