import { model, commit, patch, readStatus } from "./data/client";
import { starterHabits } from "./habit/starters";
import { state } from "./state";

export function initialize() {
  if (
    readStatus.value !== "ok" ||
    model.value.initialized ||
    model.value.habits.length
  ) {
    return;
  }
  const rows = patch(),
    habits = starterHabits(state.locale.value);
  for (let i = 0; i < habits.length; i++) {
    rows.habits.push(habits[i]);
  }
  commit(rows);
}
