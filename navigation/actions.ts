import { state } from "../state";
import { closeReward } from "../shop/state";
import { closeAddMenu } from "../list/add-menu";
import { writeStatus } from "../data/client";
import { linkNotice } from "../links/client";
import { roundActive, cancelRound } from "../links/round-state";
import {
  hasUnsaved,
  backToDetails,
  save as saveEditor,
  cancel as cancelEditor
} from "../editor/state";
import { closeHold } from "../statistics/practice-state";
import { closeStatistics } from "../statistics/state";
import { leavePending, confirmEditor } from "./leave";
import { closeArchive, overview, returnToList } from "./overview";
import { profileProblem } from "../host/client";
import { drag } from "../list/reorder";

export function save(): boolean {
  return !hasUnsaved() || saveEditor();
}

export function leaveDay() {
  state.externalDay = false;
  state.dialog.value = "";
  state.screen.value = state.dayReturn.value;
}

export function back(): boolean {
  if (closeAddMenu()) {
    return true;
  }
  if (drag.active.value !== "") {
    drag.cancel();
  } else if (profileProblem.value !== "") {
    profileProblem.value = "";
  } else if (linkNotice.value) {
    linkNotice.value = false;
  } else if (writeStatus.value !== "ok" && writeStatus.value !== "pending") {
    writeStatus.value = "ok";
  } else if (state.dialog.value !== "") {
    if (state.dialog.value === "hold") {
      closeHold();
    } else if (state.dialog.value === "reward") {
      closeReward();
    } else if (leavePending()) {
      confirmEditor("stay");
    } else {
      state.dialog.value = "";
    }
  } else if (roundActive()) {
    cancelRound();
  } else if (backToDetails()) {
    return true;
  } else if (hasUnsaved()) {
    state.dialog.value = "unsaved";
  } else if (state.screen.value === "day") {
    const external = state.externalDay;
    leaveDay();
    // Let the system return to the caller once dialogs and edits are settled.
    if (external) return false;
  } else if (state.screen.value === "purchase-statistics") {
    state.screen.value = "shop";
  } else if (state.screen.value === "habit") {
    returnToList();
  } else if (state.screen.value === "archive") {
    closeArchive();
  } else if (state.screen.value === "editor") {
    cancelEditor();
  } else if (state.screen.value === "statistics") {
    closeStatistics();
  } else if (state.screen.value !== "overview") {
    overview();
  } else {
    return false;
  }
  return true;
}
