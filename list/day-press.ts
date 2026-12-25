import type { ClickEvent, PointerEvent } from "ziran";
import { pressGesture } from "ziran/ui/press";
import { scrollBy } from "ziran/scroll/index";
import { model, readStatus, recordOwner, settleWrites, writeStatus } from "../data/client";
import type { Records } from "../data/records";
import { dayEdit } from "../data/merge";
import { ago, findHabit } from "../habit/selectors";
import { onWindowState } from "ziran/react/window-state";
import { monotonicMilliseconds } from "ziran/time/time";
import { plainDayTap, saveDayTaps, stepCount, toggleDay, type DayTap } from "../habit/actions";
import { state } from "../state";
import { hasDay, retainHabit } from "./window";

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

// Day counters can drain without navigating. Overview taps may open an editor.
interface Tap extends DayTap {
  day: boolean;
  owner: number;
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

function dayCounter(): boolean {
  if (screen !== "day" || habitId !== openId || localDate !== activeDate) return false;
  const habit = findHabit(habitId);
  return !!habit && habit.counter_enabled && !habit.sync_activity && !habit.linked_targets?.length;
}

function canFinish(): boolean {
  return (screen === "overview" || dayCounter()) ? sameView() : valid();
}

function apply(id: string, decrement: boolean) {
  if (id !== target) {
    return;
  }
  if (waiting.length && waiting[0].owner !== recordOwner.value) waiting = [];
  if (dayCounter() && sameView() && readStatus.value === "ok") {
    if (waiting.length === 0 && writable()) {
      stepCount(habitId, localDate, decrement ? -1 : 1);
    } else {
      waiting.push({ owner, id: habitId, date: localDate, decrement, day: true });
    }
  } else if (waiting.length === 0 && valid()) {
    retainHabit(habitId);
    toggleDay(habitId, localDate, decrement);
  } else if (screen === "overview" && sameView() && readStatus.value === "ok") {
    waiting.push({ owner, id: habitId, date: localDate, decrement, day: false });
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
  if (!writable()) return false;
  const overview = state.screen.value === "overview" && state.dialog.value === "";
  const first = waiting[0];
  // Different days need distinct incremental writes. Combining them would
  // turn a bounded history edit into a full document rewrite.
  let end = 1;
  if (first.day || (overview && waiting.length > 1 && plainDayTap(first))) {
    while (end < waiting.length && waiting[end].id === first.id &&
      waiting[end].date === first.date && waiting[end].day === first.day) end++;
  }
  if (first.day || end > 1) {
    const taps = waiting.slice(0, end);
    waiting = waiting.slice(end);
    const last = taps[end - 1];
    if (!last.day) {
      retainHabit(last.id);
      state.dayReturn.value = "overview";
      state.openId.value = last.id;
      state.activeDate.value = last.date;
    }
    saveDayTaps(taps, first.owner, overview);
    return true;
  }
  if (!overview) {
    return false;
  }
  const tap = waiting[0];
  waiting = waiting.slice(1);
  retainHabit(tap.id);
  toggleDay(tap.id, tap.date, tap.decrement);
  return true;
}

// No further frame is guaranteed. Settle the in-flight write before building
// one patch against its durable revision. Bound polling if storage stalls.
function background() {
  const current = recordOwner.value;
  if (waiting.length && waiting[0].owner !== current) waiting = [];
  const deadline = monotonicMilliseconds() + 1000;
  function settled(): boolean {
    while (current === recordOwner.value && writeStatus.value === "pending") {
      if (!settleWrites(true) && monotonicMilliseconds() >= deadline) return false;
    }
    return current === recordOwner.value && writable();
  }
  if (!settled() || !waiting.length) return;
  const taps = waiting;
  waiting = [];
  if (!saveDayTaps(taps, current) && current === recordOwner.value) {
    waiting = taps.concat(waiting);
    return;
  }
  settled();
}

onWindowState((next) => {
  if (next === "background") background();
});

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
  background,
  decrement: () => {
    remember(state.openId.value, state.activeDate.value);
    if (dayCounter()) apply(target, true);
    else stepCount(habitId, localDate, -1);
  },
  start: (id: string, date: number, event: PointerEvent) => {
    if (event.button !== 0) {
      return;
    }
    const habit = findHabit(id);
    if (!habit || (state.screen.value !== "overview" && state.screen.value !== "day" && !writable())) {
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
    return gesture.move(event);
  },
  release: (event: PointerEvent, offset?: number) => {
    if (!canFinish()) {
      gesture.cancel();
    }
    const before = model.value;
    const previous = writeStatus.value;
    gesture.release(event);
    // Only a single visible day can be updated locally. Navigation, an
    // unscheduled day disappearing, and errors need normal reconciliation.
    if (offset === undefined || screen !== "overview" || !sameView() ||
        previous !== "ok" || before === model.value || ago(offset) !== localDate ||
        readStatus.value !== "ok" || model.value.habits !== before.habits) return;
    const edit = dayEdit(model.value.days);
    const habit = findHabit(habitId);
    if (!edit || edit.before !== before.days || edit.row.habit_id !== habitId ||
        edit.row.local_date !== localDate || !habit || !hasDay(habit, offset)) return;
    const refreshBindings = [`habit-day-${habitId}-${offset}`, "open-shop"];
    if (offset === 0) refreshBindings.push("habit-totals");
    return { refreshBindings };
  },
  cancel: () => {
    gesture.cancel();
    // A pan before the pressed state appears has nothing to repaint.
    return false;
  },
  click: (id: string, date: number, event: ClickEvent) => {
    if (event.detail !== 0) {
      return;
    }
    remember(id, date);
    gesture.click(target, event);
  },
  frame: (time: number): boolean => {
    // A check-in or sync can invalidate this tap without interrupting its pan.
    if (!canFinish()) {
      gesture.cancel();
      return false;
    }
    return gesture.frame(time);
  }
};
