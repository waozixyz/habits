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
let dayBuckets: Record<string, DayRecord[]> = {};
let viewRecords: Records | undefined;
let viewLinks: Links | undefined;
let dayViews: Record<string, Record<string, DayView>> = {};
const noDays: DayRecord[] = [];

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

function daysOf(id: string): DayRecord[] {
  const days = model.value.days;
  if (indexedDays !== days) {
    const edit = dayEdit(days);
    if (edit !== undefined && edit.before === indexedDays) {
      const key = edit.row.habit_id;
      const bucket = dayBuckets[key];
      if (bucket === undefined) {
        dayBuckets[key] = [edit.row];
      } else if (edit.previous === undefined) {
        bucket.push(edit.row);
      } else {
        for (let i = 0; i < bucket.length; i++) {
          if (bucket[i] === edit.previous) {
            bucket[i] = edit.row;
            break;
          }
        }
      }
    } else {
      dayBuckets = {};
      for (let i = 0; i < days.length; i++) {
        const row = days[i];
        const held = dayBuckets[row.habit_id];
        if (held === undefined) {
          dayBuckets[row.habit_id] = [row];
        } else {
          held.push(row);
        }
      }
    }
    indexedDays = days;
  }
  const rows = dayBuckets[id];
  return rows === undefined ? noDays : rows;
}

function viewsOf(id: string): Record<string, DayView> {
  if (viewRecords !== model.value || viewLinks !== links.value) {
    viewRecords = model.value;
    viewLinks = links.value;
    dayViews = {};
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
  const rows = daysOf(id);
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].local_date === date) {
      return rows[i];
    }
  }
  return undefined;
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
      day(id, date),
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
