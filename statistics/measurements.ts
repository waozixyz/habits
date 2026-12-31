import type { HabitRecord, SettingRecord } from "../data/records";
import type { AnswerStatistics } from "./answers";
import type { CompletionStatistics } from "./completions";
import type { LineSeries } from "ziran/charts/series";
import { rgb } from "ziran/color/rgb";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { dateText, clockText, localMinute } from "ziran/time/time";
import { valueText } from "./values";

export const selectionSetting = "habit_stats_trend_selection";

export interface Measurement extends LineSeries {
  habitId: string;
  shown: boolean;
  days: number;
  mask: number;
}

function setting(rows: SettingRecord[], key: string): string {
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].key === key) {
      return rows[i].value;
    }
  }
  return "";
}

export function beginMeasurement(
  habit: HabitRecord,
  kind: string,
  title: string,
  identity: number,
  settings: SettingRecord[]
): Measurement {
  const id = "habit_stats_series." + habit.id + "." + kind + "." + String(identity);
  return {
    id,
    habitId: habit.id,
    label: habit.name + (title.length ? " · " + title : ""),
    color: rgb(habit.color_r, habit.color_g, habit.color_b),
    points: [],
    minimum: 0,
    maximum: 1,
    bottomLabel: "",
    topLabel: "",
    shown: setting(settings, id) === "1",
    days: 0,
    mask: 0
  };
}

export function addMeasurementPoint(
  row: Measurement,
  slot: number,
  time: number,
  value: number,
  lastDate: number,
  type: number,
  format?: (value: number) => string
) {
  if (slot < 0 || slot >= 30 || row.points.length >= 128) {
    return;
  }
  const label =
    dateText(calendarDate(dayOrdinal(lastDate) - 29 + slot)) +
    " · " +
    clockText(Math.floor(time / 60)) +
    " · " +
    (format ? format(value) : valueText(type, value));
  insertPoint(row, slot, time, value, label);
}

function insertPoint(row: Measurement, slot: number, time: number, value: number, label: string) {
  const x = (slot * 86400 + time) / (30 * 86400 - 1);
  const point = { x, value, label };
  let at = row.points.length;
  row.points.push(point);
  while (at > 0 && row.points[at - 1].x > x) {
    row.points[at] = row.points[at - 1];
    at--;
  }
  row.points[at] = point;
  row.mask |= 1 << slot;
}

export function finishMeasurement(
  row: Measurement,
  type: number,
  format?: (value: number) => string
) {
  let lowest = 0,
    highest = 0;
  for (let i = 0; i < row.points.length; i++) {
    const value = row.points[i].value;
    if (i === 0 || value < lowest) {
      lowest = value;
    }
    if (i === 0 || value > highest) {
      highest = value;
    }
  }
  row.minimum = type === 3 || lowest < 0 ? lowest : 0;
  row.maximum = highest === row.minimum ? highest + 1 : highest;
  row.bottomLabel = format ? format(row.minimum) : valueText(type, row.minimum);
  row.topLabel = format ? format(row.maximum) : valueText(type, row.maximum);
  let bits = row.mask;
  while (bits !== 0) {
    bits &= bits - 1;
    row.days++;
  }
}

export function appendMeasurements(
  rows: Measurement[],
  habit: HabitRecord,
  completion: CompletionStatistics,
  answers: AnswerStatistics[],
  lastDate: number,
  settings: SettingRecord[],
  countTitle: string,
  spanTitle: string,
  countLabels: string[],
  practices: Measurement[] = []
) {
  const first = rows.length;
  if (habit.counter_enabled) {
    counts(rows, habit, completion, countLabels, settings, countTitle);
  }
  for (let i = 0; i < answers.length; i++) {
    const chart = answers[i];
    if (!chart.shown || (chart.type !== 2 && chart.type !== 3 && chart.type !== 5)) {
      continue;
    }
    const row = beginMeasurement(
      habit,
      i === 0 ? "span" : "answer",
      i === 0 ? spanTitle : chart.title,
      chart.id,
      settings
    );
    for (let p = 0; p < chart.points.length; p++) {
      const point = chart.points[p];
      addMeasurementPoint(
        row,
        point.slot,
        (localMinute(point.at) - 1) * 60,
        point.value,
        lastDate,
        chart.type
      );
    }
    finishMeasurement(row, chart.type);
    rows.push(row);
  }
  for (let i = 0; i < practices.length; i++) {
    rows.push(practices[i]);
  }
  if (rows.length === first) {
    counts(rows, habit, completion, countLabels, settings, countTitle);
  }
}

function counts(
  rows: Measurement[],
  habit: HabitRecord,
  completion: CompletionStatistics,
  countLabels: string[],
  settings: SettingRecord[],
  title: string
) {
  const row = beginMeasurement(habit, "count", title, 0, settings);
  for (let slot = 0; slot < 30; slot++) {
    const value = completion.counts[slot];
    insertPoint(row, slot, 0, value, countLabels[slot] + valueText(2, value));
    if (
      completion.counts[slot] === 0 &&
      !(
        habit.counter_enabled &&
        habit.counter_target === 0 &&
        completion.daily[slot] !== 0
      )
    ) {
      row.mask &= ~(1 << slot);
    }
  }
  finishMeasurement(row, 2);
  rows.push(row);
}

export function selectMeasurements(rows: Measurement[], settings: SettingRecord[]) {
  if (setting(settings, selectionSetting) === "1") {
    return;
  }
  for (let pick = 0; pick < 5; pick++) {
    let best = -1,
      days = 0;
    for (let i = 0; i < rows.length; i++) {
      if (!rows[i].shown && rows[i].days > days) {
        best = i;
        days = rows[i].days;
      }
    }
    if (best < 0) {
      break;
    }
    rows[best].shown = true;
  }
}

export function measurementSettings(
  rows: Measurement[],
  key: string,
  settings: SettingRecord[],
  at: number
): SettingRecord[] {
  const changes: SettingRecord[] = [];
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].id === key) {
      if (setting(settings, selectionSetting) === "1") {
        return [{ key, value: rows[i].shown ? "0" : "1", updated_at: at }];
      }
      changes.push({ key: selectionSetting, value: "1", updated_at: at });
      for (let j = 0; j < rows.length; j++) {
        if (j === i ? !rows[j].shown : rows[j].shown) {
          changes.push({ key: rows[j].id, value: "1", updated_at: at });
        }
      }
      return changes;
    }
  }
  return changes;
}
