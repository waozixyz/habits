import { rgb } from "ziran/color/rgb";
import type { HabitRecord, DayRecord, Links, Records } from "../data/records";
import { model } from "../data/client";
import { emptyDay } from "../data/defaults";
import { habits, ago } from "../habit/selectors";
import { planned } from "../habit/schedules";
import { dayView } from "../habit/day-view";
import { links } from "../links/client";
import { sessionCount } from "../links/counts";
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

function progress(): { done: number; due: number } {
  const date = ago(0);
  if (
    progressRecords !== model.value ||
    progressLinks !== links.value ||
    progressDate !== date
  ) {
    progressRecords = model.value;
    progressLinks = links.value;
    progressDate = date;
    progressValue = countProgress(date);
  }
  return progressValue;
}

function countProgress(date: number): { done: number; due: number } {
  const owners: Record<string, HabitRecord> = {};
  for (let i = 0; i < model.value.habits.length; i++) {
    const row = model.value.habits[i];
    if (row.deleted_at === 0 && owners[row.id] === undefined) {
      owners[row.id] = row;
    }
  }
  const entries: Record<string, DayRecord> = {};
  for (let i = 0; i < model.value.days.length; i++) {
    const row = model.value.days[i];
    if (row.local_date === date && entries[row.habit_id] === undefined) {
      entries[row.habit_id] = row;
    }
  }
  const rows = habits();
  let done = 0,
    due = 0;
  for (let i = 0; i < rows.length; i++) {
    if (planned(rows[i], date)) {
      due++;
      const habit = owners[rows[i].id];
      const entry = entries[rows[i].id] || emptyDay(rows[i].id, date);
      if (dayView(habit, entry, sessionCount(links.value, habit, date)).complete) {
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
          i === 0 ? "today" : weekdayKeys[weekday(dayOrdinal(ago(i)))]
        )
      );
    }
  }
  return dayLabels[offset];
}

export function inactiveCount(): number {
  const rows = habits();
  let count = 0;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].deactivated) {
      count++;
    }
  }
  return count;
}
