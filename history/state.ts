import { signal } from "ziran";
import { bounds } from "ziran";
import { scrollBy } from "ziran/scroll/index";
import { state } from "../state";
import { rememberListPosition } from "../navigation/overview";

export const historyDays = signal(31);

const returning = signal(false);
let departureTop = 0;

export function loadMore() {
  historyDays.value = Math.min(36500, historyDays.value + 31);
}

export function openHistory(id: string) {
  if (state.screen.value === "archive" || state.screen.value === "overview") {
    rememberListPosition(id);
  }
  state.openId.value = id;
  state.screen.value = "habit";
  state.habitTab.value = "calendar";
  returning.value = false;
  scrollBy(-2147483648);
}

export function historyView(view: string) {
  if (state.habitTab.value === view) {
    return;
  }
  state.habitTab.value = view;
  returning.value = false;
  scrollBy(-2147483648);
}

export function rememberPosition() {
  const box = bounds("history-view");
  if (box) {
    departureTop = box.y;
    returning.value = true;
  }
}

export function positionPending(): boolean {
  return returning.value && state.screen.value === "habit" && state.dialog.value === "";
}

export function restorePosition(): boolean {
  returning.value = false;
  const box = bounds("history-view");
  if (box) {
    scrollBy(Math.floor(box.y - departureTop + 0.5));
  }
  return true;
}
