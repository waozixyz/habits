import { state } from "../state";
import { t } from "../locale";
import { habits,count,complete } from "../habit/selectors";
import { openHabit,toggleDay,moveHabit } from "../habit/actions";
import { editHabit } from "../editor/state";
import { today } from "../../../modules/time/time";

export function Overview() {
  return <section when={state.screen.value==="overview"}>
    {habits().map(habit=><div className="row" key={habit.id} when={!habit.deactivated}>
      <button className="name" onClick={()=>openHabit(habit.id)}>{habit.name}</button>
      <p className="form-label" when={count(habit.id,today())>0}>{count(habit.id,today())}</p>
      <button className={complete(habit.id,today()) ? "cell on" : "cell off"} aria-label={habit.name} aria-pressed={complete(habit.id,today())} onClick={()=>toggleDay(habit.id,today())}>{complete(habit.id,today()) ? "✓" : "+"}</button>
      <button className="nav" aria-label={t(state.locale.value,"edit_title")} onClick={()=>editHabit(habit.id)}>⋯</button>
    </div>)}
    <button id="add-habit" className="action primary" disabled={habits().length>=32} onClick={()=>editHabit("")}>{t(state.locale.value,"new_button")}</button>
    <div className="guide-card" when={habits().length===0}><p>{t(state.locale.value,"empty_title")}</p></div>
    {habits().map(habit=><div className="row" key={`paused-${habit.id}`} when={habit.deactivated}>
      <button className="name" onClick={()=>openHabit(habit.id)}>{habit.name}</button>
      <button className="nav" onClick={()=>editHabit(habit.id)}>{t(state.locale.value,"edit_title")}</button>
    </div>)}
  </section>;
}
