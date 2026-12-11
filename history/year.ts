import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import type { DayRecord, HabitRecord, Links, Records } from "../data/records";
import { dayView } from "../habit/day-view";
import { containsTarget, hasLinkedTargets, targetFor } from "../links/targets";

export const firstHistoryYear = 1970;

export function historyYear(date: number): number {
  return Math.floor(date / 10000);
}

export function yearCompletions(
  records: Records,
  links: Links,
  habit: HabitRecord,
  year: number,
  today: number
): { first: number; done: boolean[] } {
  const firstDate = year * 10000 + 101;
  const lastDate = Math.min(year * 10000 + 1231, today);
  if (
    year < firstHistoryYear ||
    year > 9999 ||
    year !== Math.floor(year) ||
    lastDate < firstDate
  ) {
    return { first: 0, done: [] };
  }
  const first = dayOrdinal(firstDate);
  const last = dayOrdinal(lastDate);
  const count = last - first + 1;
  if (!(count >= 1 && count <= 366) || calendarDate(last) !== lastDate) {
    return { first: 0, done: [] };
  }
  const days: (DayRecord | undefined)[] = [];
  const sessions: number[] = [];
  for (let i = 0; i < count; i++) {
    days.push(undefined);
    sessions.push(0);
  }

  function slot(date: number): number {
    if (date < firstDate || date > lastDate) {
      return -1;
    }
    const ordinal = dayOrdinal(date);
    return calendarDate(ordinal) === date ? ordinal - first : -1;
  }

  for (let i = 0; i < records.days.length; i++) {
    const day = records.days[i];
    if (day.habit_id === habit.id) {
      const index = slot(day.local_date);
      if (index >= 0 && days[index] === undefined) {
        days[index] = day;
      }
    }
  }
  if (hasLinkedTargets(habit)) {
    for (let i = 0; i < links.days.length; i++) {
      const day = links.days[i];
      const index = slot(day.local_date);
      if (index >= 0) {
        const target = targetFor(links, day);
        if (target !== undefined && containsTarget(habit, target)) {
          sessions[index]++;
        }
      }
    }
  }
  const done: boolean[] = [];
  for (let i = 0; i < count; i++) {
    done.push(dayView(habit, days[i], sessions[i]).complete);
  }
  return { first, done };
}
