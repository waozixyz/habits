// The first start on an empty profile: "tests/first-start.py [STARTS]" runs it.
import { print } from "ziran";
import { App } from "../app-view";
import { accountScoped, model, writeStatus } from "../data/client";
import { startStandalone } from "../data/standalone";

const habits = startStandalone();
const began = Date.now();
let done = false;

function frame(): boolean {
  const changed = habits.frame();
  const { initialized, habits: rows } = model.value;
  const ready = initialized && writeStatus.value === "ok" && !accountScoped();
  if (!done && ((ready && Date.now() - began > 1500) || Date.now() - began > 8000)) {
    done = true;
    print("STARTED WITH", rows.length);
  }
  return changed;
}

export default (
  <window title="Habits first start" w={390} h={700}>
    <App frame={frame} />
  </window>
);
