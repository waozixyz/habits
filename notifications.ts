import { signal } from "ziran";
import { readStatus, writeStatus, recordOwner } from "./data/client";
import { hosted, profileProblem } from "./host/client";
import { linkNotice, linkWriteStatus } from "./links/client";

export const notification = signal("");

let owner = -1;
let pending: string[] = [];
let readProblem = false;
let writeProblem = false;
let linkProblem = false;

export function enqueueNotification(message: string) {
  if (notification.value === message) {
    return;
  }
  for (let i = 0; i < pending.length; i++) {
    if (pending[i] === message) {
      return;
    }
  }
  if (notification.value === "") {
    notification.value = message;
  } else {
    pending.push(message);
  }
}

export function dismissNotification() {
  notification.value = pending.length === 0 ? "" : pending[0];
  const remaining: string[] = [];
  for (let i = 1; i < pending.length; i++) {
    remaining.push(pending[i]);
  }
  pending = remaining;
}

// Report each failure transition once. A closed toast stays closed while the
// same failure persists; another account never inherits the previous notices.
export function refreshNotifications(): boolean {
  const previous = notification.value;
  if (owner !== recordOwner.value) {
    owner = recordOwner.value;
    notification.value = "";
    pending = [];
    readProblem = false;
    writeProblem = false;
    linkProblem = false;
  }
  // Network retries belong to the profile. Only a local read or write
  // failure interrupts work on a standalone device.
  const readFailed =
    readStatus.value !== "ok" && (readStatus.value !== "unavailable" || hosted.value);
  const writeFailed = writeStatus.value !== "ok" && writeStatus.value !== "pending";
  if (readFailed && !readProblem) {
    enqueueNotification("records_unavailable");
  }
  const linkFailed =
    linkWriteStatus.value !== "ok" && linkWriteStatus.value !== "pending";
  if (
    (writeFailed && !writeProblem) ||
    (linkFailed && !linkProblem && !linkNotice.value)
  ) {
    enqueueNotification("results_write_failed");
  }
  readProblem = readFailed;
  writeProblem = writeFailed;
  linkProblem = linkFailed;
  if (profileProblem.value !== "") {
    enqueueNotification(profileProblem.value);
    profileProblem.value = "";
  }
  if (linkNotice.value) {
    enqueueNotification("links_unavailable");
    linkNotice.value = false;
  }
  return previous !== notification.value;
}
