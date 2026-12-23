import { print } from "ziran";
import type { createAccountStore } from "../data/account";
import { createAccountStore as released232 } from "../v232/data/account";
import { createAccountStore as released267 } from "../v267/data/account";
import {
  begin,
  check,
  counts,
  dayOf,
  equal,
  habit,
  step,
  sync,
  tick,
  versions
} from "./devices";
import type { Store } from "./devices";

// Devices with a released version beside devices with this one. Run by older-app.py.
versions.breeze232 = released232 as typeof createAccountStore;
versions.breeze2167 = released267 as typeof createAccountStore;

function counter(store: Store, id: string) {
  habit(store, id, (row) => {
    row.name = "Water";
    row.counter_enabled = true;
    row.counter_target = 8;
  });
}

function shown(store: Store): string {
  const row = store.read().records.habits[0];
  return [row.name, row.color_r, row.icon].join(",");
}

function pair(names: string[]) {
  const label = names.join(" and ") + ": ";
  let stores = begin(names);
  const [x, y] = stores;
  const all = () => sync([x, y, x, y]);
  counter(x, "water");
  all();
  let wanted = 0;
  for (const by of [1, 1, 1, 1, -1, -1, 1, 1, 1, -1, 1, -1, 1]) {
    // Each device goes up and down in turn, and always sees all presses.
    step(wanted % 2 === 0 ? x : y, "water", by);
    wanted += by;
    all();
    const text = String(wanted);
    check(counts([x, y], "water") === text + " " + text, label + "in turn at " + text);
  }
  equal(counts([x, y], "water"), "5 5", label + "counts in turn");
  // Both at once: the released version replaces a whole day, so a press can be lost
  // as before. None is counted twice, and both devices agree.
  step(x, "water", 1);
  step(x, "water", 1);
  step(y, "water", 1);
  all();
  all();
  const count = dayOf(x, "water")?.count ?? 0;
  check(count > 5 && count <= 8, label + "at once: " + String(count));
  equal(counts([x, y], "water"), String(count) + " " + String(count), label + "agree");
  habit(x, "water", (row) => {
    row.name = "Tea";
  });
  all();
  habit(y, "water", (row) => {
    row.color_r = 7;
  });
  all();
  habit(x, "water", (row) => {
    row.icon = 5;
  });
  all();
  equal(
    shown(x) + " " + shown(y),
    "Tea,7,5 Tea,7,5",
    label + "a habit changed in turn"
  );
  stores = begin(names);
  const [a, b] = stores;
  habit(a, "walk", () => {});
  sync([a, b, a, b]);
  for (const [store, done] of [
    [a, true],
    [b, false],
    [b, true],
    [a, false],
    [b, true]
  ] as [Store, boolean][]) {
    tick(store, "walk", done);
    sync([a, b, a, b]);
    const text = done ? "1 1" : "0 0";
    check(counts([a, b], "walk") === text, label + "ticks: " + counts([a, b], "walk"));
  }
  stores = begin(names);
  counter(stores[0], "one");
  counter(stores[1], "two");
  step(stores[0], "one", 1);
  step(stores[1], "two", 1);
  step(stores[1], "two", 1);
  for (let i = 0; i < 4; i++) {
    sync(stores);
  }
  const same = stores.map((store) => {
    const records = store.read().records;
    check(records.habits.length === 1, label + "one habit of the same name");
    return dayOf(store, records.habits[0].id)?.count ?? 0;
  });
  check(same[0] === same[1] && same[0] >= 1 && same[0] <= 3, label + same.join(" "));
}

for (const version of ["breeze2167", "breeze232"]) {
  pair(["new a", version + " b"]);
  pair([version + " b", "new a"]);
  const three = begin(["new a", "new b", version + " c"]);
  counter(three[0], "water");
  sync(three);
  sync(three);
  let sum = 0,
    seed = 5;
  for (let i = 0; i < 40; i++) {
    seed = (seed * 16807) % 2147483647;
    step(three[seed % 3], "water", 1);
    sum++;
    if (seed % 3 === 2 || i % 3 === 0) {
      sync(three);
      sync(three);
    }
  }
  sync(three);
  sync(three);
  const text = String(sum);
  equal(
    counts(three, "water"),
    [text, text, text].join(" "),
    "two new and one " + version
  );
}
print("PASS released versions beside this one");
