import { state } from "../state";
import { bounds, focus, signal } from "ziran";
import { scrollBy } from "ziran/scroll/index";
import { readStatus, recordOwner } from "../data/client";
import { findHabit } from "../habit/selectors";
import { accountStatus } from "waozi/entity/profile";
import { hosted, openHostProfile } from "../host/client";

const returning = signal(false);
const destinationFocus = signal("");
let departureOwner = -1;
let departureAnchor = "";
let departureTop = 0;
let restoreFocus = false;
let archiveOwner = -1;
let archiveFromList = false;

export function rememberListPosition(id: string) {
  destinationFocus.value = "";
  state.habitReturn.value = state.screen.value;
  departureAnchor =
    state.screen.value === "archive" ? `inactive-${id}` : `habit-name-${id}`;
  const box = bounds(departureAnchor);
  departureOwner = box ? recordOwner.value : -1;
  departureTop = box ? box.y : 0;
  returning.value = false;
}

export function listPositionPending(): boolean {
  return returning.value || destinationFocus.value !== "";
}

export function restoreListPosition(): boolean {
  if (destinationFocus.value !== "") {
    const destination = destinationFocus.value;
    destinationFocus.value = "";
    focus(destination);
    return true;
  }
  if (departureOwner === recordOwner.value && restoreFocus) {
    restoreFocus = false;
    focus(departureAnchor);
    return true;
  }
  returning.value = false;
  if (departureOwner === recordOwner.value) {
    const box = bounds(departureAnchor);
    if (box) {
      scrollBy(
        Math.floor(box.y - departureTop + 0.5),
        state.screen.value === "overview" ? "habit-drop-list" : undefined
      );
    }
  }
  return true;
}

export function refreshSelection(): boolean {
  if (
    state.habitReturn.value === "archive" &&
    (archiveOwner !== recordOwner.value ||
      readStatus.value !== "ok" ||
      (!hosted.value && accountStatus.value !== "ok"))
  ) {
    overview();
    return true;
  }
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
  destinationFocus.value = "";
  state.screen.value = "overview";
  state.habitReturn.value = "overview";
  state.dialog.value = "";
  state.openId.value = "";
  scrollBy(-2147483648);
}

// Keep the entry point through visits to individual archived habits.
export function archive(from: "overview" | "profile" = "profile") {
  archiveOwner = recordOwner.value;
  archiveFromList = from === "overview";
  returning.value = false;
  destinationFocus.value = "archive-back";
  state.screen.value = "archive";
  state.habitReturn.value = "archive";
  state.dialog.value = "";
  state.openId.value = "";
  scrollBy(-2147483648);
}

export function closeArchive() {
  overview();
  if (archiveFromList) {
    destinationFocus.value = "open-archive";
    return;
  }
  if (hosted.value) {
    openHostProfile();
    return;
  }
  state.screen.value = "profile";
  destinationFocus.value = "habits-archive";
}

export function returnToList() {
  destinationFocus.value = "";
  state.screen.value = state.habitReturn.value === "archive" ? "archive" : "overview";
  state.dialog.value = "";
  restoreFocus = true;
  returning.value = true;
}
