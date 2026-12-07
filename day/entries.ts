import { signal } from "ziran";
import { model,commit,patch,newId } from "../data/client";
import { state } from "../state";
import { selected,day,count,complete } from "../habit/selectors";
import { now,localMinute,today,clockText,clockMinute,fromLocalMinute } from "../../../modules/time/time";
import { calendarDate,dayOrdinal } from "../../../modules/time/calendar";
import { copyObject } from "../../../modules/json/json";
import type { EntryRecord,Answer,DayRecord } from "../data/records";
import { dayComplete } from "../habit/completion";

function emptyEntry(): EntryRecord {
  return {id:"",habit_id:"",local_date:today(),started_at:0,ended_at:0,start_minute:0,answers:[],updated_at:0,deleted_at:0};
}
export const entry=signal(emptyEntry());
export const entryStart=signal(""),entryEnd=signal(""),entryError=signal(false);
let openedMinute=0;
export function entries(): EntryRecord[] {
  const result:EntryRecord[]=[];
  for (let i=0;i<model.value.entries.length;i++) {
    const row=model.value.entries[i];
    if (row.habit_id===state.openId.value && row.local_date===state.activeDate.value && row.deleted_at===0) {
      let at=result.length;result.push(row);
      while (at>0 && result[at-1].started_at<row.started_at) {result[at]=result[at-1];at--;}
      result[at]=row;
    }
  }
  return result;
}
export function openEntry(id:string) {
  let draft=emptyEntry();
  for (let i=0;i<model.value.entries.length;i++) if (model.value.entries[i].id===id) draft=JSON.parse(JSON.stringify(model.value.entries[i])) as EntryRecord;
  if (!id) {
    draft.id=newId("entry");draft.habit_id=state.openId.value;draft.local_date=state.activeDate.value;
    draft.started_at=fromLocalMinute(draft.local_date,localMinute(now())-1);draft.start_minute=draft.local_date===today() ? localMinute(now()) : 0;
  }
  const answers:Answer[]=[],questions=selected().questions;
  for (let i=0;i<draft.answers.length && answers.length<16;i++) answers.push(draft.answers[i]);
  for (let i=0;i<questions.length;i++) {
    const question=questions[i];
    let found=false;
    for (let j=0;j<answers.length;j++) if (answers[j].id===question.id) found=true;
    if (!found && answers.length<16) answers.push({id:question.id,answer_type:question.answer_type,question:question.text,value:""});
  }
  draft.answers=answers;entry.value=draft;state.entryId.value=id;state.dialog.value="entry";
  entryStart.value=clockText((draft.start_minute || localMinute(draft.started_at))-1);
  entryEnd.value=draft.ended_at>0 ? clockText(localMinute(draft.ended_at)-1) : "";entryError.value=false;
  if (selected().span) {
    for (let i=0;i<answers.length;i++) {
      if (spanRole(i)===1 && clockMinute(answers[i].value)>=0) entryStart.value=answers[i].value;
      if (spanRole(i)===2 && draft.ended_at>0 && clockMinute(answers[i].value)>=0) entryEnd.value=answers[i].value;
    }
  }
  openedMinute=clockMinute(entryStart.value);
}
function spanRole(index:number): number {
  if (!selected().span) return 0;let role=0;
  for (let i=0;i<=index;i++) if (entry.value.answers[i].answer_type===3) role++;
  return entry.value.answers[index].answer_type===3 && role<=2 ? role : 0;
}
export function answerValue(index:number): string {return spanRole(index)===1 ? entryStart.value : spanRole(index)===2 ? entryEnd.value : entry.value.answers[index].value;}
export function setAnswer(index:number,value:string) {
  if (spanRole(index)===1) entryStart.value=value;else if (spanRole(index)===2) entryEnd.value=value;
  else entry.value.answers[index].value=value;
}
export function commitEntry(value:EntryRecord,step:number): boolean {
  const rows=patch(),habit=selected(),row=copyObject(day(value.habit_id,value.local_date)) as DayRecord;
  value.updated_at=now();row.updated_at=value.updated_at;
  if (habit.counter_enabled) {
    row.count=Math.max(row.session_count,count(value.habit_id,value.local_date)+step);
    row.completed=row.count>0 || habit.counter_target===0;
  } else {
    let done=value.deleted_at===0 && (!habit.span || value.ended_at>0);
    for (let i=0;i<model.value.entries.length;i++) {
      const other=model.value.entries[i];
      if (other.id!==value.id && other.habit_id===value.habit_id && other.local_date===value.local_date && other.deleted_at===0 && (!habit.span || other.ended_at>0)) done=true;
    }
    row.count=done ? 1 : 0;row.completed=done;
  }
  if (!dayComplete(row.count,row.session_count,row.completed ? 1 : 0,habit.counter_enabled ? habit.counter_target : -1)) row.completion_minute=0;
  rows.entries.push(value);rows.days.push(row);return commit(rows);
}
export function saveEntry(end:boolean): boolean {
  const row=entry.value;
  const minute=clockMinute(entryStart.value),ended=clockMinute(entryEnd.value);
  if (minute<0 || entryEnd.value!=="" && ended<0) {entryError.value=true;return false;}
  if (!state.entryId.value || localMinute(row.started_at)!==minute+1) row.started_at=fromLocalMinute(row.local_date,minute);
  if (row.started_at!==row.started_at) {entryError.value=true;return false;}
  if (selected().span) {
    if (!end) row.ended_at=0;
    else if (ended>=0) {
      const date=ended<minute ? calendarDate(dayOrdinal(row.local_date)+1) : row.local_date;
      if (!row.ended_at || localMinute(row.ended_at)!==ended+1) row.ended_at=fromLocalMinute(date,ended);
    } else row.ended_at=0;
    if (row.ended_at!==row.ended_at) {entryError.value=true;return false;}
  } else row.ended_at=row.started_at;
  if (!state.entryId.value && row.local_date===today() || selected().span && minute!==openedMinute) row.start_minute=minute+1;
  for (let i=0;i<row.answers.length;i++) if (spanRole(i)===1) row.answers[i].value=entryStart.value;else if (spanRole(i)===2) row.answers[i].value=row.ended_at>0 ? clockText(localMinute(row.ended_at)-1) : "";
  if (!commitEntry(row,!state.entryId.value && selected().counter_enabled ? 1 : 0)) return false;
  state.dialog.value="";return true;
}
export function finishEntry(id:string): boolean {
  for (let i=0;i<model.value.entries.length;i++) if (model.value.entries[i].id===id) {
    const row=copyObject(model.value.entries[i]) as EntryRecord;row.ended_at=Math.max(now(),row.started_at);
    if (!commitEntry(row,0)) return false;
    if (selected().questions.length) openEntry(id);return true;
  }
  return false;
}
export function deleteEntry(id:string): boolean {
  for (let i=0;i<model.value.entries.length;i++) if (model.value.entries[i].id===id) {
    const row=copyObject(model.value.entries[i]) as EntryRecord;row.deleted_at=now();
    return commitEntry(row,selected().counter_enabled ? -1 : 0);
  }
  return false;
}
