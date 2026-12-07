import type {HabitRecord} from "../data/records";
import {habits,complete,ago} from "../habit/selectors";
import {planned} from "../habit/schedules";
import {dayOrdinal,weekday} from "../../../modules/time/calendar";
import {state} from "../state";
import {t} from "../locale";

function hexByte(value:number): string {
  const digits="0123456789abcdef",byte=Math.max(0,Math.min(255,Math.floor(value)));
  return digits[Math.floor(byte/16)]+digits[byte%16];
}
export function habitColor(habit:{color_r:number;color_g:number;color_b:number}): string {
  return "#"+hexByte(habit.color_r)+hexByte(habit.color_g)+hexByte(habit.color_b);
}
export function ink(habit:HabitRecord): string {
  return habit.color_r*299+habit.color_g*587+habit.color_b*114>150000 ? "#121212" : "#ffffff";
}
export function filled(template:string,first:number,second=0): string {
  let at=template.indexOf("%d");
  if (at>=0) template=template.slice(0,at)+first+template.slice(at+2);
  at=template.indexOf("%d");
  return at<0 ? template : template.slice(0,at)+second+template.slice(at+2);
}
export function progress(): {done:number;due:number} {
  const rows=habits();let done=0,due=0;
  for (let i=0;i<rows.length;i++) if (planned(rows[i],ago(0))) {
    due++;if (complete(rows[i].id,ago(0))) done++;
  }
  return {done,due};
}
export function dayLabel(offset:number): string {
  const keys=["day_mon","day_tue","day_wed","day_thu","day_fri","day_sat","day_sun"];
  return t(state.locale.value,offset===0 ? "today" : keys[weekday(dayOrdinal(ago(offset)))]);
}
export function inactiveCount(): number {
  const rows=habits();let count=0;
  for (let i=0;i<rows.length;i++) if (rows[i].deactivated) count++;
  return count;
}
