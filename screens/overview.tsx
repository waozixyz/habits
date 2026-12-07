import {ColumnResize} from "../list/resize";
import { state } from "../state";
import { t } from "../locale";
import { habits } from "../habit/selectors";
import { openHabit } from "../habit/actions";
import { Summary } from "../list/summary";
import { HabitRow,HabitBadge } from "../list/habit-row";
import { layout } from "../list/layout";
import { dayLabel,filled,inactiveCount } from "../list/presentation";

export function Overview() {
  const offsets=[0,1,2,3,4,5,6];
  return <section when={state.screen.value==="overview"}>
    <Summary/>
    <div className="habit-table">
      <div className="table-header">
        <div width={Math.max(0,layout().nameWidth-16)}/><ColumnResize/>
        {offsets.map(offset=><div className="table-day" width={layout().dayWidth} key={`heading-${offset}`} when={offset<layout().days}>
          <p>{dayLabel(offset)}</p>
        </div>)}
      </div>
      {habits().map(habit=><div key={habit.id} when={!habit.deactivated}><HabitRow habit={()=>habit}/></div>)}
      <p className="empty-habits" when={habits().length===inactiveCount()}>{t(state.locale.value,"empty_title")}</p>
    </div>
    <button id="inactive-heading" className="inactive-heading" when={inactiveCount()>0} aria-expanded={state.showInactive.value}
      onClick={()=>{state.showInactive.value=!state.showInactive.value;}}>{state.showInactive.value ? "⌄" : "›"} {filled(t(state.locale.value,"inactive_section"),inactiveCount())}</button>
    <section className="inactive-habits" when={state.showInactive.value && inactiveCount()>0}>
      <p className="inactive-hint">{t(state.locale.value,"deactivated_hint")}</p>
      {habits().map(habit=><button id={`inactive-${habit.id}`} className="inactive-row" key={`paused-${habit.id}`} when={habit.deactivated} onClick={()=>openHabit(habit.id)}>
        <HabitBadge habit={()=>habit} size={28}/><p>{habit.name}</p>
      </button>)}
    </section>
  </section>;
}
