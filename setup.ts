import {
  accountScoped,
  model,
  commit,
  patch,
  readStatus,
  writeStatus
} from "./data/client";
import { starterHabits } from "./habit/starters";
import { state } from "./state";

export function initialize() {
  if (
    readStatus.value !== "ok" ||
    (writeStatus.value !== "ok" && writeStatus.value !== "conflict") ||
    model.value.initialized ||
    accountScoped() ||
    model.value.habits.length
  ) {
    return false;
  }
  const rows = patch(),
    habits = starterHabits(state.locale.value);
  for (let i = 0; i < habits.length; i++) {
    rows.habits.push(habits[i]);
  }
  const previous = writeStatus.value;
  return commit(rows) || writeStatus.value !== previous;
}
