import {viewport} from "ziran/ui";
import {Dialog} from "../../../modules/ui/dialog";
import {dateText,today} from "../../../modules/time/time";
import {state} from "../state";
import {t} from "../locale";
import {count,day,selected} from "../habit/selectors";
import {stepCount} from "../habit/actions";
import {filled} from "../list/presentation";
import {openEntry} from "./entries";
import "./day.css";

function openDay() {state.dialog.value="";state.screen.value="day";}
export function CountDialog() {
  return <Dialog id="count-dialog" open={()=>state.dialog.value==="count"} label={()=>selected().name}
    width={()=>Math.min(340,viewport().width-32)} onCancel={()=>{state.dialog.value="";}}>
    <h2>{selected().name}</h2>
    <p className="entry-muted">{state.activeDate.value===today()?t(state.locale.value,"today"):dateText(state.activeDate.value)}</p>
    <p id="day-count" className="day-count">{count(state.openId.value,state.activeDate.value)}</p>
    <p className="entry-muted">{t(state.locale.value,"counter_target")} {selected().counter_target}</p>
    <div className="entry-controls count-actions">
      <button id="count-decrement" className="mui-tonal" disabled={count(state.openId.value,state.activeDate.value)<=day(state.openId.value,state.activeDate.value).session_count}
        onClick={()=>{stepCount(state.openId.value,state.activeDate.value,-1);}}>−</button>
      <button id="count-increment" className="mui-tonal" onClick={()=>{if(selected().questions.length) openEntry("");else stepCount(state.openId.value,state.activeDate.value,1);}}>+</button>
    </div>
    <button id="count-entries" className="mui-outlined" when={selected().questions.length>0} onClick={openDay}>{t(state.locale.value,"day_entries")}</button>
    <button id="count-sessions" className="mui-outlined" when={day(state.openId.value,state.activeDate.value).session_count>0} onClick={openDay}>
      {filled(t(state.locale.value,day(state.openId.value,state.activeDate.value).session_count===1?"session_count_singular":"session_count_plural"),day(state.openId.value,state.activeDate.value).session_count)}
    </button>
    <button id="count-done" className="mui-filled" onClick={()=>{state.dialog.value="";}}>{t(state.locale.value,"done_button")}</button>
  </Dialog>;
}
