import { calendarDate, dayOrdinal } from "../../../../modules/time/calendar";

// Habits history follows the original Unix epoch and 100-year lookback limits.
export function dateAgo(date: number, offset: number): number {
  if (
    date < 19700101 ||
    date > 99991231 ||
    date !== Math.floor(date) ||
    offset < 0 ||
    offset > 36500 ||
    offset !== Math.floor(offset)
  ) {
    return 0;
  }
  const ordinal = dayOrdinal(date);
  if (calendarDate(ordinal) !== date || ordinal < offset) {
    return 0;
  }
  return calendarDate(ordinal - offset);
}
