import type { HabitRecord, LinkDay, Links, SettingRecord } from "../data/records";
import { practiceSource, withoutRounds, sunSalutation, wimHof } from "../links/rules";
import { sessionMask, linkLabel } from "../links/sessions";
import { dayOrdinal } from "ziran/time/calendar";
import { localMinute } from "ziran/time/time";
import {
  beginMeasurement,
  addMeasurementPoint,
  finishMeasurement,
  type Measurement
} from "./measurements";
import { filled } from "ziran/text/format";
import { valueText } from "./values";

export interface Hold {
  session: LinkDay;
  ago: number;
  time: number;
  round: number;
  seconds: number;
}

export interface PracticeStatistics {
  linked: boolean;
  best: number;
  total: number;
  moods: number[];
  moodTotal: number;
  moodAverage: number;
  holds: Hold[];
  hasHolds: boolean;
}

function secondOfDay(seconds: number): number {
  return (localMinute(seconds) - 1) * 60 + (((seconds % 60) + 60) % 60);
}

export function practiceStatistics(
  links: Links,
  habit: HabitRecord | undefined,
  date: number
): PracticeStatistics {
  const result: PracticeStatistics = {
    linked: false,
    best: 0,
    total: 0,
    moods: [0, 0, 0, 0, 0],
    moodTotal: 0,
    moodAverage: 0,
    holds: [],
    hasHolds: false
  };
  if (!habit) {
    return result;
  }
  const last = dayOrdinal(date);
  let moodSum = 0;
  for (let i = 0; i < links.days.length; i++) {
    const value = links.days[i],
      mask = sessionMask(links, value);
    if (value.source !== practiceSource || (mask & habit.sync_activity) === 0) {
      continue;
    }
    result.linked = true;
    if (value.mood >= 1 && value.mood <= 5) {
      result.moods[value.mood - 1]++;
      moodSum += value.mood;
      result.moodTotal++;
    }
    if (value.details.duration_seconds > 0) {
      result.total += value.details.duration_seconds;
    }
    if (!value.rounds.length) {
      result.best = Math.max(result.best, value.details.duration_seconds);
    }
    const ago = last - dayOrdinal(value.local_date);
    for (let round = 0; round < value.rounds.length; round++) {
      const seconds = value.rounds[round];
      result.best = Math.max(result.best, seconds);
      if (value.details.duration_seconds <= 0) {
        result.total += seconds;
      }
      if (mask & wimHof) {
        result.hasHolds = true;
        if (ago >= 0 && ago <= 30 && result.holds.length < 512) {
          result.holds.push({
            session: value,
            ago,
            time: secondOfDay(value.started_at),
            round,
            seconds
          });
        }
      }
    }
  }
  if (result.moodTotal) {
    result.moodAverage = Math.floor((moodSum * 100) / result.moodTotal);
  }
  return result;
}

export function practiceMeasurements(
  habit: HabitRecord,
  links: Links,
  date: number,
  settings: SettingRecord[],
  locale: (key: string) => string
): Measurement[] {
  const rows: Measurement[] = [],
    last = dayOrdinal(date);
  for (let i = 0; i < links.targets.length; i++) {
    const target = links.targets[i];
    if (target.source !== practiceSource || (target.mask & habit.sync_activity) === 0) {
      continue;
    }
    const repetitions = (target.mask & sunSalutation) !== 0,
      type = repetitions ? 2 : 6;
    const row = beginMeasurement(
      habit,
      "practice",
      linkLabel(target, locale),
      target.activity,
      settings
    );
    let found = false;
    const format = (value: number): string =>
      type === 6
        ? filled(locale("results_metric_seconds"), value)
        : valueText(type, value);
    for (let j = 0; j < links.days.length; j++) {
      const value = links.days[j],
        slot = 29 - last + dayOrdinal(value.local_date);
      if (
        value.source !== target.source ||
        value.activity !== target.activity ||
        slot < 0 ||
        slot >= 30
      ) {
        continue;
      }
      found = true;
      const time = secondOfDay(value.started_at);
      if (repetitions) {
        addMeasurementPoint(
          row,
          slot,
          time,
          value.details.repetitions,
          date,
          type,
          format
        );
      } else if ((target.mask & withoutRounds) !== 0) {
        addMeasurementPoint(
          row,
          slot,
          time,
          value.details.duration_seconds,
          date,
          type,
          format
        );
      } else {
        for (let round = 0; round < value.rounds.length; round++) {
          addMeasurementPoint(row, slot, time, value.rounds[round], date, type, format);
        }
      }
    }
    if (found) {
      finishMeasurement(row, type, format);
      rows.push(row);
    }
  }
  return rows;
}
