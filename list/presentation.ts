import { rgb } from "ziran/color/rgb";
import type { HabitRecord, Links, Records } from "../data/records";
import { model } from "../data/client";
import { dayRuns } from "../data/day-runs";
import { dayEdit } from "../data/merge";
import { habits, ago, complete } from "../habit/selectors";
import { planned } from "../habit/schedules";
import { links } from "../links/client";
import { filled } from "ziran/text/format";
import { dayOrdinal, weekday } from "ziran/time/calendar";
import { state } from "../state";
import { t } from "../locale";

export function habitColor(habit: {
  color_r: number;
  color_g: number;
  color_b: number;
}): string {
  return rgb(habit.color_r, habit.color_g, habit.color_b);
}

export function ink(habit: HabitRecord): string {
  return habit.color_r * 299 + habit.color_g * 587 + habit.color_b * 114 > 150000
    ? "#121212"
    : "#ffffff";
}

let progressRecords: Records | undefined;
let progressLinks: Links | undefined;
let progressDate = 0;
let progressValue = { done: 0, due: 0 };
let dueToday: Record<string, boolean> = {};

function progress(): { done: number; due: number } {
  const date = ago(0),
    next = model.value;
  if (
    progressRecords === undefined ||
    progressRecords.habits !== next.habits ||
    progressLinks !== links.value ||
    progressDate !== date
  ) {
    progressLinks = links.value;
    progressDate = date;
    progressValue = countProgress(date);
  } else if (progressRecords.days !== next.days) {
    const edit = dayEdit(next.days);
    if (edit === undefined || edit.before !== progressRecords.days) {
      progressValue = countProgress(date);
    } else if (edit.row.local_date === date) {
      // With the same schedule and links, only this due habit can change.
      const id = edit.row.habit_id,
        key = "$" + id,
        before = dueToday[key];
      if (before !== undefined) {
        const after = complete(id, date);
        if (after !== before) {
          progressValue.done += after ? 1 : -1;
          dueToday[key] = after;
        }
      }
    }
  }
  progressRecords = next;
  return progressValue;
}

function countProgress(date: number): { done: number; due: number } {
  const rows = habits();
  // The newest endpoints cover this exact immutable snapshot. A new day
  // cannot be complete without a record or a linked session. Still record
  // each due ID so the first edit can update the total incrementally.
  const days = model.value.days;
  const emptyDate = links.value.days.length === 0 &&
    (days.length === 0 || (dayRuns(days)?.newestDate ?? date) < date);
  dueToday = {};
  let done = 0,
    due = 0;
  for (let i = 0; i < rows.length; i++) {
    if (planned(rows[i], date)) {
      due++;
      const checked = !emptyDate && complete(rows[i].id, date);
      dueToday["$" + rows[i].id] = checked;
      if (checked) {
        done++;
      }
    }
  }
  return { done, due };
}

export function progressLabel(): string {
  const current = progress();
  const locale = state.locale.value;
  return locale === 0
    ? filled(t(locale, "done_count_label"), current.done, current.due)
    : `${current.done} / ${current.due} ${t(locale, "done_button")}`;
}

export function progressPercent(): number {
  const current = progress();
  return current.due === 0 ? 100 : Math.floor((current.done * 100) / current.due);
}

const weekdayKeys = [
  "day_mon",
  "day_tue",
  "day_wed",
  "day_thu",
  "day_fri",
  "day_sat",
  "day_sun"
];
let labelLocale = -1;
let labelDate = 0;
let dayLabels: string[] = [];

export function dayLabel(offset: number): string {
  const date = ago(0);
  if (labelLocale !== state.locale.value || labelDate !== date) {
    labelLocale = state.locale.value;
    labelDate = date;
    dayLabels = [];
    for (let i = 0; i < 7; i++) {
      dayLabels.push(
        t(
          state.locale.value,
          weekdayKeys[weekday(dayOrdinal(ago(i)))]
        )
      );
    }
  }
  return dayLabels[offset];
}

let countedHabits: HabitRecord[] | undefined;
let inactive = 0;

export function inactiveCount(): number {
  if (countedHabits !== model.value.habits) {
    countedHabits = model.value.habits;
    inactive = 0;
    for (let i = 0; i < countedHabits.length; i++) {
      const habit = countedHabits[i];
      if (habit.deleted_at === 0 && habit.deactivated) {
        inactive++;
      }
    }
  }
  return inactive;
}
