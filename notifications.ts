import { signal } from "ziran";
import { readStatus, writeStatus, recordOwner } from "./data/client";
import { hosted, profileProblem, syncStatus } from "./host/client";
import { linkNotice } from "./links/client";

export const notification = signal("");

let owner = -1;
let pending: string[] = [];
let readProblem = false;
let writeProblem = false;
let syncProblem = false;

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
    syncProblem = false;
  }
  const syncFailed = syncStatus.value === "failed";
  // An account's first download intentionally has no readable snapshot yet.
  // Opening storage or awaiting that download is not a failed read.
  const readFailed =
    readStatus.value !== "ok" &&
    (readStatus.value !== "unavailable" || hosted.value || syncFailed);
  const writeFailed = writeStatus.value !== "ok" && writeStatus.value !== "pending";
  if (readFailed && !readProblem) {
    enqueueNotification("records_unavailable");
  }
  if (writeFailed && !writeProblem) {
    enqueueNotification("results_write_failed");
  }
  if (syncFailed && !syncProblem) {
    enqueueNotification("sync_unavailable");
  }
  readProblem = readFailed;
  writeProblem = writeFailed;
  syncProblem = syncFailed;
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
