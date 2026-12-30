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
