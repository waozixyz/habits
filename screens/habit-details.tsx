import { today } from "ziran";
import { state, storeString } from "../state";
import { t } from "../locale";
import { metaGet, recordGet } from "../../../modules/records/records";
import { changeMeta, toggleDay, streak, total30 } from "../habit/actions";

export function HabitDetails() {
  const days = [0, 1, 2, 3, 4, 5, 6];
  return <section when={state.screen.value === "habit"}>
    <p className="sub">{t(state.locale.value, "streak_label")}: {streak(state.openIndex.value)}</p>
    <p className="sub">{t(state.locale.value, "last_30_days")}: {total30(state.openIndex.value)}</p>
    <div className="dowrow">
      {days.map(offset => <button className={recordGet(state.records[state.openIndex.value], today() - 6 + offset) > 0 ? "cell on" : "cell off"} onClick={() => toggleDay(state.openIndex.value, today() - 6 + offset)}>{recordGet(state.records[state.openIndex.value], today() - 6 + offset) > 0 ? recordGet(state.records[state.openIndex.value], today() - 6 + offset) : "-"}</button>)}
    </div>
    <div className="row">
      <input id="habit-name" className="field" aria-label={t(state.locale.value, "name_label")} value={state.names[state.openIndex.value]} onInput={value => storeString(state.names, "h.name", state.openIndex.value, value)} />
    </div>
    <div className="row">
      <p className="form-label">{t(state.locale.value, metaGet(state.metas[state.openIndex.value], 0) === 0 ? "diff_easy" : metaGet(state.metas[state.openIndex.value], 0) === 1 ? "diff_medium" : metaGet(state.metas[state.openIndex.value], 0) === 2 ? "diff_hard" : "diff_very_hard")}</p>
      <button className="cell off" onClick={() => changeMeta(0, (metaGet(state.metas[state.openIndex.value], 0) + 1) % 4)}>»</button>
      <button className="action" onClick={() => changeMeta(3, 1 - metaGet(state.metas[state.openIndex.value], 3))}>{t(state.locale.value, metaGet(state.metas[state.openIndex.value], 3) === 1 ? "deactivate_button" : "activate_button")}</button>
    </div>
    <div className="row" when={metaGet(state.metas[state.openIndex.value], 1) === 1}>
      <p className="form-label">{t(state.locale.value, "counter_target")}: {metaGet(state.metas[state.openIndex.value], 2)}</p>
      <button className="cell off" onClick={() => changeMeta(2, Math.max(1, metaGet(state.metas[state.openIndex.value], 2) - 1))}>-</button>
      <button className="cell off" onClick={() => changeMeta(2, metaGet(state.metas[state.openIndex.value], 2) + 1)}>+</button>
    </div>
  </section>;
}
