import { rememberRuns } from "../data/day-runs";
import { print } from "ziran";
import { emptyDay, newHabit } from "../data/defaults";
import { emptyRecords } from "../data/wire";
import { recentActivity } from "../shop/activity";

const records = emptyRecords("shop");
const first = { ...newHabit("a", "First", 0), coins_from: 20260101 };
records.habits.push(
  { ...first, name: "Deleted", deleted_at: 1 },
  first,
  { ...first, name: "Duplicate" },
  { ...first, id: "b", name: "Second" }
);
for (const id of ["a", "unknown", "b"]) {
  records.days.push({ ...emptyDay(id, 20260102), completed: true, count: 1, updated_at: 15 });
}
const rows = recentActivity(records);
if (rows.length !== 2 || rows[0].name !== "First" || rows[1].name !== "Second" ||
    recentActivity(records, 1)[0].name !== "First") throw "Wrong shop activity";
print("PASS activity ownership, deleted and duplicate IDs, ties and page limit");
records.days.push({ ...emptyDay("a", 20251226), completed: true, updated_at: 1767355200 });
records.days.push({ ...emptyDay("a", 20251227), completed: true, updated_at: 1767355200 });
records.days.push({ ...emptyDay("a", 20260101), completed: true, updated_at: 15 });
records.days.push({ ...emptyDay("a", 20251201), completed: true, updated_at: 15 });
const expected = JSON.stringify(recentActivity(records, 10));
rememberRuns(records.days, [0, 1, 2, 3, 5]);
if (JSON.stringify(recentActivity(records, 10)) !== expected) throw "Indexed earnings differ";
print("PASS mixed ascending and descending runs preserve shop activity and ties");
