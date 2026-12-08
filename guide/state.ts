import {signal} from "ziran";
import {state,setGuideSeen} from "../state";
import {readStatus,writeStatus,recordOwner} from "../data/client";
import {account} from "../host/client";
import {linkNotice} from "../links/client";
import {habits} from "../habit/selectors";
import {overview} from "../navigation/overview";

export const step=signal(0),restarted=signal(false),dismissed=signal(false);
export function firstHabit():string {
  const rows=habits();for(let i=0;i<rows.length;i++) if(!rows[i].deactivated) return rows[i].id;
  return "";
}
export function guideVisible():boolean {
  return readStatus.value==="ok" && writeStatus.value==="ok" && state.screen.value==="overview" && state.dialog.value==="" &&
    !linkNotice.value && !dismissed.value && (restarted.value || state.guideSeen.value!==1 && account.value.id==="") && firstHabit()!=="";
}
export function guideExpanded(id:string):boolean {
  return guideVisible()?step.value>=3 && id===firstHabit():state.expandedId.value===id;
}
export function resetGuide() {step.value=0;restarted.value=false;dismissed.value=false;}
export function restartGuide() {overview();resetGuide();restarted.value=true;}
export function dismissGuide():boolean {
  const owner=recordOwner.value;
  if(!setGuideSeen() || owner!==recordOwner.value) return false;
  state.expandedId.value=step.value>=3?firstHabit():"";
  dismissed.value=true;step.value=0;restarted.value=false;return true;
}
function showStep(value:number) {
  step.value=value;state.expandedId.value=value>=3?firstHabit():"";
}
export function nextGuide() {if(step.value===6) dismissGuide();else showStep(step.value+1);}
export function previousGuide() {if(step.value>0) showStep(step.value-1);}
export function guideAnchor():string {
  const id=firstHabit();
  if(step.value===0) return "habit-progress";
  if(step.value===1) return "open-shop";
  if(step.value===2 || step.value===6) return `habit-table-row-${id}`;
  return `habit-${step.value===3?"history":step.value===4?"statistics":"edit"}-${id}`;
}
