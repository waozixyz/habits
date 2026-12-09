import { state } from "../state";
import { recordOwner, writeStatus } from "../data/client";
import { hasUnsaved, save, discard } from "../editor/state";

let pending = false,
  saving = false,
  result = 0,
  owner = -1;

export function leavePending(): boolean {
  return pending && owner === recordOwner.value;
}

export function requestLeave(): boolean {
  if (saving && owner === recordOwner.value) {
    return false;
  }
  owner = recordOwner.value;
  pending = false;
  saving = false;
  result = 0;
  if (!hasUnsaved()) {
    return true;
  }
  pending = true;
  state.dialog.value = "unsaved";
  return false;
}

export function takeLeaveResult(): number {
  if (owner !== recordOwner.value) {
    saving = false;
    result = 0;
    return 0;
  }
  if (saving && writeStatus.value === "pending") {
    return 0;
  }
  const value = saving ? -1 : result;
  saving = false;
  result = 0;
  return value;
}

export function confirmEditor(choice: "save" | "discard" | "stay") {
  if (state.dialog.value !== "unsaved") {
    return;
  }
  if (choice === "save" && writeStatus.value === "pending") {
    return;
  }
  const requested = leavePending(),
    generation = recordOwner.value;
  pending = false;
  state.dialog.value = "";
  if (choice === "save") {
    const durable = save(() => {
      if (requested && generation === recordOwner.value) {
        saving = false;
        result = 1;
      }
    });
    if (requested && generation === recordOwner.value && !durable) {
      saving = writeStatus.value === "pending";
      result = -1;
    }
    return;
  }
  if (choice === "discard") {
    discard();
  }
  if (requested && generation === recordOwner.value) {
    result = choice === "discard" ? 1 : -1;
  }
}
