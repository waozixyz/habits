/* Decode the exact flat day rows emitted by the v1 snapshot writer directly
 * from the quoted envelope. Any other spelling belongs to the full JSON
 * reader, including new fields, non-ASCII identifiers and older layouts. */
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <ziran_value.h>

/* Only nonnegative decimal integers with at most 15 digits are accumulated
 * here. Larger safe integers and signed values need the general reader. */
static double decimal(const char **cursor) {
  const char *start = *cursor, *p = start;
  double value = 0;
  if (*p < '0' || *p > '9')
    return -1;
  do {
    value = value * 10 + (*p++ - '0');
    if (p - start > 15)
      return -1;
  } while (*p >= '0' && *p <= '9');
  if (*start == '0' && p - start != 1)
    return -1;
  *cursor = p;
  return value;
}

#define TAKE(literal)                                                          \
  do {                                                                         \
    if (end - p < (int)(sizeof(literal) - 1) ||                                \
        memcmp(p, literal, sizeof(literal) - 1))                               \
      return zxv_undefined();                                                  \
    p += sizeof(literal) - 1;                                                  \
  } while (0)

/* Only skip old wallet entries when every date is a real Gregorian day. */
static int calendar_day(unsigned date) {
  static const unsigned lengths[] = {0,  31, 28, 31, 30, 31, 30,
                                     31, 31, 30, 31, 30, 31};
  unsigned year = date / 10000, month = date / 100 % 100, day = date % 100;
  int leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
  return year && year <= 9999 && month && month <= 12 && day &&
         day <= lengths[month] + (month == 2 && leap);
}

/* Accumulate the weekly check-in totals while the numeric fields are hot.
 * Eight calendar years bound the scratch table independently of row count.
 * A collision only disables the summary, never the ordinary date ranges. */
typedef struct {
  unsigned date, count, weekday;
} DayTotal;

enum { Slots = 8 * 12 * 31 };

static unsigned monday_index(unsigned date) {
  /* Gregorian month offsets, with January and February in the prior year. */
  static const unsigned offset[] = {0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4};
  unsigned month = date / 100 % 100, y = date / 10000 - (month < 3);
  return (y + y / 4 - y / 100 + y / 400 + offset[month - 1] + date % 100 + 6) %
         7;
}

static void flush_week(zx_value weeks, unsigned run, unsigned *week) {
  for (unsigned i = 0; i < 7; i++) {
    zxv_set(weeks, zxv_number(run * 7 + i), zxv_number(week[i]));
    week[i] = 0;
  }
}

static zx_value days(const char *p, const char *end) {
  zx_value rows = zxv_array(), id = zxv_undefined();
  const char *previous = NULL;
  size_t previous_length = 0;
  unsigned count = 0, runs = 0, last = 0;
  int direction = 0, ordered = 1;
  zx_value starts = zxv_array(), weeks = zxv_array(), totals = zxv_array();
  DayTotal slots[Slots] = {0};
  unsigned week[7] = {0};
  int summarize = 1;
  while (p < end) {
    if (count)
      TAKE(",");
    TAKE("{\\\"habit_id\\\":\\\"");
    const char *start = p;
    while (*p >= 32 && *p <= 126 && *p != '\\' && *p != '"')
      p++;
    size_t length = p - start;
    if (!length)
      return zxv_undefined();
    if (length != previous_length || memcmp(previous, start, length)) {
      id = zxv_string_from_utf8(start, (unsigned)length);
      last = 0;
      previous = start;
      previous_length = length;
    }
    TAKE("\\\",\\\"local_date\\\":");
    double date = decimal(&p);
    if (date < 1 || date > 2147483647)
      return zxv_undefined();
    if (ordered) {
      unsigned current = (unsigned)date;
      int step = (current > last) - (current < last);
      if (!calendar_day(current)) {
        ordered = 0;
      } else if (!last || !step || (direction && step != direction)) {
        /* Bound metadata even for fully interleaved guest documents. */
        if (runs >= 64 + count / 8)
          ordered = 0;
        else {
          if (summarize && runs)
            flush_week(weeks, runs - 1, week);
          zxv_set(starts, zxv_number(runs++), zxv_number(count));
        }
        direction = 0;
      } else {
        direction = step;
      }
      last = current;
    }
    TAKE(",\\\"completed\\\":");
    int done = *p == 't';
    if (done) {
      TAKE("true");
    } else {
      TAKE("false");
    }
    TAKE(",\\\"count\\\":");
    double total = decimal(&p);
    if (total < 0 || total > 2147483647)
      return zxv_undefined();
    TAKE(",\\\"session_count\\\":");
    double sessions = decimal(&p);
    if (sessions < 0 || sessions > 2147483647)
      return zxv_undefined();
    TAKE(",\\\"updated_at\\\":");
    double stamp = decimal(&p);
    if (stamp < 0)
      return zxv_undefined();
    double minute = 0;
    if (*p == ',') {
      TAKE(",\\\"completion_minute\\\":");
      minute = decimal(&p);
      if (minute < 0 || minute > 1440)
        return zxv_undefined();
    }
    TAKE("}");
    if (ordered && summarize && (done || total > 0 || sessions > 0)) {
      unsigned d = (unsigned)date;
      unsigned month = d / 10000 % 8 * 12 + d / 100 % 100 - 1;
      DayTotal *slot = &slots[month * 31 + d % 100 - 1];
      if (!slot->date) {
        slot->date = d;
        slot->weekday = monday_index(d);
      }
      if (slot->date != d)
        summarize = 0;
      else {
        slot->count++;
        week[slot->weekday]++;
      }
    }
    zx_value day =
        zxv_record("habit_id", id, "local_date", zxv_number(date), "completed",
                   zxv_boolean(done), "count", zxv_number(total),
                   "session_count", zxv_number(sessions), "updated_at",
                   zxv_number(stamp), "completion_minute", zxv_number(minute));
    zxv_set(rows, zxv_number(count++), day);
  }
  if (ordered && summarize && runs) {
    flush_week(weeks, runs - 1, week);
    unsigned at = 0;
    for (unsigned i = 0; i < Slots; i++) {
      if (!slots[i].count)
        continue;
      zxv_set(totals, zxv_number(at++), zxv_number(slots[i].date));
      zxv_set(totals, zxv_number(at++), zxv_number(slots[i].count));
    }
    return zxv_record("rows", rows, "starts", starts, "weeks", weeks, "totals",
                      totals);
  }
  return zxv_record("rows", rows, "starts", ordered ? starts : zxv_array());
}

/* The caller has already separated and validated the shell. Its prefix can
 * contain arbitrary Unicode, so measure that prefix in the same encoding as
 * the envelope. Only the exact ASCII row spelling consumes one byte per unit.
 * Keep the NUL sentinel for decimal and identifier scans on malformed input. */
zx_value compact_days(zx_value envelope, zx_value prefix, zx_value count) {
  char *before = zxv_utf8(prefix);
  if (!before)
    return zxv_undefined();
  size_t start = strlen(before);
  free(before);
  char *text = zxv_utf8(envelope);
  if (!text)
    return zxv_undefined();
  size_t length = strlen(text);
  double units = zxv_as_number(count);
  zx_value result = zxv_undefined();
  if (start <= length && units >= 0 && units <= length - start &&
      units == (size_t)units) {
    char *end = text + start + (size_t)units;
    *end = 0;
    result = days(text + start, end);
  }
  free(text);
  return result;
}
