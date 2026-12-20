import { bounds, print, viewport } from "ziran";
import { App } from "../app-view";
import { recordOwner, setRecordStore } from "../data/client";
import { emptyRecords } from "../data/wire";
import { emptyDay, newHabit } from "../data/defaults";
import { emptyEntry } from "../day/state";
import { fromLocalMinute } from "ziran/time/time";
import { state } from "../state";
import { openHistory, positionPending } from "../history/state";

const records = emptyRecords("fixture");
records.initialized = true;
const habit = newHabit("history-fixture", "History interaction fixture", 0);
habit.span = true;
records.habits.push(habit);
for (const date of [20251231, 20260101]) {
  records.days.push({ ...emptyDay(habit.id, date), completed: true, count: 1 });
  records.entries.push({
    ...emptyEntry(),
    id: `fixture-${date}`,
    habit_id: habit.id,
    local_date: date,
    started_at: fromLocalMinute(date, 600),
    ended_at: fromLocalMinute(date, 602)
  });
}
// Separate disposable providers deliberately reuse habit IDs to catch a stale
// focus target surviving an owner or node change. No account service is started.
let selectedOwner = "first-owner";
let selectedNode = "first-node";
function selectScope() {
  setRecordStore({
    accountScoped: true,
    read: () => ({ status: "ok", records }),
    commit: () => ({ status: "unavailable", revision: "" })
  });
}
selectScope();
state.screen.value = "habit";
state.habitTab.value = "history";
state.openId.value = habit.id;

let previous = "";
function observe(): boolean {
  // Observe production navigation after its render/scroll restoration settles.
  // The driver activates controls only through the private X server.
  const screen = state.screen.value;
  if (positionPending()) return false;
  const first = bounds("history-dot-20251231");
  const next = bounds("history-dot-20260101");
  const back = bounds("day-back");
  if (screen === "habit" && (!first || !next)) return false;
  if (screen === "day" && !back) return false;
  const snapshot = JSON.stringify({
    screen,
    owner: recordOwner.value,
    selectedOwner,
    selectedNode,
    habit: state.openId.value,
    tab: state.habitTab.value,
    date: state.activeDate.value,
    width: viewport().width,
    first,
    next,
    back,
    scopeNode: bounds("fixture-node"),
    scopeOwner: bounds("fixture-owner"),
    reset: bounds("fixture-reset"),
    firstEntry: bounds("entry-fixture-20251231") !== undefined,
    nextEntry: bounds("entry-fixture-20260101") !== undefined
  });
  if (snapshot !== previous) {
    previous = snapshot;
    print("HISTORY_STATE " + snapshot);
  }
  return false;
}

export default (
  <window title="Habits history interaction regression" w={392} h={900}>
    <App frame={observe}>
      <div style="position:fixed;right:4px;bottom:4px;display:flex;gap:4px">
        <button
          id="fixture-node"
          onClick={() => {
            selectedNode = "second-node";
            selectScope();
          }}
        >
          Fixture node
        </button>
        <button
          id="fixture-owner"
          onClick={() => {
            selectedOwner = "second-owner";
            selectScope();
          }}
        >
          Fixture owner
        </button>
        <button id="fixture-reset" onClick={() => openHistory(habit.id)}>
          Reset fixture
        </button>
      </div>
    </App>
  </window>
);
