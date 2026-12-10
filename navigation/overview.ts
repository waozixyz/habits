import { state } from "../state";
import { bounds, focus, signal } from "ziran";
import { scrollBy } from "ziran/scroll/index";
import { readStatus, recordOwner } from "../data/client";
import { findHabit } from "../habit/selectors";

const returning = signal(false);
let departureOwner = -1;
let departureAnchor = "";
let departureTop = 0;
let restoreFocus = false;

export function rememberListPosition(id: string) {
  state.habitReturn.value = state.screen.value;
  departureAnchor =
    state.screen.value === "archive" ? `inactive-${id}` : `habit-name-${id}`;
  const box = bounds(departureAnchor);
  departureOwner = box ? recordOwner.value : -1;
  departureTop = box ? box.y : 0;
  returning.value = false;
}

export function listPositionPending(): boolean {
  return returning.value;
}

export function restoreListPosition(): boolean {
  if (departureOwner === recordOwner.value && restoreFocus) {
    restoreFocus = false;
    focus(departureAnchor);
    return true;
  }
  returning.value = false;
  if (departureOwner === recordOwner.value) {
    const box = bounds(departureAnchor);
    if (box) {
      scrollBy(Math.floor(box.y - departureTop + 0.5));
    }
  }
  return true;
}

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
  returning.value = false;
  state.screen.value = "overview";
  state.habitReturn.value = "overview";
  state.dialog.value = "";
  state.openId.value = "";
  state.expandedId.value = "";
  scrollBy(-2147483648);
}

export function archive() {
  returning.value = false;
  state.screen.value = "archive";
  state.habitReturn.value = "archive";
  state.dialog.value = "";
  state.openId.value = "";
  state.expandedId.value = "";
  scrollBy(-2147483648);
}

export function returnToList() {
  state.screen.value = state.habitReturn.value === "archive" ? "archive" : "overview";
  state.dialog.value = "";
  restoreFocus = true;
  returning.value = true;
}
