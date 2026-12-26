import { print } from "ziran";
import { today } from "ziran/time/time";
import { newHabit, emptyDay } from "../data/defaults";
import { model, readStatus, writeStatus } from "../data/client";
import { routineSteps } from "../host/routine-steps";
import { state } from "../state";
const date = today();
const h = newHabit("water", "Water", 1);
h.counter_enabled = true;
h.counter_target = 0;
h.weekdays = 128;
h.description = "secret";
const row = emptyDay(h.id, date);
row.completed = true;
row.updated_at = 42;
model.value = { ...model.value, habits: [h], days: [row] };
readStatus.value = "ok";
const payload = { op: "read", date, ids: [h.id, "gone"] };
const result = routineSteps(payload);
if (
  !result.includes("done") ||
  !result.includes("missing") ||
  result.includes("secret")
)
  throw result;
writeStatus.value = "pending";
if (routineSteps(payload).includes("done")) throw "pending";
writeStatus.value = "ok";
if (
  !routineSteps({ op: "open", date, id: h.id }).includes("opened") ||
  state.activeDate.value !== date ||
  state.openId.value !== h.id
)
  throw "open";
if (!routineSteps({ op: "catalog", date }).includes("Water")) throw "catalog";
print("PASS routine steps");
