import { print } from "ziran";
import { today } from "ziran/time/time";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { model } from "../data/client";
import { newHabit, emptyDay } from "../data/defaults";
import { emptyRecords } from "../data/wire";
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
