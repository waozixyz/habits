import { signal } from "ziran";
import { state } from "../state";

export const historyDays = signal(31);

export function loadMore() {
  historyDays.value = Math.min(36500, historyDays.value + 31);
}

export function historyView(view: string) {
  state.habitTab.value = view;
}
