import { print } from "ziran";
import { copyObject } from "ziran/json/json";
import type { EntryRecord } from "../data/records";
import {
  begin,
  counts,
  date,
  dayOf,
  equal,
  check,
  habit,
  olderCount,
  once,
  open,
  save,
  step,
  sync,
  tick
} from "./devices";
import type { Store } from "./devices";

function counters() {
  let [a, b, c] = begin(["a", "b", "c"]);
  habit(a, "water", (row) => {
    row.counter_enabled = true;
    row.counter_target = 8;
  });
  habit(a, "walk", () => {});
  sync([a, b, c, a]);
  step(a, "water", 1);
  sync([a, b, c]);
  step(a, "water", 1);
  step(a, "water", 1);
  step(b, "water", 1);
  sync([a, b, a, b, c]);
  equal(counts([a, b, c], "water"), "4 4 4", "counts of two devices add up");
  step(a, "water", 1);
  step(b, "water", -1);
  sync([b, a, b, a, c]);
  equal(counts([a, b, c], "water"), "4 4 4", "one more here, one less there");
  sync([a, b, c, a, b, c]);
  equal(counts([a, b, c], "water"), "4 4 4", "more syncs change nothing");

  // The server took the upload, but the answer never came.
  step(a, "water", 1);
  once(a, false);
  a = open("a");
  once(a, true);
  once(a, false);
  a = open("a");
  step(b, "water", 1);
  sync([b, a, b, a, c]);
  equal(counts([a, b, c], "water"), "6 6 6", "an upload without an answer counts once");

  // C is away, writes, comes back and overwrites nothing it hasn't seen.
  step(a, "water", 1);
  sync([a]);
  step(c, "water", 1);
  c = open("c");
  sync([c]);
  equal(counts([c], "water"), "8", "a device looks before it sends");
  sync([b, a, b, c]);
  equal(counts([a, b, c], "water"), "8 8 8", "and all agree");

  olderCount("water:" + String(date), 9);
  a = open("a");
  step(a, "water", 1);
  sync([a, b, c, a, b, c]);
  equal(counts([a, b, c], "water"), "10 10 10", "an older app and a new one");

  tick(a, "walk", true);
  sync([a, b]);
  step(b, "walk", -1);
  sync([b, a, c]);
  equal(counts([a, b, c], "walk"), "0 0 0", "the later untick counts");
  tick(a, "walk", true);
  tick(b, "walk", true);
  sync([a, b, a, c]);
  equal(counts([a, b, c], "walk"), "1 1 1", "a habit ticked twice is ticked once");
}

function fields() {
  const [a, b] = begin(["a", "b"]);
  habit(a, "read", (row) => {
    row.questions = [];
  });
  sync([a, b]);
  habit(a, "read", (row) => {
    row.name = "Read more";
  });
  habit(b, "read", (row) => {
    row.color_r = 1;
    row.color_g = 2;
    row.color_b = 3;
  });
  habit(b, "read", (row) => {
    row.icon = 5;
  });
  sync([a, b, a, b]);
  const shown = [a, b].map((store) => {
    const row = store.read().records.habits[0];
    return [row.name, row.color_r, row.color_g, row.color_b, row.icon].join(",");
  });
  equal(
    shown.join(" "),
    "Read more,1,2,3,5 Read more,1,2,3,5",
    "a name here and a color there"
  );
  habit(a, "read", (row) => {
    row.name = "First";
  });
  habit(b, "read", (row) => {
    row.name = "Second";
  });
  habit(b, "read", (row) => {
    row.name = "Third";
  });
  sync([a, b, a, b]);
  equal(
    [a, b].map((store) => store.read().records.habits[0].name).join(" "),
    "Third Third",
    "the later name stays"
  );
  save(a, (rows) => {
    rows.entries.push({
      id: "entry",
      habit_id: "read",
      local_date: date,
      started_at: 1000,
      ended_at: 0,
      start_minute: 1,
      answers: [{ id: 1, answer_type: 1, question: "Q", value: "old" }],
      updated_at: 1000,
      deleted_at: 0
    });
  });
  sync([a, b]);
  const entry = (store: Store, change: (row: EntryRecord) => void) =>
    save(store, (rows, now) => {
      const row = copyObject(now.entries[0]) as EntryRecord;
      change(row);
      rows.entries.push(row);
    });
  entry(a, (row) => {
    row.ended_at = 2000;
  });
  entry(b, (row) => {
    row.answers = [{ id: 1, answer_type: 1, question: "Q", value: "new" }];
  });
  sync([b, a, b, a]);
  equal(
    [a, b]
      .map((store) => store.read().records.entries[0])
      .map((row) => String(row.ended_at) + row.answers[0].value)
      .join(" "),
    "2000new 2000new",
    "an end here and an answer there"
  );
}

function sameName() {
  const [a, b, c] = begin(["a", "b", "c"]);
  for (const [store, id] of [
    [a, "one"],
    [b, "two"]
  ] as [Store, string][]) {
    habit(store, id, (row) => {
      row.name = "Water";
      row.counter_enabled = true;
      row.counter_target = 8;
    });
  }
  step(a, "one", 1);
  step(a, "one", 1);
  step(b, "two", 1);
  sync([a, b, a, b, c, a, b, c]);
  const shown = [a, b, c].map((store) => {
    const records = store.read().records;
    return (
      String(records.habits.length) +
      ":" +
      String(dayOf(store, records.habits[0].id)?.count)
    );
  });
  equal(shown.join(" "), "1:3 1:3 1:3", "the same habit made on two devices");
}

/** Random work with lost answers and restarts; nothing that was counted is lost. */
function random(seed: number) {
  const names = ["a", "b", "c"],
    stores = begin(names);
  let state = seed;
  const next = (limit: number) => {
    state = (state * 16807) % 2147483647;
    return state % limit;
  };
  habit(stores[0], "water", (row) => {
    row.counter_enabled = true;
    row.counter_target = 8;
  });
  sync(stores);
  let wanted = 0;
  for (let turn = 0; turn < 60; turn++) {
    const at = next(3),
      what = next(6);
    if (what < 3) {
      // Never below what this device shows, as in the app.
      const down = next(4) === 0 && (dayOf(stores[at], "water")?.count ?? 0) > 6;
      step(stores[at], "water", down ? -1 : 1);
      wanted += down ? -1 : 1;
    } else if (what < 5) {
      once(stores[at], next(3) > 0);
    } else {
      stores[at] = open(names[at]);
    }
  }
  sync(stores);
  sync(stores);
  sync(stores);
  const result = counts(stores, "water"),
    text = String(wanted);
  check(
    result === [text, text, text].join(" "),
    "random " + String(seed) + ": " + result + " instead of " + text
  );
}

counters();
fields();
sameName();
for (let seed = 1; seed <= 12; seed++) {
  random(seed);
}
print("PASS random work on three devices with lost answers");
