import { signal } from "ziran";
import { state } from "../state";
import { newHabit } from "../data/defaults";
import { model,commit,patch,newId } from "../data/client";
import { habits,findHabit } from "../habit/selectors";
import { now,today } from "../../../modules/time/time";
import { signedInteger } from "../shop/wallet";
import type { HabitRecord,Question,Schedule } from "../data/records";
import { currentSchedule,fromWeekdays,setSchedule as updateSchedule } from "../habit/schedules";
import { changesBetween } from "../habit/changes";
import { trim,equalIgnoringCase,integer } from "../../../modules/text/ascii";

export const editor = {
  draft:signal(newHabit("","",0)),before:signal(""),error:signal(""),
  target:signal("1"),coins:signal("1"),reminder:signal(""),
  rule:signal(fromWeekdays(0)),baseline:signal(""),
  moreColors:signal(false),moreIcons:signal(false),
};
function draftText(): string {return JSON.stringify({habit:editor.draft.value,rule:editor.rule.value,target:editor.target.value,coins:editor.coins.value,reminder:editor.reminder.value});}
export function editHabit(id:string) {
  const existing=findHabit(id);
  const draft=existing ? JSON.parse(JSON.stringify(existing)) as HabitRecord : newHabit(newId("habit"),"",habits().length);
  editor.draft.value=draft;editor.before.value=existing ? JSON.stringify(existing) : "";
  editor.target.value=String(draft.counter_target);editor.coins.value=String(draft.coin_halves/2);
  editor.reminder.value=draft.reminder_hour<0 ? "" : String(draft.reminder_hour);
  editor.rule.value=JSON.parse(JSON.stringify(currentSchedule(draft))) as Schedule;
  editor.baseline.value=draftText();
  editor.moreColors.value=false;editor.moreIcons.value=false;
  editor.error.value="";state.screen.value="editor";
}
export function setField(field:string,value:string|number|boolean) { editor.draft.value[field]=value; }
export function addQuestion() {
  if (editor.draft.value.questions.length>=8) return;
  let id=now()*100;
  for (let i=0;i<editor.draft.value.questions.length;i++) if (editor.draft.value.questions[i].id>=id) id=editor.draft.value.questions[i].id+1;
  editor.draft.value.questions.push({id,answer_type:1,text:"",goal:{kind:0,low:0,high:0}});
}
export function removeQuestion(index:number) {
  const rows:Question[]=[];
  for (let i=0;i<editor.draft.value.questions.length;i++) if (i!==index) rows.push(editor.draft.value.questions[i]);
  editor.draft.value.questions=rows;
}
export function schedule(): Schedule {
  return editor.rule.value;
}
export function setSchedule(field:string,value:string|number) { schedule()[field]=value; }
function halfCoins(text:string): number {
  let digits=text,negative=false;
  if (digits.charAt(0)==="-") {negative=true;digits=digits.slice(1);}
  let end=digits.indexOf(".");if (end<0) end=digits.length;
  if (end===0) return NaN;
  let whole=0;
  for (let i=0;i<end;i++) {const digit=digits.charCodeAt(i)-48;if (digit<0 || digit>9) return NaN;whole=whole*10+digit;}
  const fraction=digits.slice(end);
  if (fraction!=="" && fraction!==".0" && fraction!==".5") return NaN;
  const value=whole*2+(fraction===".5" ? 1 : 0);
  return value>19998 ? NaN : negative ? -value : value;
}
export function save(): boolean {
  const value=editor.draft.value;
  value.name=trim(value.name);
  if (!value.name.length) {editor.error.value="name_required";return false;}
  const all=habits();
  for (let i=0;i<all.length;i++) if (all[i].id!==value.id && equalIgnoringCase(all[i].name,value.name)) {editor.error.value="name_duplicate";return false;}
  const questions:Question[]=[];
  for (let i=0;i<value.questions.length;i++) {const question=value.questions[i];question.text=trim(question.text);if (question.text) questions.push(question);}
  value.questions=questions;
  value.counter_target=integer(editor.target.value);
  if (value.counter_target!==value.counter_target || value.counter_target<0 || value.counter_target>9999) {editor.error.value="counter_target";return false;}
  const coins=halfCoins(editor.coins.value);
  if (coins!==coins) {editor.error.value="coins_signed_hint";return false;}
  value.coin_halves=coins;
  value.reminder_hour=editor.reminder.value==="" ? -1 : integer(editor.reminder.value);
  if (value.reminder_hour!==value.reminder_hour || value.reminder_hour < -1 || value.reminder_hour>23) {editor.error.value="reminder_label";return false;}
  if (!updateSchedule(value,editor.rule.value,today(),model.value.days,!editor.before.value)) {editor.error.value="formula_invalid";return false;}
  const rows=patch(),at=now();value.updated_at=at;
  const before=editor.before.value ? JSON.parse(editor.before.value) as HabitRecord : undefined;
  rows.changes=changesBetween(before,value,at,()=>newId("change"));
  rows.habits.push(value);
  if (!commit(rows)) {editor.error.value="results_write_failed";return false;}
  state.openId.value=value.id;state.screen.value="habit";return true;
}
export function cancel() {
  if (draftText()!==editor.baseline.value) state.dialog.value="unsaved";
  else discard();
}
export function discard() {state.dialog.value="";state.screen.value=editor.before.value ? "habit" : "overview";}
