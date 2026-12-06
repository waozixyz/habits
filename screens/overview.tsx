import { signal, today } from "ziran";
import { state, storeNumber, storeString } from "../state";
import { t } from "../locale";
import { metaGet, recordGet, unsignedInteger } from "../../../modules/records/records";
import { openHabit, toggleDay } from "../habit/actions";

export function Overview() {
  const name = signal(""), goal = signal(""), difficulty = signal(0), kind = signal(0);
  const addHabit = () => {
    if (!name.value.length || state.count.value >= 32) return;
    const target = goal.value.length ? unsignedInteger(goal.value) : 1;
    if (target < 1) return;
    const index = state.count.value;
    storeString(state.names, "h.name", index, name.value);
    storeString(state.metas, "h.meta", index, `${difficulty.value},${kind.value},${target},1`);
    storeString(state.records, "h.rec", index, "");
    storeNumber(state.count, "h.count", index + 1);
    name.value = ""; goal.value = "";
  };
  return <section when={state.screen.value === "overview"}>
    {state.names.map((_, index) => <div className="row" when={index < state.count.value && metaGet(state.metas[index], 3) === 1}>
      <button className="name" onClick={() => openHabit(index)}>{state.names[index]}</button>
      <p className="form-label" when={recordGet(state.records[index], today()) > 0}>{recordGet(state.records[index], today())}</p>
      <button className="cell off" onClick={() => toggleDay(index, today())}>{recordGet(state.records[index], today()) > 0 ? "✓" : "+"}</button>
    </div>)}
    <div className="guide-card">
      <p className="guide-progress">{t(state.locale.value, "add_habit")}</p>
      <div className="row">
        <input id="new-habit-name" className="field" aria-label={t(state.locale.value, "name_label")} value={name.value} onInput={value => { name.value = value; }} />
        <p className="form-label">{t(state.locale.value, difficulty.value === 0 ? "diff_easy" : difficulty.value === 1 ? "diff_medium" : difficulty.value === 2 ? "diff_hard" : "diff_very_hard")}</p>
        <button className="cell off" onClick={() => { difficulty.value = (difficulty.value + 1) % 4; }}>»</button>
      </div>
      <div className="row">
        <p className="form-label">{t(state.locale.value, kind.value === 0 ? "kind_yes_no" : "kind_count")}</p>
        <button className="cell off" onClick={() => { kind.value = 1 - kind.value; }}>»</button>
        <input id="new-habit-goal" className="field" aria-label={t(state.locale.value, "counter_target")} value={goal.value} onInput={value => { goal.value = value; }} when={kind.value === 1} />
        <button id="add-habit" className="action primary" onClick={addHabit}>{t(state.locale.value, "add_button")}</button>
      </div>
    </div>
  </section>;
}
