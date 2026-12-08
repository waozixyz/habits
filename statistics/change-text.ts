import type { ChangeRecord, Goal } from "../data/records";
import { integer } from "../../../../modules/text/ascii";
import { clockText } from "../../../../modules/time/time";
import { goalLabel } from "../habit/questions";
import { parseGoal } from "./goals";
import { format } from "./presentation";
import { valueText } from "./values";

type Lookup = (key: string) => string;

function typeLabel(name: string, t: Lookup): string {
  return t(
    name === "number"
      ? "answer_number"
      : name === "time"
        ? "answer_time"
        : name === "yes_no"
          ? "answer_yes_no"
          : "answer_text"
  );
}

function goalType(text: string): number {
  let part = 0,
    type = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 58) {
      part++;
    } else if (part === 3 && code >= 48 && code <= 57) {
      type = type * 10 + code - 48;
    }
  }
  return type > 0 ? type : 2;
}

function describeGoal(goal: Goal, type: number, t: Lookup): string {
  const text = t(goalLabel(type, goal.kind));
  if (goal.kind === 1 || goal.kind === 2) {
    return text + " " + valueText(type, goal.kind === 1 ? goal.low : goal.high);
  }
  if (goal.kind === 3) {
    return (
      text +
      " " +
      valueText(type, goal.low) +
      " " +
      t("goal_and") +
      " " +
      valueText(type, goal.high)
    );
  }
  return text;
}

function valueLabel(kind: number, text: string, t: Lookup): string {
  if (kind === 7) {
    const hour = integer(text);
    return hour >= 0 && hour <= 23 ? clockText(hour * 60) : t("toggle_off");
  }
  if (kind === 8) {
    return text === "span"
      ? t("tracking_span")
      : text.slice(0, 6) === "count:"
        ? format(t("tracking_count"), [text.slice(6)])
        : t("tracking_check");
  }
  if (kind === 15) {
    return typeLabel(text, t);
  }
  if (kind === 19) {
    return t(
      text === "3"
        ? "difficulty_easy"
        : text === "1"
          ? "difficulty_hard"
          : text === "2"
            ? "difficulty_very_hard"
            : "difficulty_medium"
    );
  }
  if (kind === 20) {
    return String(integer(text.slice(2)) / 2);
  }
  return text;
}

export function changeText(row: ChangeRecord, t: Lookup): string {
  const keys = [
    "",
    "change_created",
    "change_name",
    "change_color",
    "change_icon",
    "change_description",
    "change_schedule",
    "change_reminder",
    "change_tracking",
    "change_practices",
    "change_paused",
    "change_resumed",
    "change_question_added",
    "change_question_removed",
    "change_question_words",
    "change_question_answer",
    "change_question_goal",
    "change_deleted",
    "change_span_goal",
    "change_difficulty",
    "change_coins"
  ];
  const key = keys[row.kind];
  if (!key) {
    return "";
  }
  let values: string[] = [];
  if (row.kind === 2 || row.kind === 14) {
    values = [row.old_value, row.new_value];
  } else if (row.kind === 12 || row.kind === 13) {
    values = [row.question_text];
  } else if (row.kind === 15) {
    values = [
      row.question_text,
      typeLabel(row.old_value, t),
      typeLabel(row.new_value, t)
    ];
  } else if (row.kind === 16 || row.kind === 18) {
    const type = row.kind === 18 ? 5 : goalType(row.new_value),
      before = describeGoal(parseGoal(row.old_value), type, t),
      after = describeGoal(parseGoal(row.new_value), type, t);
    values = row.kind === 16 ? [row.question_text, before, after] : [before, after];
  } else if (row.kind === 7 || row.kind === 8 || row.kind === 19 || row.kind === 20) {
    values = [
      valueLabel(row.kind, row.old_value, t),
      valueLabel(row.kind, row.new_value, t)
    ];
  }
  return format(t(key), values);
}
