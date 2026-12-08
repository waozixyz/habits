import type { Records, HabitRecord, Goal, ChangeRecord } from "../data/records";
import { dayOrdinal } from "../../../../modules/time/calendar";
import { clockMinute, localMinute } from "../../../../modules/time/time";
import {
  average100,
  appendSample,
  circularCut
} from "../../../../modules/statistics/samples";
import { fixedGoalMet, averageGoalMet } from "./answer_statistics";
import { goalAt, goalHistory } from "./goals";
import { spanRole } from "../habit/questions";

export interface AnswerPoint {
  slot: number;
  value: number;
  at: number;
  good: number;
  goal: Goal;
  benchmark: number;
}

export interface AnswerStatistics {
  id: number;
  title: string;
  type: number;
  shown: boolean;
  goal: Goal;
  versions: ChangeRecord[];
  points: AnswerPoint[];
  earlier: number[];
  recent: { date: number; text: string }[];
  answered: number;
  days: number;
  lastSlot: number;
  yes: number;
  no: number;
  judged: number;
  good: number;
  sum: number;
  lowest: number;
  highest: number;
  average: number;
  benchmark: number;
}

function begin(
  id: number,
  title: string,
  type: number,
  goal: Goal,
  shown: boolean,
  versions: ChangeRecord[]
): AnswerStatistics {
  return {
    id,
    title,
    type,
    goal,
    shown,
    versions,
    points: [],
    earlier: [],
    recent: [],
    answered: 0,
    days: 0,
    lastSlot: -1,
    yes: 0,
    no: 0,
    judged: 0,
    good: 0,
    sum: 0,
    lowest: -1,
    highest: -1,
    average: -1,
    benchmark: -1
  };
}

function recordDay(stats: AnswerStatistics, slot: number) {
  if (slot !== stats.lastSlot) {
    stats.days++;
    stats.lastSlot = slot;
  }
}

export function answerNumber(value: string): number {
  if (!value.length || value.length > 9) {
    return -1;
  }
  let number = 0;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 48 || code > 57) {
      return -1;
    }
    number = number * 10 + code - 48;
  }
  return number;
}

function addValue(stats: AnswerStatistics, slot: number, value: number, at: number) {
  if (value < 0 || slot >= 30) {
    return;
  }
  if (slot < 0) {
    appendSample(stats.earlier, value, 30);
    return;
  }
  if (stats.points.length >= 128) {
    return;
  }
  stats.points.push({
    slot,
    value,
    at,
    good: -1,
    goal: { kind: 0, low: 0, high: 0 },
    benchmark: -1
  });
  stats.answered++;
  recordDay(stats, slot);
}

function addAnswer(
  stats: AnswerStatistics,
  slot: number,
  date: number,
  at: number,
  value: string
) {
  if (!value.length || slot >= 30) {
    return;
  }
  if (stats.type === 2 || stats.type === 3) {
    addValue(
      stats,
      slot,
      stats.type === 3
        ? clockMinute(value.length === 4 ? "0" + value : value)
        : answerNumber(value),
      at
    );
    return;
  }
  if (slot < 0) {
    return;
  }
  if (stats.type === 4) {
    if (value !== "yes" && value !== "no") {
      return;
    }
    if (value === "yes") {
      stats.yes++;
    } else {
      stats.no++;
    }
    const goal = goalAt(stats.goal, stats.versions, at);
    if (goal.kind === 4 || goal.kind === 5) {
      stats.judged++;
      if ((value === "yes") === (goal.kind === 4)) {
        stats.good++;
      }
    }
  } else if (stats.type === 1) {
    const row = { date, text: value };
    let at = Math.min(2, stats.recent.length);
    if (stats.recent.length < 3) {
      stats.recent.push(row);
    }
    while (at > 0) {
      stats.recent[at] = stats.recent[at - 1];
      at--;
    }
    stats.recent[0] = row;
  } else {
    return;
  }
  stats.answered++;
  recordDay(stats, slot);
}

function finish(stats: AnswerStatistics) {
  if (stats.type === 3) {
    const values: number[] = [];
    for (let i = 0; i < stats.points.length; i++) {
      values.push(stats.points[i].value);
    }
    for (let i = 0; i < stats.earlier.length; i++) {
      values.push(stats.earlier[i]);
    }
    const cut = circularCut(values, 1440);
    if (cut >= 0) {
      for (let i = 0; i < stats.points.length; i++) {
        if (stats.points[i].value < cut) {
          stats.points[i].value += 1440;
        }
      }
      for (let i = 0; i < stats.earlier.length; i++) {
        if (stats.earlier[i] < cut) {
          stats.earlier[i] += 1440;
        }
      }
    }
  }
  const latest: number[] = [];
  for (let i = 0; i < stats.earlier.length; i++) {
    latest.push(stats.earlier[i]);
  }
  for (let i = 0; i < stats.points.length; i++) {
    const point = stats.points[i];
    point.goal = goalAt(stats.goal, stats.versions, point.at);
    if (point.goal.kind === 6 || point.goal.kind === 7) {
      point.benchmark = average100(latest);
      point.good = averageGoalMet(point.goal.kind, point.value, point.benchmark);
    } else {
      point.good = fixedGoalMet(
        point.goal.kind,
        stats.type === 3 ? point.value % 1440 : point.value,
        point.goal.low,
        point.goal.high
      );
    }
    if (point.good >= 0) {
      stats.judged++;
      if (point.good === 1) {
        stats.good++;
      }
    }
    appendSample(latest, point.value, 30);
    stats.sum += point.value;
    if (stats.lowest < 0 || point.value < stats.lowest) {
      stats.lowest = point.value;
    }
    if (point.value > stats.highest) {
      stats.highest = point.value;
    }
  }
  stats.benchmark = average100(latest);
  if (stats.points.length) {
    stats.average = Math.floor(
      (stats.sum * 100 + Math.floor(stats.points.length / 2)) / stats.points.length
    );
  }
}

export function answerStatistics(
  records: Records,
  habit: HabitRecord,
  lastDate: number
): { charts: AnswerStatistics[]; startAverage: number; endAverage: number } {
  const charts = [
    begin(
      0,
      "",
      5,
      habit.span_goal,
      habit.span,
      goalHistory(records.changes, habit.id, 0)
    )
  ];
  for (let i = 0; i < habit.questions.length; i++) {
    const question = habit.questions[i];
    charts.push(
      begin(
        question.id,
        question.text,
        question.answer_type,
        question.goal,
        spanRole(habit.questions, habit.span, i) === 0,
        goalHistory(records.changes, habit.id, question.id)
      )
    );
  }
  const last = dayOrdinal(lastDate);
  let starts = 0,
    ends = 0,
    spans = 0;
  for (let i = 0; i < records.entries.length; i++) {
    const entry = records.entries[i];
    if (entry.habit_id !== habit.id || entry.deleted_at !== 0) {
      continue;
    }
    const slot = dayOrdinal(entry.local_date) - last + 29;
    if (slot >= 30) {
      continue;
    }
    if (habit.span && entry.ended_at >= entry.started_at && entry.ended_at > 0) {
      addValue(
        charts[0],
        slot,
        Math.floor((entry.ended_at - entry.started_at) / 60),
        entry.started_at
      );
      if (slot >= 0) {
        spans++;
        starts += localMinute(entry.started_at) - 1;
        ends += localMinute(entry.ended_at) - 1;
      }
    }
    for (let q = 0; q < habit.questions.length; q++) {
      const question = habit.questions[q];
      for (let a = 0; a < entry.answers.length; a++) {
        if (
          entry.answers[a].id === question.id &&
          entry.answers[a].answer_type === question.answer_type
        ) {
          addAnswer(
            charts[q + 1],
            slot,
            entry.local_date,
            entry.started_at,
            entry.answers[a].value
          );
          break;
        }
      }
    }
  }
  for (let i = 0; i < charts.length; i++) {
    finish(charts[i]);
  }
  return {
    charts,
    startAverage: spans ? Math.floor((starts * 100) / spans) : -1,
    endAverage: spans ? Math.floor((ends * 100) / spans) : -1
  };
}
