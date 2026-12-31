import { historyRuns } from "../data/merge";
import { habitDays } from "../data/day-runs";
import type { Records, HabitRecord, ChangeRecord, Links, DayRecord } from "../data/records";
import { model } from "../data/client";
import { state } from "../state";
import { rememberPosition } from "../history/state";
import { overview } from "../navigation/overview";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { clockText, dateText, today } from "ziran/time/time";
import { t } from "../locale";
import {
  appendMeasurements,
  selectMeasurements,
  type Measurement
} from "./measurements";
import { viewport } from "ziran";
import { completionStatistics, type CompletionStatistics } from "./completions";
import { answerStatistics, type AnswerStatistics } from "./answers";
import { links } from "../links/client";
import { setHoldDays } from "./practice-state";
import {
  practiceStatistics,
  practiceMeasurements,
  type PracticeStatistics
} from "./practices";

export interface Statistics {
  habit: HabitRecord | undefined;
  habitCount: number;
  completion: CompletionStatistics;
  trends: Measurement[];
  charts: AnswerStatistics[];
  startAverage: number;
  endAverage: number;
  changes: ChangeRecord[];
  practice: PracticeStatistics;
}

let previous: Records | undefined,
  previousLinks: Links | undefined,
  previousId = "",
  previousDate = 0,
  previousLocale = -1,
  cached: Statistics;

export function statistics(): Statistics {
  const records = model.value,
    id = state.openId.value,
    date = today(),
    locale = state.locale.value;
  if (
    previous === records &&
    previousLinks === links.value &&
    previousId === id &&
    previousDate === date &&
    previousLocale === locale
  ) {
    return cached;
  }
  let habit: HabitRecord | undefined;
  for (let i = 0; i < records.habits.length; i++) {
    if (records.habits[i].id === id && records.habits[i].deleted_at === 0) {
      habit = records.habits[i];
    }
  }
  let completion: CompletionStatistics = {
    current: 0,
    best: 0,
    done: 0,
    due: 0,
    daily: [],
    counts: [],
    weekdays: [0, 0, 0, 0, 0, 0, 0],
    hours: [],
    hourTotal: 0,
    hourHighest: 0
  };
  const trends: Measurement[] = [],
    charts: AnswerStatistics[] = [],
    changes: ChangeRecord[] = [];
  let habitCount = 0,
    startAverage = -1,
    endAverage = -1;
  const index = historyRuns(records.days);
  if (habit) {
    const source = index ? { ...records, days: habitDays(index, habit.id) } : records;
    completion = completionStatistics(source, habit, date, links.value);
    const answers = answerStatistics(records, habit, date);
    startAverage = answers.startAverage;
    endAverage = answers.endAverage;
    for (let i = 0; i < answers.charts.length; i++) {
      charts.push(answers.charts[i]);
    }
    for (let i = 0; i < records.changes.length; i++) {
      const row = records.changes[i];
      if (row.habit_id !== id || row.deleted_at !== 0) {
        continue;
      }
      let at = Math.min(changes.length, 63);
      if (changes.length === 64 && changes[63].changed_at >= row.changed_at) {
        continue;
      }
      if (changes.length < 64) {
        changes.push(row);
      }
      while (at > 0 && changes[at - 1].changed_at < row.changed_at) {
        changes[at] = changes[at - 1];
        at--;
      }
      changes[at] = row;
    }
  } else {
    for (let i = 0; i < 30; i++) {
      completion.daily.push(0);
      completion.counts.push(0);
    }
    for (let i = 0; i < 24; i++) {
      completion.hours.push(0);
    }
    const habits: HabitRecord[] = [];
    for (let i = 0; i < records.habits.length; i++) {
      const row = records.habits[i];
      if (row.deleted_at !== 0 || row.deactivated) {
        continue;
      }
      let at = habits.length;
      habits.push(row);
      while (at > 0 && habits[at - 1].sort_order > row.sort_order) {
        habits[at] = habits[at - 1];
        at--;
      }
      habits[at] = row;
    }
    // Preserve day order within each habit, including duplicate dates. Scanning
    // the entire history twice per habit stalls the overview on large accounts.
    const start = dayOrdinal(date) - 29;
    const first = calendarDate(start);
    // Count points are always at midnight. Format each date once per overview.
    const countLabels: string[] = [];
    const midnight = " · " + clockText(0) + " · ";
    for (let slot = 0; slot < 30; slot++) {
      countLabels.push(dateText(calendarDate(start + slot)) + midnight);
    }
    const countTitle = t(locale, "review_count"), spanTitle = t(locale, "stats_spans_title");
    const daysByHabit = new Map<string, DayRecord[]>();
    if (!index) for (const day of records.days) {
      if (day.local_date < first || day.local_date > date) continue;
      const group = daysByHabit.get(day.habit_id);
      if (group) group.push(day);
      else daysByHabit.set(day.habit_id, [day]);
    }
    for (let i = 0; i < habits.length; i++) {
      const row = habits[i];
      habitCount++;
      const value = completionStatistics(
        { ...records, days: index ? habitDays(index, row.id, first, date) : daysByHabit.get(row.id) ?? [] },
        row,
        date,
        links.value,
        true
      );
      appendMeasurements(
        trends,
        row,
        value,
        row.span || row.questions.length ? answerStatistics(records, row, date).charts : [],
        date,
        records.settings,
        countTitle,
        spanTitle,
        countLabels,
        practiceMeasurements(row, links.value, date, records.settings, (key) =>
          t(locale, key)
        )
      );
      completion.done += value.done;
      completion.due += value.due;
      completion.hourTotal += value.hourTotal;
      for (let j = 0; j < 30; j++) {
        completion.daily[j] += value.daily[j];
      }
      for (let j = 0; j < 24; j++) {
        completion.hours[j] += value.hours[j];
        if (completion.hours[j] > completion.hourHighest) {
          completion.hourHighest = completion.hours[j];
        }
      }
    }
  }
  selectMeasurements(trends, records.settings);
  previousLocale = locale;
  previous = records;
  previousLinks = links.value;
  previousId = id;
  previousDate = date;
  cached = {
    habit,
    habitCount,
    completion,
    trends,
    charts,
    startAverage,
    endAverage,
    changes,
    practice: practiceStatistics(links.value, habit, date)
  };
  return cached;
}

let statisticsReturn = "overview";

export function openStatistics(id: string) {
  statisticsReturn = state.screen.value === "habit" ? "habit" : "overview";
  if (statisticsReturn === "habit") {
    rememberPosition();
  }
  setHoldDays(7);
  state.openId.value = id;
  state.dialog.value = "";
  state.screen.value = "statistics";
}

export function closeStatistics() {
  if (statisticsReturn === "habit") {
    state.screen.value = "habit";
  } else {
    overview();
  }
}

export function statisticsWidth(): number {
  return Math.max(160, Math.min(1000, viewport().width - 32));
}
