import { focus } from "ziran/ui";
import { state } from "../state";
import { selected } from "../habit/selectors";
import { newId } from "../data/client";
import { links, linkOwner, editLink } from "./client";
import { daySessions, sessionChange, sessionMask } from "./sessions";
import { withoutRounds } from "./rules";
import { roundEdit, roundActive, cancelRound, roundInput } from "./round-state";

export function currentSessions() {
  return daySessions(links.value, selected(), state.activeDate.value);
}

export function beginRound(id: string, round: number) {
  const rows = currentSessions();
  for (let i = 0; i < rows.length; i++) {
    const value = rows[i];
    if (
      value.id !== id ||
      round < 0 ||
      round >= value.rounds.length ||
      (sessionMask(links.value, value) & withoutRounds) !== 0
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
      date: state.activeDate.value,
      error: false
    };
    focus(roundInput(id, round));
    return;
  }
}

export function changeSession(id: string, round: number, action: string): boolean {
  const editing = action === "save-round",
    draft = roundEdit.value;
  if (editing && (!roundActive() || draft.session !== id || draft.round !== round)) {
    return false;
  }
  const rows = currentSessions();
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].id === id) {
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
      if (editLink(change) !== "ok") {
        if (editing) {
          roundEdit.value.error = true;
        }
        return false;
      }
      cancelRound();
      return true;
    }
  }
  return false;
}

export function saveRound(): boolean {
  return changeSession(roundEdit.value.session, roundEdit.value.round, "save-round");
}
