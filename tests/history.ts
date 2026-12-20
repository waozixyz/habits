import { print } from "ziran";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { emptyRecords } from "../data/wire";
import { newHabit, emptyDay } from "../data/defaults";
import { emptyEntry } from "../day/state";
import type { Links } from "../data/records";
import { chronologicalCompletions } from "../history/chronology";

function check(ok: boolean, message: string) {
  if (!ok) throw message;
}
const habit = newHabit("habit", "Habit", 0);
const records = emptyRecords("");
const links: Links = { revision: "", targets: [], days: [] };
function grid() {
  return chronologicalCompletions(records, links, habit, 20260320);
}
check(grid().done.length === 0, "empty history has no generated dates");
records.days.push(emptyDay(habit.id, 20200101));
const deleted = {
  ...emptyEntry(),
  habit_id: habit.id,
  local_date: 20210101,
  started_at: 1,
  deleted_at: 2
};
records.entries.push(deleted);
const future = { ...emptyDay(habit.id, 20270101), completed: true };
records.days.push(future);
check(
  grid().done.length === 0,
  "default, tombstoned and future records excluded"
);
const first = { ...emptyDay(habit.id, 20251231), completed: true };
records.days.push(first);
check(
  grid().first === dayOrdinal(20251231) && grid().done.length === 1,
  "Wednesday single record has no Monday or year padding"
);
records.days.push({ ...emptyDay(habit.id, 20260102), count: 1 });
check(
  grid().done.length === 3 && grid().done[0] && !grid().done[1],
  "year crossing keeps chronological neutral gap and no trailing today padding"
);
records.entries.push({
  ...emptyEntry(),
  habit_id: habit.id,
  local_date: 20260104,
  started_at: 1
});
check(grid().done.length === 5, "running entry extends bounds");
habit.counter_enabled = true;
habit.counter_target = 0;
check(grid().done[0], "recorded avoidance zero counts");
records.days.push({
  ...emptyDay(habit.id, 20200102),
  completed: true,
  deleted_at: 1
});
check(grid().first === dayOrdinal(20251231), "day tombstone excluded");
habit.linked_targets = ["practice/breath"];
links.targets.push({
  app: "practice",
  id: "breath",
  source: 1,
  activity: 1,
  mask: 0,
  name: "Breath",
  name_key: "",
  icon: 0
});
links.days.push({
  app: "other",
  id: "unrelated",
  source: 1,
  activity: 1,
  local_date: 20200101,
  started_at: 1,
  updated_at: 1,
  mood: 0,
  rounds: [],
  details: {
    version: 1,
    duration_seconds: 1,
    repetitions: 0,
    start_seconds: 0,
    end_seconds: 0,
    cycles: 0,
    item: "",
    title: ""
  }
});
check(
  grid().first === dayOrdinal(20251231),
  "unqualified linked session excluded"
);
links.days.push({
  ...links.days[0],
  app: "practice",
  id: "matched",
  local_date: 20260107
});
check(grid().done.length === 8, "matching session extends exact bounds");
links.days.push({ ...links.days[1], id: "future", local_date: 20270101 });
links.days.push({
  ...links.days[1],
  id: "deleted",
  local_date: 20200101,
  deleted_at: 1
});
check(
  grid().first === dayOrdinal(20251231) && grid().done.length === 8,
  "future and tombstoned linked sessions excluded"
);
records.days.push({ ...emptyDay(habit.id, 20240228), completed: true });
const long = grid();
check(
  calendarDate(long.first + 1) === 20240229 &&
    long.done.length === dayOrdinal(20260107) - dayOrdinal(20240228) + 1,
  "multi-year history includes leap day and every intervening date"
);
print(
  "PASS continuous recorded history bounds, gaps, avoidance, entries and links"
);
