import { copyObject } from "ziran/json/json";
import { localDate } from "ziran/time/time";
import { decodeQuestions, decodeAnswers } from "./choices";
import { decodeSchedules } from "./schedules";
import { sharesText } from "./shares";
import { number, text, timestamp } from "./values";
import { validTargetKeys, validLinkedApps } from "../../links/targets";

function minute(value: unknown): number {
  return typeof value === "number" &&
    Math.floor(value) === value &&
    value >= 1 &&
    value <= 1440
    ? value
    : 0;
}

function dailyDate(id: string): number {
  if (id.length !== 14 || id.slice(0, 6) !== "daily:") {
    return NaN;
  }
  let date = 0;
  for (let i = 6; i < 14; i++) {
    const digit = id.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9) {
      return NaN;
    }
    date = date * 10 + digit;
  }
  return date;
}

export function decodeRow(
  wire: Record<string, unknown>,
  index: number,
  before: Record<string, unknown>
): Record<string, unknown> | undefined {
  const row = copyObject(before);
  row.updated_at = timestamp(wire.updated_at);
  if (index !== 1 && index !== 6) {
    row.id = text(wire.id, "");
    row.deleted_at = number(wire.deleted_at, 0);
  }
  // What the record says about its own parts never carries over from an older one.
  row.times = typeof wire.times === "string" ? wire.times : undefined;
  if (index === 0) {
    if (wire.linked_apps !== undefined) {
      const apps = wire.linked_apps;
      if (!validLinkedApps(apps)) {
        return undefined;
      }
      row.linked_apps = apps;
    }
    if (wire.linked_targets !== undefined) {
      const keys = wire.linked_targets;
      if (!validTargetKeys(keys)) {
        return undefined;
      }
      row.linked_targets = keys;
    }
    row.description = text(before.description, "");
    row.name = text(wire.name, "");
    const reset = [
      "color_r",
      "color_g",
      "color_b",
      "sync_mode",
      "sync_activity",
      "sort_order"
    ];
    for (let i = 0; i < reset.length; i++) {
      row[reset[i]] = number(wire[reset[i]], 0);
    }
    const retained = [
      "counter_target",
      "weekdays",
      "reminder_hour",
      "icon",
      "difficulty",
      "coin_halves"
    ];
    for (let i = 0; i < retained.length; i++) {
      const key = retained[i],
        initial = key === "counter_target" ? 1 : key === "reminder_hour" ? -1 : 0;
      row[key] = number(wire[key], number(before[key], initial));
    }
    const flags = ["counter_enabled", "deactivated", "span", "custom_coins"];
    for (let i = 0; i < flags.length; i++) {
      row[flags[i]] = number(wire[flags[i]], number(before[flags[i]], 0)) !== 0;
    }
    const goal = before.span_goal as Record<string, unknown> | undefined;
    row.span_goal = {
      kind: number(wire.span_goal, goal === undefined ? 0 : number(goal.kind, 0)),
      low: number(wire.span_low, goal === undefined ? 0 : number(goal.low, 0)),
      high: number(wire.span_high, goal === undefined ? 0 : number(goal.high, 0))
    };
    row.coins_from = number(before.coins_from, 0);
    if (
      (wire.schedule !== undefined && wire.schedule !== null) ||
      before.schedules === undefined
    ) {
      row.schedule_text = text(wire.schedule, "");
      row.schedules = decodeSchedules(row.schedule_text as string);
    }
    if (
      (wire.questions !== undefined && wire.questions !== null) ||
      before.questions === undefined
    ) {
      row.questions_text = text(wire.questions, "");
      row.questions = decodeQuestions(row.questions_text as string);
    }
  } else if (index === 1) {
    row.habit_id = text(wire.habit_id, "");
    row.local_date = number(wire.local_date, 0);
    row.completed = number(wire.completed, 0) !== 0;
    row.count = number(wire.count, row.completed ? 1 : 0);
    row.shares = sharesText(wire.shares);
    row.session_count = number(before.session_count, 0);
    row.completion_minute = !row.completed
      ? 0
      : wire.completion_minute === undefined
        ? before.completed
          ? number(before.completion_minute, 0)
          : 0
        : minute(wire.completion_minute);
  } else if (index === 2) {
    row.habit_id = text(wire.habit_id, "");
    row.local_date = number(wire.local_date, 0);
    row.started_at = number(wire.started_at, 0);
    row.ended_at = number(wire.ended_at, 0);
    row.start_minute =
      wire.start_minute === undefined &&
      before.habit_id === row.habit_id &&
      before.local_date === row.local_date &&
      before.started_at === row.started_at
        ? number(before.start_minute, 0)
        : minute(wire.start_minute);
    row.answers_text = text(wire.answers, "");
    row.answers = decodeAnswers(row.answers_text as string);
  } else if (index === 3) {
    row.habit_id = text(wire.habit_id, "");
    if (before.id === undefined) {
      row.changed_at = number(wire.changed_at, 0);
      row.kind = number(wire.kind, 0);
      row.question = number(wire.question, 0);
      row.question_text = text(wire.question_text, "");
      row.old_value = text(wire.before, "");
      row.new_value = text(wire.after, "");
    }
  } else if (index === 4) {
    row.name = text(wire.name, "");
    row.price = Math.max(1, Math.min(9999, number(wire.price, 1)));
    row.icon = Math.max(0, number(wire.icon, number(before.icon, 0)));
  } else if (index === 5) {
    const kind = number(wire.kind, 1);
    if (kind < 1 || kind > 3) {
      return undefined;
    }
    row.name = text(wire.name, "");
    row.coins = kind === 2 ? number(wire.coins, 0) : Math.max(0, number(wire.coins, 0));
    if (before.id === undefined) {
      row.kind = kind;
      row.reward_id = text(wire.reward_id, "");
      row.at = number(wire.at, 0);
      const date = dailyDate(row.id as string);
      row.local_date = kind === 3 && date === date ? date : localDate(row.at as number);
    }
  } else if (index === 6) {
    row.key = wire.key;
    row.value = wire.value;
  } else {
    return undefined;
  }
  return row;
}
