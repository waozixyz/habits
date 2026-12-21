import { focus, signal } from "ziran";
import { clearInspection, inspectChart } from "ziran/charts/inspection";
import { state } from "../state";
import { enqueueNotification } from "../notifications";
import { newId } from "../data/client";
import { links, linkOwner, editLink, linkWriteStatus } from "../links/client";
import { canEditSession, sessionChange } from "../links/sessions";
import type { HoldPoint } from "./practice-chart";

interface HoldDraft {
  point: HoldPoint;
  owner: number;
  revision: string;
  text: string;
  removing: boolean;
}

export const holdDraft = signal<HoldDraft | undefined>(undefined);
export const holdDays = signal(7),
  selectedHold = signal(-1);

export function setHoldDays(days: number) {
  holdDays.value = days;
  selectHold(-1);
}

export function closeHold() {
  if (state.dialog.value === "hold") {
    state.dialog.value = "";
  }
  holdDraft.value = undefined;
}

export function selectHold(index: number) {
  closeHold();
  selectedHold.value = index;
  if (index < 0) {
    clearInspection("statistics-holds", false);
  } else {
    inspectChart("statistics-holds", "", index, true);
  }
}

export function editHold(point: HoldPoint, index: number) {
  if (linkWriteStatus.value === "pending") {
    return;
  }
  selectHold(index);
  const hold = point.hold;
  if (!canEditSession(links.value, hold.session, true)) {
    return;
  }
  holdDraft.value = {
    point,
    owner: linkOwner.value,
    revision: links.value.revision,
    text: String(hold.seconds),
    removing: false
  };
  state.dialog.value = "hold";
  focus("statistics-hold-seconds");
}

export function commitHold() {
  const draft = holdDraft.value;
  if (!draft || linkWriteStatus.value === "pending") {
    return;
  }
  const hold = draft.point.hold;
  if (draft.owner !== linkOwner.value || draft.revision !== links.value.revision) {
    enqueueNotification("results_write_failed");
    return;
  }
  const change = sessionChange(
    links.value,
    hold.session,
    hold.round,
    draft.removing ? "delete-round" : "save-round",
    draft.text,
    newId("write")
  );
  if (!change) {
    enqueueNotification("results_write_failed");
    return;
  }
  const status = editLink(change, (result) => {
    if (holdDraft.value !== draft) {
      return;
    }
    if (result === "ok") {
      selectHold(draft.removing ? -1 : selectedHold.value);
    } else {
      enqueueNotification("results_write_failed");
    }
  });
  if (status !== "pending" && status !== "ok") {
    enqueueNotification("results_write_failed");
  }
}
