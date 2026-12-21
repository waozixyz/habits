import { focus } from "ziran";
import { state } from "../state";
import { enqueueNotification } from "../notifications";
import { selected } from "../habit/selectors";
import { newId } from "../data/client";
import { links, linkOwner, editLink, linkWriteStatus } from "./client";
import { canEditSession, daySessions, sessionChange, sessionId } from "./sessions";
import { roundEdit, roundActive, cancelRound, roundInput } from "./round-state";

export function currentSessions() {
  return daySessions(links.value, selected(), state.activeDate.value);
}

export function beginRound(id: string, round: number) {
  const rows = currentSessions();
  for (let i = 0; i < rows.length; i++) {
    const value = rows[i];
    if (
      sessionId(value) !== id ||
      round < 0 ||
      round >= value.rounds.length ||
      !canEditSession(links.value, value, true)
    ) {
      continue;
    }
    roundEdit.value = {
      session: id,
      round,
      text: String(value.rounds[round]),
      base: links.value.revision,
      owner: linkOwner.value,
      habit: state.openId.value,
      date: state.activeDate.value
    };
    focus(roundInput(id, round));
    return;
  }
}

export function changeSession(id: string, round: number, action: string): boolean {
  if (linkWriteStatus.value === "pending") {
    return false;
  }
  const editing = action === "save-round",
    draft = roundEdit.value;
  if (editing && (!roundActive() || draft.session !== id || draft.round !== round)) {
    return false;
  }
  const rows = currentSessions();
  for (let i = 0; i < rows.length; i++) {
    if (sessionId(rows[i]) === id) {
      const change = sessionChange(
        links.value,
        rows[i],
        round,
        action,
        editing ? draft.text : "",
        newId("write")
      );
      if (!change) {
        return false;
      }
      if (editing) {
        change.base = draft.base;
      }
      const text = draft.text;
      const status = editLink(change, (result) => {
        if (editing) {
          if (
            !roundActive() ||
            roundEdit.value !== draft ||
            roundEdit.value.text !== text
          ) {
            return;
          }
          if (result !== "ok") {
            enqueueNotification("results_write_failed");
            return;
          }
        }
        if (result === "ok") {
          cancelRound();
        }
      });
      return status === "ok" || status === "pending";
    }
  }
  return false;
}

export function saveRound(): boolean {
  return changeSession(roundEdit.value.session, roundEdit.value.round, "save-round");
}
