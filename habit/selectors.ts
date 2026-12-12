import { model } from "../data/client";
import { dayEdit } from "../data/merge";
import { emptyDay } from "../data/defaults";
import { state } from "../state";
import type { HabitRecord, DayRecord, Links, Records } from "../data/records";
import { dayView } from "./day-view";
import { links } from "../links/client";
import { sessionCount } from "../links/counts";
import { dateAgo } from "./date";
import { now, today } from "ziran/time/time";

type DayView = { count: number; floor: number; complete: boolean };

let indexedHabits: HabitRecord[] | undefined;
let sortedHabits: HabitRecord[] = [];
let habitsById: Record<string, HabitRecord> = {};
let indexedDays: DayRecord[] | undefined;
let dayBuckets: Record<string, Record<string, DayRecord>> = {};
let viewRecords: Records | undefined;
let viewLinks: Links | undefined;
let dayViews: Record<string, Record<string, DayView>> = {};

function indexHabits() {
  if (indexedHabits !== model.value.habits) {
    indexedHabits = model.value.habits;
    sortedHabits = [];
    habitsById = {};
    for (let i = 0; i < model.value.habits.length; i++) {
      const row = model.value.habits[i];
      if (row.deleted_at !== 0) {
        continue;
      }
      if (habitsById[row.id] === undefined) {
        habitsById[row.id] = row;
      }
      let at = sortedHabits.length;
      sortedHabits.push(row);
      while (at > 0 && sortedHabits[at - 1].sort_order > row.sort_order) {
        sortedHabits[at] = sortedHabits[at - 1];
        at--;
      }
      sortedHabits[at] = row;
    }
  }
}

function indexDay(row: DayRecord, replace: boolean) {
  let bucket = dayBuckets[row.habit_id];
  if (bucket === undefined) {
    bucket = {};
    dayBuckets[row.habit_id] = bucket;
  }
  const key = String(row.local_date);
  if (replace || bucket[key] === undefined) {
    bucket[key] = row;
  }
}

function indexDays() {
  const days = model.value.days;
  if (indexedDays === days) {
    return;
  }
  const edit = dayEdit(days);
  if (edit !== undefined && edit.before === indexedDays) {
    indexDay(edit.row, true);
  } else {
    dayBuckets = {};
    for (let i = 0; i < days.length; i++) {
      indexDay(days[i], false);
    }
  }
  indexedDays = days;
}

function viewsOf(id: string): Record<string, DayView> {
  if (viewRecords !== model.value || viewLinks !== links.value) {
    const next = model.value;
    const edit = dayEdit(next.days);
    if (
      viewRecords === undefined ||
      viewRecords.habits !== next.habits ||
      viewLinks !== links.value
    ) {
      dayViews = {};
    } else if (viewRecords.days !== next.days) {
      if (edit !== undefined && edit.before === viewRecords.days) {
        dayViews[edit.row.habit_id] = {};
      } else {
        dayViews = {};
      }
    }
    viewRecords = next;
    viewLinks = links.value;
  }
  let views = dayViews[id];
  if (views === undefined) {
    views = {};
    dayViews[id] = views;
  }
  return views;
}

export function habits(): HabitRecord[] {
  indexHabits();
  const rows: HabitRecord[] = [];
  for (let i = 0; i < sortedHabits.length; i++) {
    rows.push(sortedHabits[i]);
  }
  return rows;
}

export function findHabit(id: string): HabitRecord | undefined {
  indexHabits();
  return habitsById[id];
}

export function selected(): HabitRecord {
  return findHabit(state.openId.value)!;
}

export function findDay(id: string, date: number): DayRecord | undefined {
  indexDays();
  const bucket = dayBuckets[id];
  return bucket === undefined ? undefined : bucket[String(date)];
}

export function day(id: string, date: number): DayRecord {
  return findDay(id, date) ?? emptyDay(id, date);
}

function viewOf(id: string, date: number): DayView {
  const views = viewsOf(id),
    key = String(date);
  let view = views[key];
  if (view === undefined) {
    const habit = findHabit(id);
    view = dayView(
      habit,
      findDay(id, date),
      habit ? sessionCount(links.value, habit, date) : 0
    );
    views[key] = view;
  }
  return view;
}

export function count(id: string, date: number): number {
  return viewOf(id, date).count;
}

export function countFloor(id: string, date: number): number {
  const habit = findHabit(id);
  return Math.max(
    day(id, date).session_count,
    habit ? sessionCount(links.value, habit, date) : 0
  );
}

export function complete(id: string, date: number): boolean {
  return viewOf(id, date).complete;
}

let agoClock = -1;
let agoToday = 0;
let recentDates: number[] = [];

export function ago(offset: number): number {
  const clock = now();
  if (clock !== agoClock) {
    agoClock = clock;
    const date = today();
    if (date !== agoToday) {
      agoToday = date;
      recentDates = [];
      for (let i = 0; i < 7; i++) {
        recentDates.push(dateAgo(date, i));
      }
    }
  }
  return offset >= 0 && offset < 7 && offset === Math.floor(offset)
    ? recentDates[offset]
    : dateAgo(agoToday, offset);
}

export function total30(id: string): number {
  let total = 0;
  for (let i = 0; i < 30; i++) {
    total += count(id, ago(i));
  }
  return total;
}
