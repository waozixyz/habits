import { state } from "../state";
import { recordOwner } from "../data/client";
import { hasUnsaved, save, discard } from "../editor/state";

let pending = false,
  result = 0,
  owner = -1;

export function leavePending(): boolean {
  return pending && owner === recordOwner.value;
}

export function requestLeave(): boolean {
  owner = recordOwner.value;
  pending = false;
  result = 0;
  if (!hasUnsaved()) {
    return true;
  }
  pending = true;
  state.dialog.value = "unsaved";
  return false;
}

export function takeLeaveResult(): number {
  const value = owner === recordOwner.value ? result : 0;
  result = 0;
  return value;
}

export function confirmEditor(choice: "save" | "discard" | "stay") {
  if (state.dialog.value !== "unsaved") {
    return;
  }
  const requested = leavePending(),
    generation = recordOwner.value;
  pending = false;
  state.dialog.value = "";
  let accepted = false;
  if (choice === "save") {
    accepted = save();
  } else if (choice === "discard") {
    discard();
    accepted = true;
  }
  if (requested && generation === recordOwner.value) {
    result = accepted ? 1 : -1;
  }
}
