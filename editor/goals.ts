import type { Goal,Question } from "../data/records";
import { integer } from "../../../modules/text/ascii";
import { clockText } from "../../../modules/time/time";

export interface GoalFields {id:string;low:string;high:string;}
export function goalKinds(answerType:number): number[] {
  if (answerType===1) return [];
  if (answerType===4) return [0,4,5];
  if (answerType===5) return [0,7,6,1,2,3];
  return [0,6,7,1,2,3];
}
export function defaultGoal(answerType:number): Goal {
  return {kind:answerType===2 ? 6 : answerType===3 || answerType===5 ? 7 : 0,low:0,high:0};
}
export function goalLabel(answerType:number,kind:number): string {
  if (kind===0) return answerType===5 ? "span_goal_any" : "goal_any";
  if (kind===1) return answerType===3 ? "goal_after" : "goal_at_least";
  if (kind===2) return answerType===3 ? "goal_before" : "goal_at_most";
  if (kind===3) return "goal_between";
  if (kind===4) return "answer_yes";
  if (kind===5) return "answer_no";
  if (answerType===3) return kind===6 ? "goal_later_than_average" : "goal_earlier_than_average";
  if (answerType===5) return kind===6 ? "span_goal_longer" : "span_goal_shorter";
  return kind===6 ? "goal_above_average" : "goal_below_average";
}
export function spanRole(questions:Question[],span:boolean,index:number): number {
  if (!span) return 0;
  let times=0;
  for (let i=0;i<=index && i<questions.length;i++) {
    if (questions[i].answer_type===3) {
      times++;
      if (i===index && times<=2) return times;
    }
  }
  return 0;
}
export function hasSpanStart(questions:Question[]): boolean {
  for (let i=0;i<questions.length;i++) if (questions[i].answer_type===3) return true;
  return false;
}
export function goalText(answerType:number,value:number): string {
  if (answerType===3) return clockText(value);
  if (answerType===5) return String(Math.floor(value/60))+":"+(value%60<10 ? "0" : "")+String(value%60);
  return String(value);
}
export function goalNumber(answerType:number,text:string): number {
  for (let i=0;i<text.length;i++) {
    const code=text.charCodeAt(i);
    if ((code<48 || code>57) && !((answerType===3 || answerType===5) && code===58)) return NaN;
  }
  if (answerType===3 || answerType===5) {
    const colon=text.indexOf(":"),hours=integer(text.slice(0,colon)),minutes=integer(text.slice(colon+1));
    if (colon<1 || colon>(answerType===3 ? 2 : 3) || text.length-colon!==3 || hours!==hours || minutes!==minutes ||
        hours<0 || hours>(answerType===3 ? 23 : 999) || minutes<0 || minutes>59) return NaN;
    return hours*60+minutes;
  }
  const value=integer(text);
  return text.length>9 || value<0 ? NaN : value;
}
export function goalFields(id:string,answerType:number,goal:Goal): GoalFields {
  return {id,low:goalText(answerType,goal.low),high:goalText(answerType,goal.high)};
}
export function validGoal(answerType:number,goal:Goal,fields:GoalFields): boolean {
  const low=goalNumber(answerType,fields.low),high=goalNumber(answerType,fields.high);
  if ((goal.kind===1 || goal.kind===3) && low!==low) return false;
  if ((goal.kind===2 || goal.kind===3) && high!==high) return false;
  return true;
}
