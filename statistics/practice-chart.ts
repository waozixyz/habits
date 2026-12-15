import type { ChartPoint } from "ziran/charts/geometry";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { clockText, dateText } from "ziran/time/time";
import { filled } from "ziran/text/format";
import type { PracticeStatistics, Hold } from "./practices";

// Keep the source with the mark. Several sessions can share a timestamp,
// and the chart sorts and filters independently of the provider's day order.
export interface HoldPoint extends ChartPoint {
  hold: Hold;
}

export function holdPoints(
  value: PracticeStatistics,
  days: number,
  date: number,
  locale: (key: string) => string
): HoldPoint[] {
  const sorted: Hold[] = [],
    last = dayOrdinal(date);
  for (let i = 0; i < value.holds.length; i++) {
    if (sorted.length >= 256) {
      break;
    }
    const hold = value.holds[i];
    if (hold.ago < 0 || hold.ago >= days) {
      continue;
    }
    let at = sorted.length;
    sorted.push(hold);
    while (
      at > 0 &&
      (sorted[at - 1].ago < hold.ago ||
        (sorted[at - 1].ago === hold.ago &&
          (sorted[at - 1].time > hold.time ||
            (sorted[at - 1].time === hold.time && sorted[at - 1].round > hold.round))))
    ) {
      sorted[at] = sorted[at - 1];
      at--;
    }
    sorted[at] = hold;
  }
  const points: HoldPoint[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const hold = sorted[i];
    points.push({
      hold,
      slot: days - 1 - hold.ago,
      value: hold.seconds,
      good: 1,
      label:
        dateText(calendarDate(last - hold.ago)) +
        " · " +
        clockText(Math.floor(hold.time / 60)) +
        " · " +
        filled(locale("round_number_label"), hold.round + 1) +
        " · " +
        filled(locale("results_metric_seconds"), hold.seconds)
    });
  }
  return points;
}

export function bestHold(points: ChartPoint[]): number {
  let best = 1;
  for (let i = 0; i < points.length; i++) {
    best = Math.max(best, points[i].value);
  }
  return best;
}

export function totalHold(points: ChartPoint[]): number {
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    total += points[i].value;
  }
  return total;
}

export function moodAverage(value: number): string {
  return (
    String(Math.floor(value / 100)) +
    "." +
    (value % 100 < 10 ? "0" : "") +
    String(value % 100) +
    "/5"
  );
}
