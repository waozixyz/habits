import { byteLength } from "../../../../../modules/text/utf8";
import { validFormula, normalize } from "../../habit/schedules";
import type { Schedule } from "../records";

const repeatNames = ["daily", "weekly", "monthly", "yearly", "formula", "none"];

function scheduleNumber(text: string): number {
  let value = 0,
    at = text.charAt(0) === "-" ? 1 : 0;
  while (at < text.length && at < 11) {
    const digit = text.charCodeAt(at) - 48;
    if (digit < 0 || digit > 9) {
      break;
    }
    value = value * 10 + digit;
    at++;
  }
  return Math.min(value, 2147483647) * (text.charAt(0) === "-" ? -1 : 1);
}

export function decodeSchedules(text: string): Schedule[] {
  const rows: Schedule[] = [];
  let at = 0;
  while (at < text.length && rows.length < 16) {
    let end = text.indexOf("\n", at);
    if (end < 0) {
      end = text.length;
    }
    const line = text.slice(at, end),
      rule: Schedule = {
        from: 0,
        repeat: 0,
        every: 0,
        start: 0,
        weekdays: 0,
        month_days: 0,
        last_day: 0,
        week_of_month: 0,
        formula: ""
      };
    at = end + 1;
    let field = 0;
    while (field < line.length) {
      const equals = line.indexOf("=", field);
      if (equals < 0) {
        break;
      }
      const key = line.slice(field, equals);
      let stop = key === "formula" ? line.length : line.indexOf(";", equals + 1);
      if (stop < 0) {
        stop = line.length;
      }
      const value = line.slice(equals + 1, stop);
      field = stop + 1;
      if (key === "repeat") {
        rule.repeat = 0;
        for (let i = 0; i < repeatNames.length; i++) {
          if (value === repeatNames[i]) {
            rule.repeat = i + 1;
          }
        }
      } else if (key === "formula") {
        let valid = byteLength(value) < 120;
        for (let i = 0; i < value.length; i++) {
          if (value.charCodeAt(i) < 32) {
            valid = false;
          }
        }
        if (valid) {
          rule.formula = value;
        }
      } else if (
        key === "from" ||
        key === "every" ||
        key === "start" ||
        key === "weekdays" ||
        key === "month_days" ||
        key === "last_day" ||
        key === "week_of_month"
      ) {
        rule[key] = scheduleNumber(value);
      }
    }
    if (rule.repeat === 0) {
      continue;
    }
    normalize(rule, 0);
    if (
      (rule.repeat === 5 && !validFormula(rule.formula)) ||
      (rows.length && rule.from <= rows[rows.length - 1].from)
    ) {
      continue;
    }
    rows.push(rule);
  }
  return rows;
}
// The original schedule column is a line-oriented string, not a JSON array.
export function encodeSchedules(schedules: Schedule[]): string | undefined {
  if (schedules.length > 16) {
    return undefined;
  }
  let text = "";
  for (let i = 0; i < schedules.length; i++) {
    const rule = schedules[i];
    if (
      rule.repeat < 1 ||
      rule.repeat > 6 ||
      (i > 0 && rule.from <= schedules[i - 1].from) ||
      byteLength(rule.formula) >= 120 ||
      (rule.repeat === 5 && !validFormula(rule.formula))
    ) {
      return undefined;
    }
    for (let j = 0; j < rule.formula.length; j++) {
      if (rule.formula.charCodeAt(j) < 32) {
        return undefined;
      }
    }
    text +=
      (i === 0 ? "" : "\n") +
      "from=" +
      String(rule.from) +
      ";repeat=" +
      repeatNames[rule.repeat - 1] +
      ";every=" +
      String(rule.every) +
      ";start=" +
      String(rule.start) +
      ";weekdays=" +
      String(rule.weekdays) +
      ";month_days=" +
      String(rule.month_days) +
      ";last_day=" +
      String(rule.last_day) +
      ";week_of_month=" +
      String(rule.week_of_month) +
      ";formula=" +
      rule.formula;
  }
  return byteLength(text) <= 4096 ? text : undefined;
}
