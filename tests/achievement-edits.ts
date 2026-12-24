import { print } from "ziran";
import { emptyDay, newHabit } from "../data/defaults";
import { mergeRecords } from "../data/merge";
import { emptyRecords } from "../data/wire";
import { emptyLinks } from "../links/sessions";
import { createHabitMetrics } from "../habit/achievements";

let records = emptyRecords("start"), links = emptyLinks();
const measure = createHabitMetrics();
const a = newHabit("a", "A", 0), b = newHabit("b", "B", 1);
b.counter_enabled = true;
b.counter_target = 2;
records.habits.push(a, b);
function verify(total: number, days: number, best: number, counters: number) {
  const result = measure(records, links);
  if (JSON.stringify(result) !== JSON.stringify(createHabitMetrics()(records, links)) ||
      result["habit.completed.count"] !== total || result["habit.completed.days"] !== days ||
      result["habit.scheduled.max_days"] !== best || result["habit.counter.count"] !== counters)
    throw JSON.stringify(result);
}
function set(id: string, date: number, count: number) {
  const patch = emptyRecords("patch");
  patch.days.push({ ...emptyDay(id, date), completed: count > 0, count });
  records = mergeRecords(records, patch, "after");
}
verify(0, 0, 0, 0);
set("a", 20261223, 1);
verify(1, 1, 1, 0);
set("b", 20261223, 2);
verify(2, 1, 1, 1);
set("a", 20261224, 1);
verify(3, 2, 2, 1);
verify(3, 2, 2, 1);
set("a", 20261224, 0);
verify(2, 1, 1, 1);
set("b", 20261223, 1);
verify(1, 1, 1, 0);
set("a", 20261223, 0);
set("a", 20261222, 1);
verify(1, 1, 1, 0);
records = { ...records, habits: [a, { ...b, counter_target: 1 }] };
verify(2, 2, 1, 1);
links = emptyLinks();
verify(2, 2, 1, 1);
records = emptyRecords("other");
verify(0, 0, 0, 0);
print("PASS incremental achievements, shared dates, counters, skipped revisions and reset");
