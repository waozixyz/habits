import { state } from "../state";
import { scrollBy } from "ziran/scroll/index";
import { readStatus } from "../data/client";
import { findHabit } from "../habit/selectors";

export function refreshSelection(): boolean {
  if (
    readStatus.value !== "ok" ||
    (state.screen.value !== "habit" && state.screen.value !== "day") ||
    findHabit(state.openId.value) !== undefined
  ) {
    return false;
  }
  overview();
  return true;
}

export function overview() {
  state.screen.value = "overview";
  state.habitReturn.value = "overview";
  state.dialog.value = "";
  state.openId.value = "";
  state.expandedId.value = "";
  scrollBy(-2147483648);
}

export function archive() {
  state.screen.value = "archive";
  state.habitReturn.value = "archive";
  state.dialog.value = "";
  state.openId.value = "";
  state.expandedId.value = "";
  scrollBy(-2147483648);
}

export function returnToList() {
  if (state.habitReturn.value === "archive") {
    archive();
  } else {
    overview();
  }
}
