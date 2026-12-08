// Daily and weekly recurrence use UTC day ordinals.
export function daily(day: number, start: number, every: number): boolean {
  if (day < start || every < 1) {
    return false;
  }
  let elapsed = day - start;
  return elapsed % every === 0;
}

export function weekly(
  day: number,
  start: number,
  every: number,
  weekdays: number
): boolean {
  if (day < start || every < 1) {
    return false;
  }
  const weekdayFromMonday = day + 3;
  const anchorFromMonday = start + 3;
  const dow = 7 + (weekdayFromMonday % 7);
  const startDow = 7 + (anchorFromMonday % 7);
  const elapsed = day - (dow % 7) - start + (startDow % 7);
  if ((elapsed / 7) % every !== 0) {
    return false;
  }
  let place = dow % 7;
  let bits = weekdays;
  while (place > 0) {
    bits = Math.floor(bits / 2);
    place = place - 1;
  }
  return bits % 2 === 1;
}

// Monthly and yearly recurrence use YYYYMMDD for the date and anchor.
export function monthly(date: number, start: number, every: number): boolean {
  if (date < start || every < 1) {
    return false;
  }
  let months =
    (Math.floor(date / 10000) - Math.floor(start / 10000)) * 12 +
    (Math.floor(date / 100) % 100) -
    (Math.floor(start / 100) % 100);
  return months % every === 0;
}

// Selected days past the end of a short month fall on its last day.
export function matchesMonthDay(
  monthDay: number,
  lastDay: number,
  monthDays: number
): boolean {
  let place = monthDay - 1;
  let isLastDay = place + 1 === lastDay;
  let bits = monthDays;
  while (place > 0) {
    bits = Math.floor(bits / 2);
    place = place - 1;
  }
  if (isLastDay) {
    return bits !== 0;
  }
  return bits % 2 === 1;
}

// Call after matching the weekday. Ordinal -1 selects its last occurrence.
export function matchesMonthWeek(
  monthDay: number,
  lastDay: number,
  ordinal: number
): boolean {
  if (ordinal === -1) {
    return monthDay + 7 > lastDay;
  }
  let weekOfMonth = Math.floor((monthDay - 1) / 7) + 1;
  return weekOfMonth === ordinal;
}

export function yearly(
  date: number,
  start: number,
  every: number,
  lastDay: number
): boolean {
  if (date < start || every < 1) {
    return false;
  }
  const year = Math.floor(date / 10000);
  const month = Math.floor(date / 100) % 100;
  if (
    (year - Math.floor(start / 10000)) % every !== 0 ||
    month !== Math.floor(start / 100) % 100
  ) {
    return false;
  }
  const targetDay = start % 100;
  if (targetDay > lastDay) {
    return date % 100 === lastDay;
  }
  return date % 100 === targetDay;
}
