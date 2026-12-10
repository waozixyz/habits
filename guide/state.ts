import { createTour } from "waozi/lumi/guide-tour";
import { accountOrigin, accountOwner } from "waozi/entity/profile";
import { state, setGuideSeen } from "../state";
import { model, readStatus, writeStatus, recordOwner } from "../data/client";
import type { Records } from "../data/records";
import { account } from "../host/client";
import { linkNotice } from "../links/client";
import { habits } from "../habit/selectors";
import { overview } from "../navigation/overview";

const tour = createTour({
  count: 4,
  scope: () => recordOwner.value,
  available: () =>
    readStatus.value === "ok" &&
    writeStatus.value === "ok" &&
    state.screen.value === "overview" &&
    state.dialog.value === "" &&
    !linkNotice.value &&
    firstHabit() !== "",
  automatic: () =>
    account.value.id === "" &&
    (accountOwner.value === "" || accountOrigin() === "created"),
  seen: () => state.guideSeen.value === 1,
  prepare: overview,
  onStep: (value) => {
    state.expandedId.value = value >= 3 ? firstHabit() : "";
  },
  complete: (close) => setGuideSeen(close)
});
export const step = tour.index;

let firstSnapshot: Records | undefined;
let firstId = "";

export function firstHabit(): string {
  if (firstSnapshot === model.value) {
    return firstId;
  }
  firstSnapshot = model.value;
  firstId = "";
  const rows = habits();
  for (let i = 0; i < rows.length; i++) {
    if (!rows[i].deactivated) {
      firstId = rows[i].id;
      break;
    }
  }
  return firstId;
}

export const guideVisible = tour.visible;

export function expandedHabitId(): string {
  return guideVisible()
    ? step.value >= 3
      ? firstHabit()
      : ""
    : state.expandedId.value;
}

export function guideExpanded(id: string): boolean {
  return id === expandedHabitId();
}

export const resetGuide = tour.reset,
  restartGuide = tour.restart,
  dismissGuide = tour.dismiss;
export const nextGuide = tour.next,
  previousGuide = tour.previous;

export function guideAnchor(): string {
  const id = firstHabit();
  if (step.value === 0) {
    return "habit-progress";
  }
  if (step.value === 1) {
    return "open-shop";
  }
  if (step.value === 2) {
    return `habit-table-row-${id}`;
  }
  return `habit-edit-${id}`;
}
