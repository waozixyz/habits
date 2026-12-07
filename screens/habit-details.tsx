import { state } from "../state";
import { t } from "../locale";
import { selected,count,complete,ago,total30 } from "../habit/selectors";
import { toggleDay,changeField,moveHabit } from "../habit/actions";
import { editHabit } from "../editor/state";

export function HabitDetails() {
  const days=[0,1,2,3,4,5,6];
  return <section when={state.screen.value==="habit" && state.openId.value!==""}>
    <h1 className="title">{selected().name}</h1>
    <p>{selected().description}</p>
    <p className="sub">{t(state.locale.value,"last_30_days")}: {total30(state.openId.value)}</p>
    <div className="dowrow">
      <button className="nav" onClick={()=>{state.weekOffset.value++;}}>‹</button>
      {days.map(offset=><div>
        <p className="sub">{ago(state.weekOffset.value*7+6-offset)}</p>
        <button className={complete(state.openId.value,ago(state.weekOffset.value*7+6-offset)) ? "cell on" : "cell off"} onClick={()=>toggleDay(state.openId.value,ago(state.weekOffset.value*7+6-offset))}>{count(state.openId.value,ago(state.weekOffset.value*7+6-offset)) || "−"}</button>
      </div>)}
      <button className="nav" disabled={state.weekOffset.value===0} onClick={()=>{state.weekOffset.value--;}}>›</button>
    </div>
    <div className="row">
      <button className="nav" onClick={()=>editHabit(state.openId.value)}>{t(state.locale.value,"edit_title")}</button>
      <button className="nav" onClick={()=>changeField("deactivated",!selected().deactivated)}>{t(state.locale.value,selected().deactivated ? "activate_button" : "deactivate_button")}</button>
      <button className="nav" onClick={()=>moveHabit(state.openId.value,-1)}>↑</button>
      <button className="nav" onClick={()=>moveHabit(state.openId.value,1)}>↓</button>
    </div>
  </section>;
}
