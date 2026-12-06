// Day ordinals are UTC days since 1970-01-01, as returned by today().
export function weekday(day: number): number {
  let shifted = (day + 3) % 7;
  if (shifted < 0) shifted = shifted + 7;
  return shifted;
}

export function lastDayOfMonth(year: number, month: number): number {
  if (month === 2) {
    if (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) return 29;
    return 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

// Returns YYYYMMDD using the proleptic Gregorian calendar.
export function calendarDate(day: number): number {
  const shifted = day + 719468;
  const era = Math.floor(shifted / 146097);
  const dayOfEra = shifted - era * 146097;
  const yearOfEra = Math.floor((dayOfEra - Math.floor(dayOfEra / 1460) + Math.floor(dayOfEra / 36524) - Math.floor(dayOfEra / 146096)) / 365);
  let year = yearOfEra + era * 400;
  const dayOfYear = dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const monthIndex = Math.floor((5 * dayOfYear + 2) / 153);
  const monthDay = dayOfYear - Math.floor((153 * monthIndex + 2) / 5) + 1;
  let month = monthIndex + 3;
  if (month > 12) {
    month -= 12;
    year++;
  }
  return year * 10000 + month * 100 + monthDay;
}

export function containsDay(mask: number, index: number): number {
  let bits = mask;
  let at = index;
  while (at > 0) {
    bits = Math.floor(bits / 2);
    at = at - 1;
  }
  return bits % 2;
}

// Converts a Gregorian YYYYMMDD date to the day ordinal used by the week view.
export function dayOrdinal(date: number): number {
  const month = Math.floor(date / 100) % 100;
  const year = Math.floor(date / 10000) - (month <= 2 ? 1 : 0);
  const era = Math.floor(year / 400);
  const yearOfEra = year - era * 400;
  const monthIndex = month + (month > 2 ? -3 : 9);
  const dayOfYear = Math.floor((153 * monthIndex + 2) / 5) + date % 100 - 1;
  return era * 146097 + yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear - 719468;
}
