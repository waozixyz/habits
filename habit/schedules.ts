import type { HabitRecord, Schedule, DayRecord } from "../data/records";
import { evaluate } from "ziran/formula/integer";
import { byteLength } from "ziran/text/utf8";
import { calendarDate, dayOrdinal, weekday, lastDayOfMonth } from "ziran/time/calendar";

export function fromWeekdays(weekdays: number): Schedule {
  const off = (weekdays & 128) !== 0;
  return {
    from: 0,
    repeat: off ? 6 : 2,
    every: 1,
    start: 0,
    weekdays: off ? 0 : weekdays & 127 || 127,
    month_days: 0,
    last_day: 0,
    week_of_month: 0,
    formula: ""
  };
}

export function currentSchedule(habit: HabitRecord): Schedule {
  return habit.schedules.length
    ? habit.schedules[habit.schedules.length - 1]
    : fromWeekdays(habit.weekdays);
}

export function formulaValues(date: number, start: number): Record<string, number> {
  const ordinal = dayOrdinal(date),
    anchor = dayOrdinal(start),
    year = Math.floor(date / 10000),
    month = Math.floor(date / 100) % 100,
    day = date % 100;
  return {
    days: ordinal - anchor,
    weeks: Math.floor((ordinal - weekday(ordinal) - anchor + weekday(anchor)) / 7),
    months:
      (year - Math.floor(start / 10000)) * 12 + month - (Math.floor(start / 100) % 100),
    years: year - Math.floor(start / 10000),
    weekday: weekday(ordinal) + 1,
    day,
    month,
    year,
    yearday: ordinal - dayOrdinal(year * 10000 + 101) + 1,
    daysleft: lastDayOfMonth(year, month) - day,
    nth: Math.floor((day - 1) / 7) + 1
  };
}

// The original 120-byte formula buffer reserves one byte for its terminator.
export const formulaMaxBytes = 119;

function validFormulaText(text: string): boolean {
  if (text.length > formulaMaxBytes || byteLength(text) > formulaMaxBytes) {
    return false;
  }
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) < 32) {
      return false;
    }
  }
  return true;
}

export function validFormula(text: string): boolean {
  return (
    validFormulaText(text) &&
    evaluate(text, formulaValues(19700105, 19700105), 1000000000).ok
  );
}

export function validScheduleDate(date: number): boolean {
  return (
    date >= 10101 &&
    date <= 99991231 &&
    Math.floor(date) === date &&
    calendarDate(dayOrdinal(date)) === date
  );
}

export function matches(rule: Schedule, date: number): boolean {
  if (rule.repeat === 6 || !validScheduleDate(date)) {
    return false;
  }
  const hasStart = validScheduleDate(rule.start),
    start = hasStart ? rule.start : 19700105;
  if (hasStart && date < start) {
    return false;
  }
  const every = Math.max(1, rule.every);
  if (every === 1 && rule.repeat === 2) {
    return (rule.weekdays & (1 << weekday(dayOrdinal(date)))) !== 0;
  }
  if (every === 1 && rule.repeat === 1) {
    return true;
  }
  const values = formulaValues(date, start),
    day = date % 100;
  if (rule.repeat === 2) {
    return (
      values.weeks % every === 0 && (rule.weekdays & (1 << (values.weekday - 1))) !== 0
    );
  }
  if (rule.repeat === 3) {
    if (values.months % every !== 0) {
      return false;
    }
    if (rule.week_of_month !== 0) {
      return (
        (rule.weekdays & (1 << (values.weekday - 1))) !== 0 &&
        (rule.week_of_month < 0
          ? values.daysleft < 7
          : values.nth === rule.week_of_month)
      );
    }
    if ((rule.month_days & (1 << (day - 1))) !== 0) {
      return true;
    }
    if (values.daysleft !== 0) {
      return false;
    }
    if (rule.last_day !== 0) {
      return true;
    }
    for (let later = day + 1; later <= 31; later++) {
      if ((rule.month_days & (1 << (later - 1))) !== 0) {
        return true;
      }
    }
    return false;
  }
  if (rule.repeat === 4) {
    return (
      values.years % every === 0 &&
      values.month === Math.floor(start / 100) % 100 &&
      (day === start % 100 || (values.daysleft === 0 && start % 100 > day))
    );
  }
  if (rule.repeat === 5) {
    if (!validFormulaText(rule.formula)) {
      return false;
    }
    const result = evaluate(rule.formula, values, 1000000000);
    return result.ok && result.value !== 0;
  }
  return values.days % every === 0;
}

export function planned(habit: HabitRecord, date: number): boolean {
  if (habit.deactivated) {
    return false;
  }
  return scheduled(habit, date);
}

// Overview statistics ask about the same month for every habit. Check the
// full date on every hit because two months can share a day number.
const checkedDates: number[] = [];
const weekdayBits: number[] = [];
function weekdayBit(date: number): number {
  const slot = (date % 100) & 31;
  if (checkedDates[slot] !== date) {
    weekdayBits[slot] = validScheduleDate(date) ? 1 << weekday(dayOrdinal(date)) : 0;
    checkedDates[slot] = date;
  }
  return weekdayBits[slot];
}

export function scheduled(habit: HabitRecord, date: number): boolean {
  if (!habit.schedules.length) {
    const mask = habit.weekdays;
    return (mask & 128) === 0 && (((mask & 127) || 127) & weekdayBit(date)) !== 0;
  }
  let rule = habit.schedules[0];
  for (let i = 1; i < habit.schedules.length; i++) {
    if (habit.schedules[i].from <= date) {
      rule = habit.schedules[i];
    }
  }
  if (rule.repeat === 2 && rule.every === 1 && rule.start === 0) {
    return (rule.weekdays & weekdayBit(date)) !== 0;
  }
  return matches(rule, date);
}

function same(a: Schedule, b: Schedule): boolean {
  return (
    a.repeat === b.repeat &&
    a.every === b.every &&
    a.start === b.start &&
    a.weekdays === b.weekdays &&
    a.month_days === b.month_days &&
    a.last_day === b.last_day &&
    a.week_of_month === b.week_of_month &&
    a.formula === b.formula
  );
}

export function normalize(rule: Schedule, date: number) {
  if (rule.repeat < 1 || rule.repeat > 6) {
    rule.repeat = 1;
  }
  rule.every = Math.max(1, Math.min(999, rule.every));
  if (rule.start !== 0 && !validScheduleDate(rule.start)) {
    rule.start = 0;
  }
  if (
    rule.start === 0 &&
    validScheduleDate(date) &&
    (rule.every > 1 || rule.repeat === 4 || rule.repeat === 5)
  ) {
    rule.start = date;
  }
  rule.weekdays &= 127;
  rule.month_days &= 2147483647;
  rule.last_day = rule.last_day !== 0 ? 1 : 0;
  if (rule.week_of_month < -1 || rule.week_of_month > 5) {
    rule.week_of_month = 0;
  }
  let anchor = rule.start || date;
  if (!validScheduleDate(anchor)) {
    anchor = 19700105;
  }
  if (
    (rule.repeat === 2 || (rule.repeat === 3 && rule.week_of_month !== 0)) &&
    rule.weekdays === 0
  ) {
    rule.weekdays = 1 << weekday(dayOrdinal(anchor));
  }
  if (
    rule.repeat === 3 &&
    rule.week_of_month === 0 &&
    rule.month_days === 0 &&
    rule.last_day === 0
  ) {
    rule.month_days = 1 << ((anchor % 100) - 1);
  }
}
// Stable English wire descriptions are also read by the original change history.
export function describe(rule: Schedule): string {
  const dayNames = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
    ordinals = ["first", "second", "third", "fourth", "fifth"];
  let days = "",
    monthDays = "";
  for (let i = 0; i < 7; i++) {
    if (rule.weekdays & (1 << i)) {
      days += (days ? "," : "") + dayNames[i];
    }
  }
  for (let i = 1; i <= 31; i++) {
    if (rule.month_days & (1 << (i - 1))) {
      monthDays += (monthDays ? "," : "") + String(i);
    }
  }
  if (rule.last_day) {
    monthDays += (monthDays ? "," : "") + "last";
  }
  const unit =
    rule.repeat === 2
      ? "week"
      : rule.repeat === 3
        ? "month"
        : rule.repeat === 4
          ? "year"
          : "day";
  let text = "every " + (rule.every > 1 ? String(rule.every) + " " + unit + "s" : unit);
  if (rule.repeat === 6) {
    text = "no set days";
  } else if (rule.repeat === 2) {
    text =
      rule.every <= 1 && (rule.weekdays & 127) === 127
        ? "every day"
        : text + " on " + days;
  } else if (rule.repeat === 3) {
    text +=
      rule.week_of_month !== 0
        ? " on the " +
          (rule.week_of_month < 0 ? "last" : ordinals[rule.week_of_month - 1]) +
          " " +
          days
        : " on day " + monthDays;
  } else if (rule.repeat === 5) {
    text = "days where " + rule.formula;
  }
  if (rule.repeat !== 6 && rule.start !== 0) {
    const month = Math.floor(rule.start / 100) % 100,
      day = rule.start % 100;
    text +=
      " from " +
      String(Math.floor(rule.start / 10000)) +
      (month < 10 ? "-0" : "-") +
      String(month) +
      (day < 10 ? "-0" : "-") +
      String(day);
  }
  return text;
}

export function setSchedule(
  habit: HabitRecord,
  chosen: Schedule,
  date: number,
  days: DayRecord[],
  fresh: boolean
): boolean {
  const rule = JSON.parse(JSON.stringify(chosen)) as Schedule;
  normalize(rule, date);
  if (rule.repeat === 5 && !validFormula(rule.formula)) {
    return false;
  }
  rule.from = 0;
  let history = habit.sync_activity !== 0;
  for (let i = 0; i < days.length; i++) {
    if (
      days[i].habit_id === habit.id &&
      days[i].local_date < date &&
      (days[i].completed || days[i].count > 0 || days[i].session_count > 0)
    ) {
      history = true;
    }
  }
  const current = currentSchedule(habit);
  if (!fresh && same(current, rule) && (history || habit.schedules.length <= 1)) {
    return true;
  }
  habit.weekdays =
    rule.repeat === 6
      ? 128
      : rule.repeat === 2 && rule.every <= 1 && rule.weekdays !== 127
        ? rule.weekdays
        : 0;
  if (fresh || !history) {
    habit.schedules = [rule];
    return true;
  }
  if (!habit.schedules.length) {
    habit.schedules.push(current);
  }
  rule.from = date;
  const last = habit.schedules.length - 1;
  if (last > 0 && habit.schedules[last].from >= date) {
    habit.schedules[last] = rule;
    if (same(habit.schedules[last - 1], rule)) {
      const retained: Schedule[] = [];
      for (let i = 0; i < last; i++) {
        retained.push(habit.schedules[i]);
      }
      habit.schedules = retained;
    }
    return true;
  }
  if (habit.schedules.length >= 16) {
    const trimmed: Schedule[] = [];
    for (let i = 1; i < habit.schedules.length; i++) {
      trimmed.push(habit.schedules[i]);
    }
    habit.schedules = trimmed;
  }
  habit.schedules.push(rule);
  return true;
}
