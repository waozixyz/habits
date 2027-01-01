import type { DayRecord } from "./records";

type Slot = DayRecord | number;
interface Packed {
  slots: Slot[];
  ids: string[];
  pages: Uint32Array[];
}
const backing = Symbol("packed days");
function packed(days: DayRecord[]): Packed | undefined {
  return (days as any)[backing];
}

// Numeric slots follow their original page through inserts and replacements.
// Cache a decoded object on first access so repeated reads retain identity.
export function indexedDays(data: Packed): DayRecord[] {
  // ZX checks typed array arguments against the receiver itself. Use a real
  // array with indexed properties inherited from the immutable base. Writes
  // become own elements and therefore never modify a previous snapshot.
  const days: DayRecord[] = [];
  days.length = data.slots.length;
  Object.setPrototypeOf(days, new Proxy(data.slots, {
    get(target: any, key: any) {
      if (key === backing) return data;
      const slot = Reflect.get(target, key);
      if (typeof slot !== "number" || key === "length") return slot;
      const page = data.pages[Math.floor(slot / 2048)], at = (slot % 2048) * 7;
      const flags = page[at + 6];
      const row: DayRecord = {
        habit_id: data.ids[page[at]], local_date: page[at + 1], completed: flags % 2 === 1,
        count: page[at + 2], session_count: page[at + 3],
        updated_at: page[at + 4] * 1000000000 + page[at + 5], completion_minute: Math.floor(flags / 2)
      };
      target[key] = row;
      return row;
    }
  }));
  return days;
}

export function copyDays(days: DayRecord[]) {
  const data = packed(days);
  if (!data) return days.slice();
  const slots = data.slots.slice();
  for (const key of Object.keys(days)) slots[Number(key)] = days[Number(key)];
  return indexedDays({ ...data, slots });
}

export function insertDay(days: DayRecord[], at: number, row: DayRecord) {
  const data = packed(days);
  if (!data) {
    days.splice(at, 0, row);
    return;
  }
  for (const key of Object.keys(days)) {
    const index = Number(key);
    data.slots[index] = days[index];
    delete days[index];
  }
  data.slots.splice(at, 0, row);
  days.length = data.slots.length;
}
