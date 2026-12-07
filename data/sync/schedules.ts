import { byteLength } from "../../../../modules/text/utf8";
import { validFormula } from "../../habit/schedules";
import type { Schedule } from "../records";

const repeatNames = ["daily","weekly","monthly","yearly","formula","none"];
// The original schedule column is a line-oriented string, not a JSON array.
export function encodeSchedules(schedules:Schedule[]): string | undefined {
  if (schedules.length > 16) return undefined;
  let text = "";
  for (let i=0;i<schedules.length;i++) {
    const rule = schedules[i];
    if (rule.repeat < 1 || rule.repeat > 6 || (i > 0 && rule.from <= schedules[i-1].from) ||
        byteLength(rule.formula) >= 120 || (rule.repeat === 5 && !validFormula(rule.formula))) return undefined;
    for (let j=0;j<rule.formula.length;j++) if (rule.formula.charCodeAt(j) < 32) return undefined;
    text += (i === 0 ? "" : "\n")+"from="+String(rule.from)+";repeat="+repeatNames[rule.repeat-1]+";every="+String(rule.every)+
      ";start="+String(rule.start)+";weekdays="+String(rule.weekdays)+";month_days="+String(rule.month_days)+
      ";last_day="+String(rule.last_day)+";week_of_month="+String(rule.week_of_month)+";formula="+rule.formula;
  }
  return byteLength(text) <= 4096 ? text : undefined;
}
