import { today } from "ziran";
import { state, storeNumber, storeString } from "../state";
import { metaGet, metaSet, recordGet, recordSet } from "../../../modules/records/records";

export function openHabit(index: number) {
  state.openIndex.value = index;
  state.screen.value = "habit";
}
export function toggleDay(index: number, day: number) {
  const current = recordGet(state.records[index], day);
  const goal = Math.max(1, metaGet(state.metas[index], 2));
  const kind = metaGet(state.metas[index], 1);
  const next = current === 0 ? 1 : kind === 1 && current < goal ? current + 1 : 0;
  const gain = (metaGet(state.metas[index], 0) + 1) * 2;
  storeString(state.records, "h.rec", index, recordSet(state.records[index], day, next));
  if (day === today()) {
    if (current < goal && next >= goal) storeNumber(state.coins, "coins", state.coins.value + gain);
    if (current >= goal && next < goal) storeNumber(state.coins, "coins", Math.max(0, state.coins.value - gain));
  }
}
export function changeMeta(field: number, value: number) {
  const index = state.openIndex.value;
  storeString(state.metas, "h.meta", index, metaSet(state.metas[index], field, value));
}
export function claim() {
  if (state.claimed.value !== today()) {
    storeNumber(state.coins, "coins", state.coins.value + 6);
    storeNumber(state.claimed, "claim.day", today());
  }
}
export function streak(index: number): number {
  let result = 0;
  while (recordGet(state.records[index], today() - result) > 0) result++;
  return result;
}
export function total30(index: number): number {
  let total = 0;
  for (let i = 0; i < 30; i++) total += recordGet(state.records[index], today() - i);
  return total;
}
