import { parseJson, print } from "ziran";
import { copyObject } from "ziran/json/json";
import { documents } from "ziran/storage/documents";
import type { RemoteWrite } from "ziran/sync/inbox";
import { createAccountStore } from "../data/account";
import { newHabit } from "../data/defaults";
import type { DayRecord, EntryRecord, HabitRecord, Records } from "../data/records";
import { emptyRecords } from "../data/wire";

// Several devices of one made-up account and a server that, like the real one, keeps
// the newer version of each record. No network, no account of anybody.
function check(ok: boolean, message: string) {
  if (!ok) throw message;
}

interface Row extends RemoteWrite {
  version: number;
}
type Store = ReturnType<typeof createAccountStore>;
interface Server {
  rows: Record<string, Row>;
  version: number;
}

let account = 0,
  writes = 0;
let server: Server = { rows: {}, version: 1 };
const run = String(Date.now());

function begin(names: string[]): Store[] {
  account++;
  server = { rows: {}, version: 1 };
  return names.map((name) => open(name));
}

/** Also opens a device again, as after a restart. */
function open(name: string): Store {
  return createAccountStore(documents("habits-two-devices-" + run + "-" + name), {
    owner: "made-up-" + String(account),
    node: "https://fixture.invalid"
  });
}

/** An app version from before the shares: it keeps fields it doesn't know. */
function olderCount(id: string, count: number) {
  const row = server.rows["inbe.day " + id];
  const wire = copyObject(parseJson(row.document).value as Record<string, unknown>);
  wire.count = count;
  wire.completed = count > 0;
  const time = Math.floor(row.updated_at / 1000) + 1;
  wire.updated_at = new Date(time * 1000).toISOString().slice(0, 19) + "Z";
  row.document = JSON.stringify(wire);
  row.updated_at = time * 1000;
  row.version = ++server.version;
}

function once(store: Store, answered: boolean) {
  const started = store.startSync(),
    exchange = started.exchange;
  if (exchange === undefined) {
    throw "no exchange: " + started.status;
  }
  const request = exchange.request();
  for (const write of request.writes) {
    const day = write.collection.endsWith("habit-days"),
      key = (day ? "inbe.day " : write.collection + " ") + write.id,
      old = server.rows[key];
    if (old === undefined || write.updated_at >= old.updated_at) {
      server.rows[key] = {
        collection: write.collection,
        id: write.id,
        document: write.document,
        updated_at: write.updated_at,
        deleted_at: write.deleted_at,
        version: ++server.version
      };
    }
  }
  if (!answered) {
    return;
  }
  const records: RemoteWrite[] = [];
  for (const key of Object.keys(server.rows)) {
    const row = server.rows[key];
    if (row.version > request.since) {
      records.push({
        collection: row.collection,
        id: row.id,
        document: row.document,
        updated_at: row.updated_at,
        deleted_at: row.deleted_at
      });
    }
  }
  const staged = exchange.stage(request.cursor, {
    version: server.version,
    cursor: "",
    records
  });
  check(staged === "ok", "page accepted: " + staged);
  let status = exchange.finish();
  for (let i = 0; i < 100000 && status === "pending"; i++) {
    status = exchange.finish();
  }
  check(status === "ok", "sync finished: " + status);
}

function sync(stores: Store[]) {
  for (const store of stores) {
    once(store, true);
    for (let i = 0; i < 40 && store.uploads(1).writes.length > 0; i++) {
      once(store, true);
    }
    check(store.uploads(1).writes.length === 0, "everything is sent");
  }
}

function save(store: Store, change: (rows: Records, now: Records) => void) {
  const now = store.read().records,
    rows = emptyRecords("");
  rows.initialized = true;
  change(rows, now);
  const receipt = store.commit({
    base: now.revision,
    id: "write-" + String(++writes),
    records: rows
  });
  check(receipt.status === "ok", "saved: " + receipt.status);
  for (let i = 0; i < 100000 && receipt.write !== undefined; i++) {
    if (receipt.write.done()) {
      return;
    }
    check(!receipt.write.failed() && !receipt.write.conflict(), "saved for good");
  }
}

const date = 20261223;

function dayOf(store: Store, id: string): DayRecord | undefined {
  return store
    .read()
    .records.days.find((row) => row.habit_id === id && row.local_date === date);
}

function step(store: Store, id: string, by: number) {
  save(store, (rows) => {
    const old = dayOf(store, id),
      count = (old === undefined ? 0 : old.count) + by;
    const row: DayRecord = {
      ...(old ?? {
        habit_id: id,
        local_date: date,
        session_count: 0,
        completion_minute: 0
      }),
      count,
      completed: count > 0,
      updated_at: Math.floor(Date.now() / 1000)
    } as DayRecord;
    rows.days.push(row);
  });
}

function tick(store: Store, id: string, done: boolean) {
  const old = dayOf(store, id),
    now = old === undefined ? 0 : old.count;
  step(store, id, (done ? 1 : 0) - now);
}

function habit(store: Store, id: string, change: (row: HabitRecord) => void) {
  save(store, (rows, now) => {
    const row = copyObject(
      now.habits.find((item) => item.id === id) ?? newHabit(id, id, 0)
    ) as HabitRecord;
    change(row);
    rows.habits.push(row);
  });
}

function counts(stores: Store[], id: string): string {
  return stores.map((store) => String(dayOf(store, id)?.count ?? -1)).join(" ");
}

function equal(found: string, wanted: string, label: string) {
  check(found === wanted, label + ": " + found + " instead of " + wanted);
  print("PASS " + label);
}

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
