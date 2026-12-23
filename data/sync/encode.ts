import { formatUtc } from "ziran/time/utc";
import type { HabitRecord, EntryRecord } from "../records";
import { encodeQuestions, encodeAnswers } from "./choices";
import { encodeSchedules } from "./schedules";

// Only these known fields overwrite the retained peer document. In particular,
// local descriptions, session counts and wallet local dates are not wire fields.
const fields = [
  [
    "id",
    "name",
    "color_r",
    "color_g",
    "color_b",
    "sync_mode",
    "sync_activity",
    "counter_enabled",
    "counter_target",
    "sort_order",
    "deleted_at",
    "updated_at",
    "weekdays",
    "reminder_hour",
    "deactivated",
    "icon"
  ],
  ["habit_id", "local_date", "completed", "count", "completion_minute", "updated_at"],
  [
    "id",
    "habit_id",
    "local_date",
    "started_at",
    "ended_at",
    "start_minute",
    "answers",
    "deleted_at",
    "updated_at"
  ],
  [
    "id",
    "habit_id",
    "changed_at",
    "kind",
    "question",
    "question_text",
    "before",
    "after",
    "deleted_at",
    "updated_at"
  ],
  ["id", "name", "price", "icon", "deleted_at", "updated_at"],
  ["id", "kind", "reward_id", "name", "coins", "at", "deleted_at", "updated_at"],
  ["key", "value", "updated_at"]
];

export function encodeRow(
  row: Record<string, unknown>,
  index: number
): Record<string, unknown> | undefined {
  if (index < 0 || index >= fields.length) {
    return undefined;
  }
  const result: Record<string, unknown> = {},
    names = fields[index];
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    result[name] =
      name === "updated_at"
        ? formatUtc((row.updated_at as number) * 1000)
        : name === "before"
          ? row.old_value
          : name === "after"
            ? row.new_value
            : row[name];
  }
  if (result.updated_at === "") {
    return undefined;
  }
  if (index === 1 && row.shares !== undefined) {
    result.shares = row.shares;
  }
  if (row.times !== undefined) {
    result.times = row.times;
  }
  if (index === 0) {
    const habit = row as HabitRecord,
      schedule = encodeSchedules(habit.schedules),
      questions = encodeQuestions(habit.questions);
    if (schedule === undefined || questions === undefined) {
      return undefined;
    }
    result.counter_enabled = habit.counter_enabled ? 1 : 0;
    result.deactivated = habit.deactivated ? 1 : 0;
    result.schedule =
      typeof habit.schedule_text === "string" ? habit.schedule_text : schedule;
    result.questions =
      typeof habit.questions_text === "string" ? habit.questions_text : questions;
    result.span = habit.span ? 1 : 0;
    result.span_goal = habit.span_goal.kind;
    result.span_low = habit.span_goal.low;
    result.span_high = habit.span_goal.high;
    result.difficulty = habit.difficulty;
    result.coins_from = habit.coins_from;
    result.custom_coins = habit.custom_coins ? 1 : 0;
    result.coin_halves = habit.coin_halves;
    if (habit.linked_targets !== undefined) {
      result.linked_targets = habit.linked_targets;
    }
    if (habit.linked_apps !== undefined) {
      result.linked_apps = habit.linked_apps;
    }
  } else if (index === 2) {
    const answers = encodeAnswers((row as EntryRecord).answers);
    if (answers === undefined) {
      return undefined;
    }
    result.answers = typeof row.answers_text === "string" ? row.answers_text : answers;
  }
  return result;
}
