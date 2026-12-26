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

static zx_value days(const char *p, const char *end) {
  zx_value rows = zxv_array(), id = zxv_undefined();
  const char *previous = NULL;
  size_t previous_length = 0;
  unsigned count = 0, runs = 0, last = 0;
  int direction = 0, ordered = 1;
  zx_value starts = zxv_array();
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
        else
          zxv_set(starts, zxv_number(runs++), zxv_number(count));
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
    zx_value day =
        zxv_record("habit_id", id, "local_date", zxv_number(date), "completed",
                   zxv_boolean(done), "count", zxv_number(total),
                   "session_count", zxv_number(sessions), "updated_at",
                   zxv_number(stamp), "completion_minute", zxv_number(minute));
    zxv_set(rows, zxv_number(count++), day);
  }
  return zxv_record("rows", rows, "starts", ordered ? starts : zxv_array());
}

zx_value compact_days(zx_value body) {
  char *text = zxv_utf8(body);
  if (!text)
    return zxv_undefined();
  size_t length = strlen(text);
  zx_value result =
      length == zxv_length(body) ? days(text, text + length) : zxv_undefined();
  free(text);
  return result;
}
