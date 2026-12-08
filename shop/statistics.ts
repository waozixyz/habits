import type { Records } from "../data/records";
import { dayOrdinal } from "../../../../modules/time/calendar";
import { localDate } from "../../../../modules/time/time";

export interface PurchaseStatistics {
  purchase_count: number;
  spent_coins: number;
  week_count: number;
  month_count: number;
  last_date: number;
}

export function purchaseStatistics(
  records: Records,
  id: string,
  date: number,
  at: number
): PurchaseStatistics {
  const result = {
      purchase_count: 0,
      spent_coins: 0,
      week_count: 0,
      month_count: 0,
      last_date: 0
    },
    last = dayOrdinal(date);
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
    }
    if (day > result.last_date) {
      result.last_date = day;
    }
  }
  return result;
}
