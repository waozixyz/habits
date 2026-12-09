import { signal } from "ziran";
import { clearInspection } from "../../../../modules/charts/inspection";

export const holdDays = signal(7),
  selectedHold = signal(-1);

export function setHoldDays(days: number) {
  holdDays.value = days;
  selectedHold.value = -1;
  clearInspection("statistics-holds", false);
}
