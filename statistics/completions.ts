import type {Records,HabitRecord,DayRecord} from "../data/records";
import {calendarDate,dayOrdinal,weekday} from "../../../modules/time/calendar";
import {planned} from "../habit/schedules";
import {dayComplete} from "../habit/completion";

export interface CompletionStatistics {current:number;best:number;done:number;due:number;daily:number[];counts:number[];weekdays:number[];hours:number[];hourTotal:number;hourHighest:number;}
export function completionStatistics(records:Records,habit:HabitRecord,lastDate:number): CompletionStatistics {
  const result:CompletionStatistics={current:0,best:0,done:0,due:0,daily:[],counts:[],weekdays:[0,0,0,0,0,0,0],hours:[],hourTotal:0,hourHighest:0};
  for (let i=0;i<30;i++) {result.daily.push(0);result.counts.push(0);}
  for (let i=0;i<24;i++) result.hours.push(0);
  const rows:Record<string,DayRecord>={};
  for (let i=0;i<records.days.length;i++) if (records.days[i].habit_id===habit.id && rows[String(records.days[i].local_date)]===undefined) rows[String(records.days[i].local_date)]=records.days[i];
  const last=dayOrdinal(lastDate);let run=0,current=true;
  for (let offset=0;offset<=365;offset++) {
    const ordinal=last-offset,date=calendarDate(ordinal),row=rows[String(date)];
    const count=row ? Math.max(row.count,row.session_count,row.completed && !(habit.counter_enabled && habit.counter_target===0) ? 1 : 0) : 0;
    const complete=!!row && dayComplete(count,row.session_count,row.completed || row.session_count>0 ? 1 : 0,habit.counter_enabled ? habit.counter_target : -1),due=planned(habit,date);
    if (current && due) {if (complete) result.current++;else if (offset!==0) current=false;}
    if (offset>=365) continue;
    if (offset<30) {result.daily[29-offset]=complete ? 1 : 0;result.counts[29-offset]=count;if (complete) result.done++;if (due) result.due++;}
    if (complete) {if (offset<56) result.weekdays[weekday(ordinal)]++;run++;if (run>result.best) result.best=run;}
    else if (due) run=0;
  }
  const first=calendarDate(last-29);
  function hour(minute:number) {
    if (minute<1 || minute>1440) return;
    const index=Math.floor((minute-1)/60);result.hours[index]++;result.hourTotal++;
    if (result.hours[index]>result.hourHighest) result.hourHighest=result.hours[index];
  }
  for (let i=0;i<records.days.length;i++) {const row=records.days[i];if (row.habit_id===habit.id && row.completed && row.local_date>=first && row.local_date<=lastDate) hour(row.completion_minute);}
  for (let i=0;i<records.entries.length;i++) {const row=records.entries[i];if (row.habit_id===habit.id && row.deleted_at===0 && row.ended_at>0 && row.local_date>=first && row.local_date<=lastDate) hour(row.start_minute);}
  return result;
}
