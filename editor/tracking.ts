import { editor } from "./state";
import { difficultyHalfCoins } from "../habit/coins";
import { defaultGoal } from "../habit/questions";
import { resetGoalFields } from "./state";
import { integer } from "ziran/text/ascii";

export const difficultyOptions = [3, 0, 1, 2];

export function difficultyPosition(): number {
  for (let index = 0; index < difficultyOptions.length; index++) {
    if (difficultyOptions[index] === editor.draft.value.difficulty) {
      return index;
    }
  }
  return 1;
}

export function setDifficultyPosition(text: string) {
  const index = integer(text);
  if (index >= 0 && index < difficultyOptions.length) {
    selectDifficulty(difficultyOptions[index]);
  }
}

export function difficultyLabel(level: number): string {
  return level === 3
    ? "difficulty_easy"
    : level === 1
      ? "difficulty_hard"
      : level === 2
        ? "difficulty_very_hard"
        : "difficulty_medium";
}

export function selectDifficulty(level: number) {
  editor.draft.value.difficulty = level;
  editor.draft.value.custom_coins = false;
}

export function toggleCustomCoins() {
  const habit = editor.draft.value;
  habit.custom_coins = !habit.custom_coins;
  if (habit.custom_coins) {
    editor.coins.value = String(difficultyHalfCoins(habit.difficulty) / 2);
  }
}

export function toggleCounter() {
  const habit = editor.draft.value;
  habit.counter_enabled = !habit.counter_enabled;
  if (habit.counter_enabled) {
    habit.span = false;
  }
}

export function toggleSpan() {
  const habit = editor.draft.value;
  habit.span = !habit.span;
  if (habit.span) {
    habit.counter_enabled = false;
    const goal = defaultGoal(5);
    habit.span_goal.kind = goal.kind;
    habit.span_goal.low = goal.low;
    habit.span_goal.high = goal.high;
    resetGoalFields("span", 5, habit.span_goal);
  }
}

export function stepTarget(step: number) {
  const value = integer(editor.target.value);
  if (value === value) {
    editor.target.value = String(Math.max(0, Math.min(9999, value + step)));
  }
}
