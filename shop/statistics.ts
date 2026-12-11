import type { Records } from "../data/records";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { localDate } from "ziran/time/time";

export interface PurchaseStatistics {
  purchase_count: number;
  spent_coins: number;
  week_count: number;
  month_count: number;
  last_date: number;
  daily_purchases: number[];
  daily_coins: number[];
}

export function purchaseStatistics(
  records: Records,
  id: string,
  date: number,
  at: number
): PurchaseStatistics {
  const result: PurchaseStatistics = {
    purchase_count: 0,
    spent_coins: 0,
    week_count: 0,
    month_count: 0,
    last_date: 0,
    daily_purchases: [],
    daily_coins: []
  };
  const last = dayOrdinal(date);
  if (id === "") {
    for (let i = 0; i < 30; i++) {
      result.daily_purchases.push(0);
      result.daily_coins.push(0);
    }
  }
  for (let i = 0; i < records.wallet.length; i++) {
    const row = records.wallet[i];
    if (
      row.deleted_at !== 0 ||
      row.kind !== 1 ||
      row.at > at ||
      (id !== "" && row.reward_id !== id)
    ) {
      continue;
    }
    const day = row.local_date || localDate(row.at),
      ordinal = dayOrdinal(day);
    result.purchase_count++;
    result.spent_coins += row.coins;
    if (ordinal >= last - 6) {
      result.week_count++;
    }
    if (ordinal >= last - 29) {
      result.month_count++;
      const slot = ordinal - last + 29;
      if (id === "" && slot < 30 && calendarDate(ordinal) === day) {
        result.daily_purchases[slot]++;
        result.daily_coins[slot] += row.coins;
      }
    }
    if (day > result.last_date) {
      result.last_date = day;
    }
  }
  return result;
}
