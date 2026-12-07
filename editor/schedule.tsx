import { schedule,setSchedule,editor } from "./state";
import { state } from "../state";
import { t } from "../locale";
import { signedInteger } from "../shop/wallet";
import { Field } from "../components/field";

export function ScheduleEditor() {
  const days=[0,1,2,3,4,5,6],names=["day_mon","day_tue","day_wed","day_thu","day_fri","day_sat","day_sun"],monthDays=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31];
  return <section className="guide-card">
    <p>{t(state.locale.value,"routine_title")}</p>
    <div className="row">
      <button className="nav" onClick={()=>setSchedule("repeat",schedule().repeat%6+1)}>{t(state.locale.value,schedule().repeat===1 ? "every_day" : schedule().repeat===2 ? "every_week" : schedule().repeat===3 ? "every_month" : schedule().repeat===4 ? "every_year" : schedule().repeat===5 ? "repeat_formula" : "repeat_none")}</button>
      <input className="field" type="number" min={1} max={999} value={schedule().every} aria-label={t(state.locale.value,"schedule_custom")} onInput={value=>setSchedule("every",Math.max(1,Math.min(999,signedInteger(value))))}/>
    </div>
    <Field id="schedule-start" label={()=>t(state.locale.value,"span_start")} value={()=>schedule().start || ""} change={value=>setSchedule("start",signedInteger(value))} type="number"/>
    <div className="row" when={schedule().repeat===3}>
      <button className="nav" onClick={()=>setSchedule("week_of_month",schedule().week_of_month===0 ? 1 : 0)}>{t(state.locale.value,schedule().week_of_month===0 ? "month_by_day" : "month_by_weekday")}</button>
      <input className="field" type="number" min={-1} max={5} value={schedule().week_of_month} aria-label={t(state.locale.value,"month_by_weekday")} when={schedule().week_of_month!==0} onInput={value=>setSchedule("week_of_month",Math.max(-1,Math.min(5,signedInteger(value))))}/>
    </div>
    <div className="dowrow" when={schedule().repeat===2 || schedule().repeat===3 && schedule().week_of_month!==0}>
      {days.map(index=><button className={(schedule().weekdays&(1<<index))!==0 ? "cell on" : "cell off"} onClick={()=>setSchedule("weekdays",schedule().weekdays^(1<<index))}>{t(state.locale.value,names[index])}</button>)}
    </div>
    <div className="calendar-grid" when={schedule().repeat===3 && schedule().week_of_month===0}>
      {monthDays.map(day=><button className={(schedule().month_days&(1<<(day-1)))!==0 ? "cell on" : "cell off"} onClick={()=>setSchedule("month_days",schedule().month_days^(1<<(day-1)))}>{day}</button>)}
      <button className={schedule().last_day ? "nav on" : "nav"} onClick={()=>setSchedule("last_day",schedule().last_day ? 0 : 1)}>{t(state.locale.value,"month_last_day")}</button>
    </div>
    <input className="field" value={schedule().formula} aria-label={t(state.locale.value,"formula_hint")} when={schedule().repeat===5} onInput={value=>setSchedule("formula",value)}/>
    <p className="sub" when={schedule().repeat===5}>{t(state.locale.value,"formula_hint")}</p>
    <div when={schedule().repeat!==6}>
      <Field id="edit-reminder" type="number" min={0} max={23} label={()=>t(state.locale.value,"reminder_label")} value={()=>editor.reminder.value} change={value=>{editor.reminder.value=value;}}/>
      <p className="editor-hint" when={editor.reminder.value===""}>{t(state.locale.value,"reminder_off")}</p>
    </div>
  </section>;
}
