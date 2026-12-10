import type { HabitRecord, Question, Goal, ChangeRecord } from "../data/records";
import { currentSchedule, describe } from "./schedules";
import { difficultyHalfCoins } from "./coins";

export function goalText(goal: Goal, type: number): string {
  return (
    String(goal.kind) +
    ":" +
    String(goal.low) +
    ":" +
    String(goal.high) +
    (type > 0 ? ":" + String(type) : "")
  );
}

export function sameGoal(a: Goal, b: Goal): boolean {
  return (
    a.kind === b.kind &&
    (a.kind !== 1 || a.low === b.low) &&
    (a.kind !== 2 || a.high === b.high) &&
    (a.kind !== 3 || (a.low === b.low && a.high === b.high))
  );
}

function color(habit: HabitRecord): string {
  const digits = "0123456789abcdef",
    values = [habit.color_r, habit.color_g, habit.color_b];
  let text = "#";
  for (let i = 0; i < 3; i++) {
    text += digits.charAt(Math.floor(values[i] / 16)) + digits.charAt(values[i] % 16);
  }
  return text;
}

function tracking(habit: HabitRecord): string {
  return habit.span
    ? "span"
    : habit.counter_enabled
      ? "count:" + String(habit.counter_target)
      : "check";
}

function coins(habit: HabitRecord): string {
  return (
    (habit.custom_coins ? "1:" : "0:") +
    String(
      habit.custom_coins
        ? Math.max(-19998, Math.min(19998, habit.coin_halves))
        : difficultyHalfCoins(habit.difficulty)
    )
  );
}

function answerType(type: number): string {
  return type === 2 ? "number" : type === 3 ? "time" : type === 4 ? "yes_no" : "text";
}

function questionById(rows: Question[], id: number): Question | undefined {
  // Original snapshots resolve repeated IDs to the last matching question.
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i].id === id) {
      return rows[i];
    }
  }
  return undefined;
}

export function changesBetween(
  before: HabitRecord | undefined,
  after: HabitRecord,
  at: number,
  id: () => string
): ChangeRecord[] {
  const rows: ChangeRecord[] = [];
  function add(
    kind: number,
    oldValue: string,
    newValue: string,
    question: Question | undefined
  ) {
    rows.push({
      id: id(),
      habit_id: after.id,
      changed_at: at,
      kind,
      question: question ? question.id : 0,
      question_text: question ? question.text : "",
      old_value: oldValue,
      new_value: newValue,
      updated_at: at,
      deleted_at: 0
    });
  }
  function changed(kind: number, a: string, b: string) {
    if (a !== b) {
      add(kind, a, b, undefined);
    }
  }
  if (!before) {
    add(1, "", after.name, undefined);
    return rows;
  }
  changed(2, before.name, after.name);
  changed(3, color(before), color(after));
  changed(4, String(before.icon), String(after.icon));
  changed(5, before.description, after.description);
  changed(6, describe(currentSchedule(before)), describe(currentSchedule(after)));
  changed(7, String(before.reminder_hour), String(after.reminder_hour));
  changed(19, String(before.difficulty), String(after.difficulty));
  if (
    before.custom_coins !== after.custom_coins ||
    (after.custom_coins && before.coin_halves !== after.coin_halves) ||
    (!after.custom_coins && before.difficulty !== after.difficulty)
  ) {
    add(20, coins(before), coins(after), undefined);
  }
  changed(8, tracking(before), tracking(after));
  const noGoal: Goal = { kind: 0, low: 0, high: 0 },
    oldSpan = before.span ? before.span_goal : noGoal;
  if (after.span && !sameGoal(oldSpan, after.span_goal)) {
    add(18, goalText(oldSpan, 0), goalText(after.span_goal, 0), undefined);
  }
  if (
    before.sync_mode !== after.sync_mode ||
    before.sync_activity !== after.sync_activity
  ) {
    add(9, String(before.sync_activity), String(after.sync_activity), undefined);
  }
  if (before.deactivated !== after.deactivated) {
    add(after.deactivated ? 10 : 11, "", "", undefined);
  }
  for (let i = 0; i < before.questions.length; i++) {
    if (!questionById(after.questions, before.questions[i].id)) {
      add(13, "", "", before.questions[i]);
    }
  }
  for (let i = 0; i < after.questions.length; i++) {
    const current = after.questions[i],
      old = questionById(before.questions, current.id);
    if (!old) {
      add(12, "", answerType(current.answer_type), current);
      if (current.goal.kind !== 0) {
        add(
          16,
          goalText(noGoal, current.answer_type),
          goalText(current.goal, current.answer_type),
          current
        );
      }
    } else {
      if (old.text !== current.text) {
        add(14, old.text, current.text, current);
      }
      if (old.answer_type !== current.answer_type) {
        add(15, answerType(old.answer_type), answerType(current.answer_type), current);
      }
      if (!sameGoal(old.goal, current.goal)) {
        add(
          16,
          goalText(old.goal, old.answer_type),
          goalText(current.goal, current.answer_type),
          current
        );
      }
    }
  }
  return rows;
}
