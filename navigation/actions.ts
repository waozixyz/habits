import { state } from "../state";
import { guideVisible, dismissGuide } from "../guide/state";
import { writeStatus } from "../data/client";
import { linkNotice } from "../links/client";
import { roundActive, cancelRound } from "../links/round-state";
import { hasUnsaved, save as saveEditor } from "../editor/state";
import { leavePending, confirmEditor } from "./leave";
import { overview, returnToList } from "./overview";
import { profileProblem } from "../host/client";

export function save(): boolean {
  return !hasUnsaved() || saveEditor();
}

export function leaveDay() {
  state.dialog.value = "";
  state.screen.value = state.dayReturn.value;
}

export function back(): boolean {
  if (guideVisible()) {
    dismissGuide();
  } else if (profileProblem.value !== "") {
    profileProblem.value = "";
  } else if (linkNotice.value) {
    linkNotice.value = false;
  } else if (writeStatus.value !== "ok" && writeStatus.value !== "pending") {
    writeStatus.value = "ok";
  } else if (state.dialog.value !== "") {
    if (leavePending()) {
      confirmEditor("stay");
    } else {
      state.dialog.value = "";
    }
  } else if (roundActive()) {
    cancelRound();
  } else if (hasUnsaved()) {
    state.dialog.value = "unsaved";
  } else if (state.screen.value === "day") {
    leaveDay();
  } else if (state.screen.value === "purchase-statistics") {
    state.screen.value = "shop";
  } else if (state.screen.value === "habit") {
    returnToList();
  } else if (state.screen.value !== "overview" || state.expandedId.value !== "") {
    overview();
  } else {
    return false;
  }
  return true;
}
