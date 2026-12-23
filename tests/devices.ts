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
export function check(ok: boolean, message: string) {
  if (!ok) throw message;
}

interface Row extends RemoteWrite {
  version: number;
}
export type Store = ReturnType<typeof createAccountStore>;
export interface Server {
  rows: Record<string, Row>;
  version: number;
}

/** Stores of other versions, for devices named "VERSION name". */
export const versions: Record<string, typeof createAccountStore> = {};
let account = 0,
  writes = 0;
let server: Server = { rows: {}, version: 1 };
const run = String(Date.now());

export function begin(names: string[]): Store[] {
  account++;
  server = { rows: {}, version: 1 };
  return names.map((name) => open(name));
}

/** Also opens a device again, as after a restart. */
export function open(name: string): Store {
  const create = versions[name.slice(0, name.indexOf(" "))] ?? createAccountStore;
  return create(documents("habits-two-devices-" + run + "-" + name.replace(" ", "-")), {
    owner: "made-up-" + String(account),
    node: "https://fixture.invalid"
  });
}

/** An app version from before the shares: it keeps fields it doesn't know. */
export function olderCount(id: string, count: number) {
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

export function once(store: Store, answered: boolean) {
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
  const until = Date.now() + 20000;
  while (status === "pending" && Date.now() < until) {
    status = exchange.finish();
  }
  check(status === "ok", "sync finished: " + status);
}

export function sync(stores: Store[]) {
  for (const store of stores) {
    once(store, true);
    for (let i = 0; i < 40 && store.uploads(1).writes.length > 0; i++) {
      once(store, true);
    }
    check(store.uploads(1).writes.length === 0, "everything is sent");
  }
}

export function save(store: Store, change: (rows: Records, now: Records) => void) {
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
  const until = Date.now() + 20000;
  while (receipt.write !== undefined && Date.now() < until) {
    if (receipt.write.done()) {
      return;
    }
    check(!receipt.write.failed() && !receipt.write.conflict(), "saved for good");
  }
}

export const date = 20261223;

export function dayOf(store: Store, id: string): DayRecord | undefined {
  return store
    .read()
    .records.days.find((row) => row.habit_id === id && row.local_date === date);
}

export function step(store: Store, id: string, by: number) {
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

export function tick(store: Store, id: string, done: boolean) {
  const old = dayOf(store, id),
    now = old === undefined ? 0 : old.count;
  step(store, id, (done ? 1 : 0) - now);
}

export function habit(store: Store, id: string, change: (row: HabitRecord) => void) {
  save(store, (rows, now) => {
    const row = copyObject(
      now.habits.find((item) => item.id === id) ?? newHabit(id, id, 0)
    ) as HabitRecord;
    change(row);
    rows.habits.push(row);
  });
}

export function counts(stores: Store[], id: string): string {
  return stores.map((store) => String(dayOf(store, id)?.count ?? -1)).join(" ");
}

export function equal(found: string, wanted: string, label: string) {
  check(found === wanted, label + ": " + found + " instead of " + wanted);
  print("PASS " + label);
}
