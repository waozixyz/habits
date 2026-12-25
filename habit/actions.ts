import type { PointerEvent } from "ziran";
import { state } from "../state";
import { commit, patch, model, newId, recordOwner, writeStatus } from "../data/client";
import { copyObject } from "ziran/json/json";
import { now, today, localMinute } from "ziran/time/time";
import { day, countFloor, complete, findHabit, habits } from "./selectors";
import type { DayRecord, HabitRecord } from "../data/records";
import { dayView } from "./day-view";
import { changesBetween } from "./changes";
import { earned } from "../shop/wallet";
import { dayComplete, completionMinute } from "./completion";
import { entries, openEntry, startSpan } from "../day/entries";
import { reorderedHabits, type ReorderAction } from "./order";
import { links, linkNotice, openLink } from "../links/client";
import { sessionCount } from "../links/counts";
import { containsTarget, hasUnresolvedTargets } from "../links/targets";
import { viewOf } from "../links/sessions";
import { openDay } from "../day/navigation";
import { enqueueNotification } from "../notifications";

export function commitDay(row: DayRecord): boolean {
  const habit = findHabit(row.habit_id);
  if (!habit) {
    return false;
  }
  stampCompletion(row, habit, complete(row.habit_id, row.local_date));
  const change = patch();
  change.days.push(row);
  return commit(change);
}

function stampCompletion(row: DayRecord, habit: HabitRecord, wasDone: boolean) {
  const done = dayComplete(
    row.count,
    row.session_count,
    row.completed ? 1 : 0,
    habit.counter_enabled ? habit.counter_target : -1
  );
  row.completion_minute = completionMinute(
    done,
    wasDone,
    row.local_date,
    today(),
    localMinute(now()),
    row.completion_minute,
    false
  );
}

// Apply taps in order to one working row, including target crossings and floors.
function editDay(
  row: DayRecord,
  habit: HabitRecord,
  step: number | undefined,
  linked: number
) {
  const before = dayView(habit, row, linked);
  if (step !== undefined) {
    const next = before.count + step;
    if (next < before.floor || next > 2147483646) return false;
    row.count = next;
    row.completed = next > 0 || habit.counter_target === 0;
  } else {
    row.completed = !before.complete;
    row.count = row.completed ? 1 : 0;
  }
  row.updated_at = now();
  stampCompletion(row, habit, before.complete);
  return true;
}

export function stepCount(id: string, date: number, step: number): boolean {
  const habit = findHabit(id);
  if (!habit) return false;
  const row = copyObject(day(id, date)) as DayRecord;
  const linked = sessionCount(links.value, habit, date);
  if (row.completed && dayView(habit, row, linked).count + step === row.count) return true;
  if (!editDay(row, habit, step, linked)) return false;
  const change = patch();
  change.days.push(row);
  return commit(change, recordOwner.value, undefined, state.screen.value === "overview");
}

export interface DayTap {
  id: string;
  date: number;
  decrement: boolean;
  day?: boolean;
}

// Only simple cells can be combined without losing a navigation or link action.
export function plainDayTap(tap: DayTap): boolean {
  const habit = findHabit(tap.id);
  return !!habit && !habit.sync_activity && !habit.linked_targets?.length &&
    (habit.counter_enabled || (!habit.span && !habit.questions.length &&
      sessionCount(links.value, habit, tap.date) === 0));
}

// Saving a batch must not open an editor, follow a link or change selection.
export function saveDayTaps(taps: DayTap[], owner: number, previewDay = false): boolean {
  const change = patch();
  for (const tap of taps) {
    const { id, date } = tap,
      habit = findHabit(id);
    if (
      !habit || (tap.day && !habit.counter_enabled) ||
      hasUnresolvedTargets(habit, links.value.targets, () => countFloor(id, date)) ||
      links.value.targets.some(
        (target) => viewOf(target) === "open" && containsTarget(habit, target)
      )
    ) continue;
    const linked = sessionCount(links.value, habit, date);
    if (!habit.counter_enabled && (linked > 0 || habit.span || habit.questions.length > 0)) continue;
    const prior = change.days.find(
      (row) => row.habit_id === id && row.local_date === date
    );
    const row = prior ?? (copyObject(day(id, date)) as DayRecord);
    const step = habit.counter_enabled ? (tap.decrement ? -1 : 1) : undefined;
    if (editDay(row, habit, step, linked) && !prior) change.days.push(row);
  }
  return change.days.length === 0 || commit(change, owner, undefined, previewDay) || writeStatus.value === "pending";
}

export function secondaryPress(event: PointerEvent): boolean {
  return event.button === 2 && event.pointerType !== "touch";
}

export function toggleDay(id: string, date: number, decrement = false) {
  const habit = findHabit(id);
  if (!habit) {
    return;
  }
  if (state.screen.value !== "day") {
    state.dayReturn.value = state.screen.value;
  }
  state.openId.value = id;
  state.activeDate.value = date;
  if (hasUnresolvedTargets(habit, links.value.targets, () => countFloor(id, date))) {
    linkNotice.value = true;
    return;
  }
  for (let i = 0; i < links.value.targets.length; i++) {
    const target = links.value.targets[i];
    if (viewOf(target) === "open" && containsTarget(habit, target)) {
      openLink({
        source: target.source,
        app: target.app,
        id: target.id,
        local_date: date
      });
      return;
    }
  }
  if (habit.counter_enabled) {
    stepCount(id, date, decrement ? -1 : 1);
    return;
  }
  if (sessionCount(links.value, habit, date) > 0) {
    openDay();
    return;
  }
  if (habit.span) {
    for (let i = 0; i < model.value.entries.length; i++) {
      const running = model.value.entries[i];
      if (
        running.habit_id === id &&
        running.deleted_at === 0 &&
        running.ended_at === 0 &&
        (running.local_date === date || date === today())
      ) {
        state.activeDate.value = running.local_date;
        openEntry(running.id);
        return;
      }
    }
    if (entries().length) {
      state.screen.value = "day";
      return;
    }
    if (date === today()) {
      startSpan();
    } else {
      openEntry("");
    }
    return;
  }
  if (habit.questions.length > 0) {
    if (complete(id, date)) {
      state.screen.value = "day";
    } else {
      openEntry("");
    }
    return;
  }
  const row = copyObject(day(id, date)) as DayRecord;
  editDay(row, habit, undefined, 0);
  const change = patch();
  change.days.push(row);
  commit(change, recordOwner.value, undefined, state.screen.value === "overview");
}

export function saveHabit(value: HabitRecord): boolean {
  const row = copyObject(value) as HabitRecord;
  row.updated_at = now();
  const change = patch();
  change.habits.push(row);
  return commit(change);
}

export function changeField(field: string, value: string | number | boolean) {
  const habit = findHabit(state.openId.value);
  if (!habit) {
    return;
  }
  const row = copyObject(habit) as HabitRecord;
  row[field] = value;
  row.updated_at = now();
  const rows = patch();
  rows.habits.push(row);
  rows.changes = changesBetween(habit, row, now(), () => newId("change"));
  commit(rows);
}

export function reorderHabit(
  id: string,
  position: number,
  action: ReorderAction,
  onDurable?: () => void
): boolean {
  const all = habits(),
    ordered = reorderedHabits(all, id, position, action);
  if (ordered === all) {
    return false;
  }
  const rows = patch(),
    at = now();
  for (let i = 0; i < ordered.length; i++) {
    const row = copyObject(ordered[i]) as HabitRecord;
    row.sort_order = i;
    row.updated_at = at;
    if (row.id === id) {
      const paused = row.deactivated;
      row.deactivated = action === "deactivate";
      if (paused !== row.deactivated) {
        rows.changes.push({
          id: newId("change"),
          habit_id: id,
          changed_at: at,
          kind: row.deactivated ? 10 : 11,
          question: 0,
          question_text: "",
          old_value: "",
          new_value: "",
          updated_at: at,
          deleted_at: 0
        });
      }
    }
    rows.habits.push(row);
  }
  return commit(rows, recordOwner.value, onDurable);
}

export function archiveHabit(id: string): boolean {
  return reorderHabit(id, 0, "deactivate", () => enqueueNotification("habit_archived"));
}

export function deleteHabit(): boolean {
  const habit = findHabit(state.openId.value);
  if (!habit || writeStatus.value === "pending") {
    return false;
  }
  const rows = patch(),
    at = now(),
    row = copyObject(habit) as HabitRecord;
  let keep = 0;
  for (let i = 0; i < model.value.days.length; i++) {
    if (model.value.days[i].habit_id === habit.id) {
      keep += earned(habit, model.value.days[i], model.value.changes);
    }
  }
  row.deleted_at = at;
  row.updated_at = at;
  rows.habits.push(row);
  const whole = keep < 0 ? -Math.floor(-keep / 2) : Math.floor(keep / 2);
  if (whole) {
    rows.wallet.push({
      id: newId("kept"),
      kind: 2,
      reward_id: "",
      name: row.name,
      coins: whole,
      at,
      local_date: today(),
      updated_at: at,
      deleted_at: 0
    });
  }
  rows.changes.push({
    id: newId("change"),
    habit_id: row.id,
    changed_at: at,
    kind: 17,
    question: 0,
    question_text: "",
    old_value: row.name,
    new_value: "",
    updated_at: at,
    deleted_at: 0
  });
  return commit(rows, recordOwner.value, () => {
    if (state.openId.value === row.id && state.screen.value === "editor") {
      state.openId.value = "";
      state.dialog.value = "";
      state.screen.value = "overview";
    }
  });
}
