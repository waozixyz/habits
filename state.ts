import { readData, writeData, signal, type Signal } from "ziran";

function readNumber(key: string): number {
  return readData("habits", key, 0);
}
function readStrings(prefix: string, count: number): string[] {
  const values: string[] = [];
  for (let i = 0; i < count; i++) values.push(readData("habits", `${prefix}.${i}`, ""));
  return values;
}

export const state = {
  locale: signal(readNumber("locale")),
  names: readStrings("h.name", 32),
  metas: readStrings("h.meta", 32),
  records: readStrings("h.rec", 32),
  rewardNames: readStrings("r.name", 24),
  rewardPrices: readStrings("r.price", 24),
  count: signal(readNumber("h.count")),
  rewardCount: signal(readNumber("r.count")),
  coins: signal(readNumber("coins")),
  claimed: signal(readNumber("claim.day")),
  guideSeen: signal(readNumber("guide.seen")),
  screen: signal("overview"),
  openIndex: signal(0),
};

export function storeNumber(target: Signal<number>, key: string, value: number) {
  writeData("habits", key, value);
  target.value = value;
}
export function storeString(target: string[], prefix: string, index: number, value: string) {
  writeData("habits", `${prefix}.${index}`, value);
  target[index] = value;
}
