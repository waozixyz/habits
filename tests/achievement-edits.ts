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
links = emptyLinks();
set("a", 20261222, 0);
set("a", 20261221, 1);
set("a", 20261224, 1);
verify(2, 2, 2, 0);
for (let i = 0; i < 37; i++) set("a", 20261224, i % 2);
verify(1, 1, 1, 0);
records = { ...records, habits: [a, { ...b, counter_target: 1 }] };
verify(2, 2, 1, 1);
links = emptyLinks();
verify(2, 2, 1, 1);
records = emptyRecords("other");
verify(0, 0, 0, 0);
records.habits.push({ ...a, linked_targets: ["practice/breath"] });
links = emptyLinks();
links.targets.push({ app: "practice", id: "breath", source: 1, activity: 1,
  mask: 0, name: "Breath", name_key: "", icon: 0 });
links.days.push({ app: "practice", id: "session", source: 1, activity: 1,
  local_date: 20261224, started_at: 1, updated_at: 1, mood: 0, rounds: [],
  details: { version: 1, duration_seconds: 1, repetitions: 0, start_seconds: 0,
    end_seconds: 0, cycles: 0, item: "", title: "" } });
verify(1, 1, 1, 0);
set("a", 20261224, 1);
verify(1, 1, 1, 0);
set("a", 20261224, 0);
verify(1, 1, 1, 0);
links = emptyLinks();
verify(0, 0, 0, 0);
print("PASS incremental achievements, shared dates, counters, skipped revisions and reset");
