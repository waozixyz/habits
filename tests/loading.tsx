// The overview right after signing in: "tests/loading.py [PICTURE]" runs it.
import { bounds, print } from "ziran";
import { App } from "../app-view";
import { hosted, refreshHost, setHost } from "../host/client";
import { emptyRecords } from "../data/wire";
import { newHabit } from "../data/defaults";

let records = emptyRecords("first");
let pending = true;
let failed = false;

setHost({
  account: () => ({ status: "ok", account: { id: "made-up", node: "none", name: "Test" } }),
  records: {
    read: () => ({ status: "ok", records }),
    commit: () => ({ status: "unavailable", revision: "" })
  },
  sync: () =>
    failed
      ? { status: "failed" }
      : { status: "ok", data: { pending, revision: records.revision } }
});

function circle(): boolean {
  const box = bounds("habits-loading");
  return box !== undefined && box.width > 0 && box.height > 0;
}

const steps = [
  { name: "signed in, still loading", change: () => {}, shown: true },
  {
    name: "habits arrive while more is loading",
    change: () => {
      records = emptyRecords("second");
      records.habits.push(newHabit("made-up-habit", "Walk", 0));
    },
    shown: false
  },
  {
    name: "loaded, and the account has none",
    change: () => {
      records = emptyRecords("third");
      pending = false;
    },
    shown: false
  },
  {
    name: "no connection",
    change: () => {
      failed = true;
    },
    shown: false
  }
];
let at = 0;
let since = 0;

function frame(): boolean {
  if (since === 0) {
    steps[at].change();
    refreshHost();
    since = Date.now();
    return true;
  }
  if (Date.now() - since < 1500 || at === steps.length) {
    return false;
  }
  if (circle() !== steps[at].shown || !hosted.value) {
    throw steps[at].name + ": circle " + String(circle());
  }
  print("PASS " + steps[at].name);
  at++;
  since = at === steps.length ? Date.now() : 0;
  if (at === steps.length) {
    print("DONE all");
  }
  return true;
}

export default (
  <window title="Habits loading" w={390} h={760}>
    <div onFrame={frame}>
      <App />
    </div>
  </window>
);
