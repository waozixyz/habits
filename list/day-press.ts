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

function valid(): boolean {
  return (
    owner === recordOwner.value &&
    records === model.value &&
    readStatus.value === "ok" &&
    writeStatus.value !== "pending" &&
    state.screen.value === screen &&
    state.openId.value === openId &&
    state.activeDate.value === activeDate &&
    state.habitTab.value === habitTab &&
    state.monthOffset.value === monthOffset &&
    state.dialog.value === "" &&
    findHabit(habitId) !== undefined
  );
}

function apply(id: string, decrement: boolean) {
  if (id !== target || !valid()) {
    return;
  }
  retainHabit(habitId);
  toggleDay(habitId, localDate, decrement);
}

const gesture = pressGesture({
  scrollBy: (pixels) =>
    scrollBy(pixels, state.screen.value === "overview" ? "habit-drop-list" : undefined),
  tap: (id: string) => apply(id, false),
  hold: (id: string) => apply(id, true)
});

function remember(id: string, date: number) {
  owner = recordOwner.value;
  records = model.value;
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
  start: (id: string, date: number, event: PointerEvent) => {
    if (event.button !== 0) {
      return;
    }
    const habit = findHabit(id);
    if (!habit || readStatus.value !== "ok" || writeStatus.value === "pending") {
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
  move: (event: PointerEvent) => panRows(event, gesture.move),
  release: (event: PointerEvent) => {
    if (!valid()) {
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
    if (!valid()) {
      gesture.cancel();
      return false;
    }
    return gesture.frame(time);
  }
};
