import { state } from "../state";
import { t } from "../locale";
import { selected,count } from "../habit/selectors";
import { stepCount } from "../habit/actions";
import { entries,entry,openEntry,saveEntry,deleteEntry,finishEntry,entryStart,entryEnd,entryError,answerValue,setAnswer } from "../day/entries";
import { clockText,localMinute,dateText } from "../../../modules/time/time";

export function Day() {
  return <section when={state.screen.value==="day" && state.openId.value!==""}>
    <button id="day-back" className="nav" onClick={()=>{state.dialog.value="";state.screen.value=state.dayReturn.value;}}>{t(state.locale.value,"back_button")}</button>
    <h1 className="title">{selected().name}</h1>
    <p>{dateText(state.activeDate.value)}</p>
    <div className="row" when={selected().counter_enabled}>
      <button className="nav" onClick={()=>{stepCount(state.openId.value,state.activeDate.value,-1);}}>−</button>
      <p>{count(state.openId.value,state.activeDate.value)} / {selected().counter_target}</p>
      <button className="nav" onClick={()=>{if (selected().questions.length) openEntry("");else stepCount(state.openId.value,state.activeDate.value,1);}}>+</button>
    </div>
    <h2 className="mui-h6">{t(state.locale.value,"day_entries")}</h2>
    {entries().map(value=><div className="guide-card" key={value.id}>
      <p>{clockText((value.start_minute || localMinute(value.started_at))-1)} {selected().span ? value.ended_at===0 ? t(state.locale.value,"span_running") : clockText(localMinute(value.ended_at)-1) : ""}</p>
      {value.answers.map(answer=><p>{answer.question}: {answer.value}</p>)}
      <button className="nav" onClick={()=>openEntry(value.id)}>{t(state.locale.value,"edit_title")}</button>
      <button className="nav" when={selected().span && value.ended_at===0} onClick={()=>{finishEntry(value.id);}}>{t(state.locale.value,"span_end_now")}</button>
      <button className="nav" onClick={()=>{deleteEntry(value.id);}}>{t(state.locale.value,"delete_button")}</button>
    </div>)}
    <button className="action primary" onClick={()=>openEntry("")}>{t(state.locale.value,"entry_add")}</button>
    <div role="dialog" className="guide-card" when={state.dialog.value==="entry"}>
      <label className="field-group" when={selected().span}>{t(state.locale.value,"span_start")}<input id="entry-start" className="field" type="time" value={entryStart.value} onInput={value=>{entryStart.value=value;}}/></label>
      <label className="field-group" when={selected().span}>{t(state.locale.value,"span_end")}<input id="entry-end" className="field" type="time" value={entryEnd.value} onInput={value=>{entryEnd.value=value;}}/></label>
      {entry.value.answers.map((answer,index)=><div className="field-group" key={String(answer.id)}>
        <p>{answer.question}</p>
        <input className="field" type={answer.answer_type===2 ? "number" : answer.answer_type===3 ? "time" : "text"} aria-label={answer.question} value={answerValue(index)} when={answer.answer_type!==4} onInput={(value:string)=>setAnswer(index,value)}/>
        <button className="nav" when={answer.answer_type===4} onClick={()=>{answer.value=answer.value==="yes" ? "no" : "yes";}}>{t(state.locale.value,answer.value==="yes" ? "answer_yes" : "answer_no")}</button>
      </div>)}
      <p role="alert" when={entryError.value}>{t(state.locale.value,"results_write_failed")}</p>
      <button className="action primary" onClick={()=>{saveEntry(true);}}>{t(state.locale.value,"save_button")}</button>
      <button className="nav" when={selected().span} onClick={()=>{saveEntry(false);}}>{t(state.locale.value,"span_start")}</button>
      <button className="nav" onClick={()=>{state.dialog.value="";}}>{t(state.locale.value,"cancel_button")}</button>
    </div>
  </section>;
}
