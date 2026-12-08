import { signal } from "ziran";
import { state } from "../state";
import { linkOwner } from "./client";

function emptyRound() {
  return {
    session: "",
    round: -1,
    text: "",
    base: "",
    owner: -1,
    habit: "",
    date: 0,
    error: false
  };
}

export const roundEdit = signal(emptyRound());

export function cancelRound() {
  roundEdit.value = emptyRound();
}

export function roundActive(): boolean {
  const value = roundEdit.value;
  return (
    value.session !== "" &&
    value.owner === linkOwner.value &&
    value.habit === state.openId.value &&
    value.date === state.activeDate.value
  );
}

export function roundEditing(id: string, round: number): boolean {
  return (
    roundActive() && roundEdit.value.session === id && roundEdit.value.round === round
  );
}

export function roundInput(id: string, round: number): string {
  return "round-seconds-" + id + "-" + String(round);
}

export function setRoundText(text: string) {
  if (text.length > 3) {
    return;
  }
  for (let i = 0; i < text.length; i++) {
    const digit = text.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9) {
      return;
    }
  }
  roundEdit.value.text = text;
  roundEdit.value.error = false;
}
