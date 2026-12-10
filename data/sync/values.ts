import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import { parseUtc } from "ziran/time/utc";

// Match the scalar conversions used by the original SQLite sync statements.
export function number(value: unknown, initial: number): number {
  if (value === undefined || value === null) {
    return initial;
  }
  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }
  if (typeof value === "number") {
    return Math.trunc(value);
  }
  if (typeof value !== "string") {
    return 0;
  }
  let at = 0,
    result = 0,
    negative = false;
  while (at < value.length && value.charCodeAt(at) <= 32) {
    at++;
  }
  if (value.charAt(at) === "-" || value.charAt(at) === "+") {
    negative = value.charAt(at) === "-";
    at++;
  }
  while (at < value.length) {
    const digit = value.charCodeAt(at) - 48;
    if (digit < 0 || digit > 9) {
      break;
    }
    result = result * 10 + digit;
    at++;
  }
  return negative ? -result : result;
}

export function text(value: unknown, initial: string): string {
  if (value === undefined || value === null) {
    return initial;
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "boolean") {
    return value ? "1" : "0";
  }
  return typeof value === "number" ? String(value) : JSON.stringify(value);
}

export function timestamp(value: unknown, invalid = 0): number {
  if (typeof value !== "string") {
    return invalid;
  }
  const milliseconds = parseUtc(value.slice(0, 19) + "Z");
  if (milliseconds !== milliseconds) {
    return invalid;
  }
  let at = 19,
    fraction = 0,
    digits = 0,
    offset = 0;
  if (value.charAt(at) === ".") {
    at++;
    while (at < value.length) {
      const digit = value.charCodeAt(at) - 48;
      if (digit < 0 || digit > 9) {
        break;
      }
      if (digits < 4) {
        fraction = fraction * 10 + digit;
      }
      digits++;
      at++;
    }
    if (digits === 0) {
      return invalid;
    }
    while (digits < 4) {
      fraction *= 10;
      digits++;
    }
  }
  if (value.charAt(at) === "Z" && at === value.length - 1) {
    offset = 0;
  } else {
    const sign = value.charAt(at);
    if (
      (sign !== "+" && sign !== "-") ||
      value.length - at !== 6 ||
      value.charAt(at + 3) !== ":"
    ) {
      return invalid;
    }
    let time = 0;
    for (let i = at + 1; i < value.length; i++) {
      if (i === at + 3) {
        continue;
      }
      const digit = value.charCodeAt(i) - 48;
      if (digit < 0 || digit > 9) {
        return invalid;
      }
      time = time * 10 + digit;
    }
    const hours = Math.floor(time / 100),
      minutes = time % 100;
    if (hours > 14 || minutes > 59) {
      return invalid;
    }
    offset = (hours * 60 + minutes) * 60000 * (sign === "-" ? -1 : 1);
  }
  // SQLite rounds peer fractions to milliseconds before extracting seconds.
  return Math.floor((milliseconds + Math.floor((fraction + 5) / 10) - offset) / 1000);
}

export function objects(value: string): Record<string, unknown>[] {
  const parsed = parseJson(value),
    rows: Record<string, unknown>[] = [];
  if (!parsed.ok) {
    return rows;
  }
  if (Array.isArray(parsed.value)) {
    for (let i = 0; i < parsed.value.length; i++) {
      if (isObject(parsed.value[i])) {
        rows.push(parsed.value[i]);
      }
    }
  } else if (isObject(parsed.value)) {
    const keys = Object.keys(parsed.value);
    for (let i = 0; i < keys.length; i++) {
      if (isObject(parsed.value[keys[i]])) {
        rows.push(parsed.value[keys[i]] as Record<string, unknown>);
      }
    }
  }
  return rows;
}
