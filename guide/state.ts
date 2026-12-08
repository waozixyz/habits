import { createTour } from "../../lumi/guide/tour";
import { state, setGuideSeen } from "../state";
import { readStatus, writeStatus, recordOwner } from "../data/client";
import { account } from "../host/client";
import { linkNotice } from "../links/client";
import { habits } from "../habit/selectors";
import { overview } from "../navigation/overview";

const tour = createTour({
  count: 7,
  scope: () => recordOwner.value,
  available: () =>
    readStatus.value === "ok" &&
    writeStatus.value === "ok" &&
    state.screen.value === "overview" &&
    state.dialog.value === "" &&
    !linkNotice.value &&
    firstHabit() !== "",
  automatic: () => account.value.id === "",
  seen: () => state.guideSeen.value === 1,
  prepare: overview,
  onStep: (value) => {
    state.expandedId.value = value >= 3 ? firstHabit() : "";
  },
  complete: () => {
    const owner = recordOwner.value;
    if (!setGuideSeen() || owner !== recordOwner.value) {
      return false;
    }
    state.expandedId.value = step.value >= 3 ? firstHabit() : "";
    return true;
  }
});
export const step = tour.index;

export function firstHabit(): string {
  const rows = habits();
  for (let i = 0; i < rows.length; i++) {
    if (!rows[i].deactivated) {
      return rows[i].id;
    }
  }
  return "";
}

export const guideVisible = tour.visible;

export function guideExpanded(id: string): boolean {
  return guideVisible()
    ? step.value >= 3 && id === firstHabit()
    : state.expandedId.value === id;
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
  if (step.value === 2 || step.value === 6) {
    return `habit-table-row-${id}`;
  }
  return `habit-${step.value === 3 ? "history" : step.value === 4 ? "statistics" : "edit"}-${id}`;
}
