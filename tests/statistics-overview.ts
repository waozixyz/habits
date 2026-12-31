import { mergeRecords } from "../data/merge";
import { rememberRuns } from "../data/day-runs";
import { print } from "ziran";
import { clockText, dateText, today } from "ziran/time/time";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { model } from "../data/client";
import { newHabit, emptyDay } from "../data/defaults";
import { emptyRecords } from "../data/wire";
import { scheduled } from "../habit/schedules";
import { statistics } from "../statistics/state";

const records = emptyRecords("overview");
for (const id of ["first", "second", "empty", "inactive"]) {
  records.habits.push({ ...newHabit(id, id, records.habits.length), deactivated: id === "inactive" });
}
const date = today();
for (const id of ["first", "second", "inactive", "unknown"]) {
  records.days.push({ ...emptyDay(id, date), completed: true, count: 1, completion_minute: 600 });
}
records.days.push(emptyDay("first", date));
records.days.push({ ...emptyDay("second", calendarDate(dayOrdinal(date) - 29)), completed: true, count: 1, completion_minute: 120 });
model.value = records;
const result = statistics();
const c = result.completion;
if (result.habitCount !== 3 || c.done !== 3 || c.daily[0] !== 1 || c.daily[29] !== 2 ||
    c.hourTotal !== 3 || c.hours[9] !== 2 || c.hours[1] !== 1) throw "Incorrect overview totals";
print("PASS mixed habit histories, empty, inactive, unknown and duplicate dates");
for (const trend of result.trends) {
  if (trend.points.length !== 30) throw "Missing count trend days";
  for (let slot = 0; slot < 30; slot++) {
    const point = trend.points[slot];
    const label = dateText(calendarDate(dayOrdinal(date) - 29 + slot)) + " · " + clockText(0) + " · " + String(point.value);
    if (point.label !== label || point.x !== slot * 86400 / (30 * 86400 - 1)) throw "Incorrect count trend";
  }
}
if (result.trends.length !== 3) throw "Missing habit trend";
const monday = { ...newHabit("monday", "Monday", 0), weekdays: 1, schedules: [] };
for (let pass = 0; pass < 2; pass++) {
  if (!scheduled(monday, 20260105) || scheduled(monday, 20260205) || scheduled(monday, 20260230)) {
    throw "Weekday reused across dates";
  }
}
print("PASS per-day count labels and weekday cache across months");
records.days.push({...emptyDay("second", calendarDate(dayOrdinal(date) - 30)), completed: true, count: 1});
rememberRuns(records.days, [0, 1, 2, 3, 4, 5]);
model.value = { ...records };
if (JSON.stringify(statistics().completion) !== JSON.stringify(c)) throw "Indexed overview differs";
print("PASS indexed overview preserves 30-day boundary and duplicates");
const patch = emptyRecords("overview");
patch.days.push({ ...emptyDay("empty", date), completed: true, count: 1 });
const added = mergeRecords(records, patch, "1");
model.value = added;
if (statistics().completion.done !== 4) throw "Missing appended day";
patch.days[0] = emptyDay("first", date);
model.value = mergeRecords(added, patch, "2");
if (statistics().completion.done !== 3) throw "Missing replaced day";
print("PASS indexed overview after insert and replacement");
