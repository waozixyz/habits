import { signal } from "ziran";
import { bounds, focus } from "ziran";
import { scrollBy } from "ziran/scroll/index";
import { state } from "../state";
import { rememberListPosition } from "../navigation/overview";
import { recordOwner } from "../data/client";

export const weekOffset = signal(0);

const returning = signal(false);
let departureTop = 0;
let departureOwner = -1;
let departureAnchor = "";
let restoreFocus = false;

export function openHistory(id: string) {
  if (state.screen.value === "archive" || state.screen.value === "overview") {
    rememberListPosition(id);
  }
  state.openId.value = id;
  state.screen.value = "habit";
  state.habitTab.value = "history";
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

export function rememberPosition(anchor = "") {
  const box = bounds("history-view");
  if (box) {
    departureTop = box.y;
    departureOwner = recordOwner.value;
    departureAnchor = anchor;
    restoreFocus = false;
    returning.value = true;
  }
}

export function positionPending(): boolean {
  return (
    returning.value &&
    state.screen.value === "habit" &&
    state.dialog.value === ""
  );
}

export function restorePosition(): boolean {
  if (departureOwner !== recordOwner.value) {
    returning.value = false;
    return true;
  }
  if (restoreFocus) {
    restoreFocus = false;
    returning.value = false;
    focus(departureAnchor);
    return true;
  }
  returning.value = false;
  const box = bounds("history-view");
  if (box) {
    scrollBy(Math.floor(box.y - departureTop + 0.5));
    if (departureAnchor !== "") {
      // Let virtual rows return to their saved position before requesting focus.
      restoreFocus = true;
      returning.value = true;
    }
  }
  return true;
}
