import { print } from "ziran";
import { newHabit } from "../data/defaults";
import { begin, check, once, save } from "./devices";

const [store] = begin(["batch"]);
save(store, (rows) => {
  for (let i = 0; i < 201; i++) {
    rows.habits.push(newHabit("h" + i, "Habit " + i, i));
  }
});
check(store.startSync().exchange?.request().writes.length === 0, "read before upload");
once(store, true);
const full = store.startSync().exchange?.request().writes ?? [];
check(full.length === 200, "full batch");
const smaller = store.startSync(true, 7).exchange;
if (!smaller) throw new Error("no smaller batch");
const sent = smaller.request().writes;
check(sent.length === 7 && sent[6].sequence === full[6].sequence, "smaller prefix");
check(smaller.stage("", { version: 8, records: [], cursor: "" }) === "ok", "stage");
let status = smaller.finish();
const deadline = Date.now() + 10000;
while (status === "pending" && Date.now() < deadline) status = smaller.finish();
check(status === "ok", "finish");
const left = store.uploads(300).writes;
check(left.length === 194 && left[0].sequence === full[7].sequence, "only sent rows acknowledged");
print("PASS Habits reduced upload and pending suffix");
