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

static zx_value days(zx_value read, zx_value allocate, char **buffer) {
  const char *p = NULL, *end = NULL;
  zx_value page = zxv_undefined(), ids = zxv_array();
  unsigned owner = 0;
  int packed = zxv_truth(allocate);
  zx_value rows = zxv_array(), id = zxv_undefined();
  const char *previous = NULL;
  size_t previous_length = 0;
  unsigned count = 0, runs = 0, last = 0;
  int direction = 0, ordered = 1;
  zx_value starts = zxv_array(), weeks = zxv_array(), totals = zxv_array();
  DayTotal slots[Slots] = {0};
  unsigned week[7] = {0};
  int summarize = 1;
  for (;;) {
    if (p == end) {
      free(*buffer);
      *buffer = NULL;
      previous = NULL;
      previous_length = 0;
      zx_value chunk = zxv_call0(read);
      if (!zxv_is_string(chunk))
        break;
      *buffer = zxv_utf8(chunk);
      if (!*buffer || strlen(*buffer) != zxv_length(chunk))
        return zxv_undefined();
      p = *buffer;
      end = p + (size_t)zxv_length(chunk);
    }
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
      zx_value next = zxv_string_from_utf8(start, (unsigned)length);
      if (!zxv_equal(next, id)) {
        id = next;
        last = 0;
        if (packed)
          zxv_set(ids, zxv_number(owner++), id);
      }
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
    if (packed) {
      /* Keep the full 15-digit timestamp in two exact integer words. */
      if (!(count % 2048))
        page = zxv_call0(allocate);
      unsigned at = (count % 2048) * 7;
      unsigned high = (unsigned)(stamp / 1000000000.0);
      zxv_set(page, zxv_number(at), zxv_number(owner - 1));
      zxv_set(page, zxv_number(at + 1), zxv_number(date));
      zxv_set(page, zxv_number(at + 2), zxv_number(total));
      zxv_set(page, zxv_number(at + 3), zxv_number(sessions));
      zxv_set(page, zxv_number(at + 4), zxv_number(high));
      zxv_set(page, zxv_number(at + 5),
              zxv_number(stamp - high * 1000000000.0));
      zxv_set(page, zxv_number(at + 6), zxv_number(minute * 2 + done));
      zxv_set(rows, zxv_number(count), zxv_number(count));
    } else {
      zx_value day = zxv_record(
          "habit_id", id, "local_date", zxv_number(date), "completed",
          zxv_boolean(done), "count", zxv_number(total), "session_count",
          zxv_number(sessions), "updated_at", zxv_number(stamp),
          "completion_minute", zxv_number(minute));
      zxv_set(rows, zxv_number(count), day);
    }
    count++;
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
    return zxv_record("ids", ids, "rows", rows, "starts", starts, "weeks",
                      weeks, "totals", totals);
  }
  return zxv_record("ids", ids, "rows", rows, "starts",
                    ordered ? starts : zxv_array());
}

/* Chunks end between complete rows. Keep a NUL sentinel for scans and free
 * the current conversion even when validation stops in the middle of a row. */
zx_value compact_days(zx_value read, zx_value allocate) {
  char *buffer = NULL;
  zx_value result = days(read, allocate, &buffer);
  free(buffer);
  return result;
}
