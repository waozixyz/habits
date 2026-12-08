import { readData } from "ziran";
import { emptyRecords } from "./wire";
import { newHabit, emptyDay } from "./defaults";
import { metaGet, unsignedInteger } from "../../../../modules/records/records";
import { calendarDate } from "../../../../modules/time/calendar";
import { now, today } from "../../../../modules/time/time";
import { balanceOf } from "../shop/wallet";

// One-time import of the early port. Original keys remain untouched.
export function prototypeRecords() {
  const records = emptyRecords(""),
    count = readData("habits", "h.count", 0);
  const rewards = readData("habits", "r.count", 0),
    coins = readData("habits", "coins", 0),
    at = now();
  if (count < 0 || count > 32 || rewards < 0 || rewards > 24 || coins % 2 !== 0) {
    return { ok: false, records };
  }
  for (let i = 0; i < count; i++) {
    const meta = readData("habits", `h.meta.${i}`, ""),
      row = newHabit(`prototype-habit-${i}`, readData("habits", `h.name.${i}`, ""), i);
    const difficulty = metaGet(meta, 0);
    row.difficulty = difficulty === 0 ? 3 : difficulty - 1;
    row.deactivated = metaGet(meta, 3) !== 1;
    row.counter_enabled = metaGet(meta, 1) === 1;
    row.counter_target = Math.max(1, metaGet(meta, 2));
    row.coins_from = today();
    records.habits.push(row);
    const days = readData("habits", `h.rec.${i}`, "");
    let start = 0;
    while (start < days.length) {
      let end = days.indexOf(",", start);
      if (end < 0) {
        end = days.length;
      }
      const separator = days.indexOf(":", start);
      if (separator < start || separator >= end) {
        return { ok: false, records };
      }
      const date = unsignedInteger(days.slice(start, separator)),
        value = unsignedInteger(days.slice(separator + 1, end));
      if (date < 0 || value < 0) {
        return { ok: false, records };
      }
      const day = emptyDay(row.id, calendarDate(date));
      day.count = value;
      day.completed = value > 0;
      day.updated_at = at;
      records.days.push(day);
      start = end + 1;
    }
  }
  for (let i = 0; i < rewards; i++) {
    records.rewards.push({
      id: `prototype-reward-${i}`,
      name: readData("habits", `r.name.${i}`, ""),
      price: Math.max(1, unsignedInteger(readData("habits", `r.price.${i}`, ""))),
      icon: 1,
      updated_at: at,
      deleted_at: 0
    });
  }
  if (coins !== 0) {
    records.wallet.push({
      id: "prototype-balance",
      kind: 2,
      reward_id: "",
      name: "",
      coins: coins / 2,
      at,
      local_date: today(),
      updated_at: at,
      deleted_at: 0
    });
  }
  const claimed = readData("habits", "claim.day", 0);
  // Claim value is already in the balance; retain its identity without awarding twice.
  if (claimed > 0) {
    records.wallet.push({
      id: `daily:${calendarDate(claimed)}`,
      kind: 3,
      reward_id: "",
      name: "",
      coins: 0,
      at,
      local_date: calendarDate(claimed),
      updated_at: at,
      deleted_at: 0
    });
  }
  const codes = ["en", "de", "es", "cs", "fr", "pt", "ru", "ja", "ko", "zh"];
  let locale = readData("habits", "locale", 0);
  if (locale < 0 || locale >= codes.length) {
    locale = 0;
  }
  records.settings.push({
    key: "habit_language",
    value: codes[locale],
    updated_at: at
  });
  records.settings.push({
    key: "habits_guide_seen",
    value: String(readData("habits", "guide.seen", 0)),
    updated_at: at
  });
  // Preserve the scalar prototype balance while moving future earnings to v1 rules.
  // This setting applies only to data imported from the early rewrite.
  const offset = coins - balanceOf(records);
  if (offset !== 0) {
    records.settings.push({
      key: "habit_prototype_coin_offset",
      value: String(offset),
      updated_at: at
    });
  }
  records.initialized = count > 0 || rewards > 0 || coins !== 0 || claimed > 0;
  return { ok: true, records };
}
