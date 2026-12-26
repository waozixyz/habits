import { print } from "ziran";
import { monotonicMilliseconds } from "ziran/time/time";
import { emptyDay, newHabit } from "../data/defaults";
import { mergeRecords } from "../data/merge";
import { emptyRecords } from "../data/wire";
import { createHabitMetrics } from "../habit/achievements";
import { dateAgo } from "../habit/date";
import { emptyLinks } from "../links/sessions";

// The two-second award check in Breeze runs on the same thread as user input.
// Compare an edit with a fresh recount of exactly the same immutable snapshot.
for (const size of [60, 200]) {
  const records = emptyRecords("seed"), links = emptyLinks();
  for (let i = 0; i < size; i++) records.habits.push(newHabit(String(i), "Test", i));
  for (let d = 1; d <= 730; d++) {
    const date = dateAgo(20261224, d);
    for (let i = 0; i < size; i++) {
      if ((i + d) % 5 < 3) records.days.push({ ...emptyDay(String(i), date), completed: true });
    }
  }
  const measure = createHabitMetrics();
  const before = measure(records, links);
  const patch = emptyRecords("edit");
  patch.days.push({ ...emptyDay("0", 20261224), completed: true });
  const next = mergeRecords(records, patch, "after");
  const start = monotonicMilliseconds();
  const edited = measure(next, emptyLinks());
  const split = monotonicMilliseconds();
  const counted = createHabitMetrics()(next, links);
  const end = monotonicMilliseconds();
  if (JSON.stringify(edited) !== JSON.stringify(counted) ||
      edited["habit.completed.count"] !== before["habit.completed.count"] + 1)
    throw "Award recount differs";
  print(JSON.stringify({ size, days: records.days.length, editMs: split - start, recountMs: end - split }));
}
