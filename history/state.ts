import { signal } from "ziran";
import { bounds } from "ziran";
import { scrollBy } from "ziran/scroll/index";
import { state } from "../state";
import { rememberListPosition } from "../navigation/overview";

export const weekOffset = signal(0);
export const completionYear = signal(0);

const returning = signal(false);
let departureTop = 0;

export function openHistory(id: string) {
  if (state.screen.value === "archive" || state.screen.value === "overview") {
    rememberListPosition(id);
  }
  state.openId.value = id;
  state.screen.value = "habit";
  state.habitTab.value = "history";
  completionYear.value = 0;
  weekOffset.value = 0;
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
