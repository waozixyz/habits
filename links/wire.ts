import {parseJson} from "ziran";
import {isObject} from "../../../modules/json/json";
import type {Links,LinkEdit,LinkOpen} from "../data/records";
import type {Status} from "../data/endpoints";
import type {LinkRead,LinkReceipt} from "./contracts";

function integer(value:unknown,small:boolean):boolean {
  return typeof value==="number" && Math.floor(value)===value && Math.abs(value)<=9007199254740991 && (!small || value>=-2147483648 && value<=2147483647);
}
function fields(value:unknown,numbers:string[],strings:string[],small:boolean):boolean {
  if(!isObject(value)) return false;
  for(let i=0;i<numbers.length;i++) if(!integer(value[numbers[i]],small)) return false;
  for(let i=0;i<strings.length;i++) if(typeof value[strings[i]]!=="string") return false;
  return true;
}
export function validLinks(value:unknown):value is Links {
  if(!isObject(value) || typeof value.revision!=="string" || !value.revision || !Array.isArray(value.targets) || !Array.isArray(value.days)) return false;
  for(let i=0;i<value.targets.length;i++) {
    const row=value.targets[i];if(!fields(row,["source","activity","mask","icon"],["id","name","name_key"],true) || row.id==="") return false;
  }
  for(let i=0;i<value.days.length;i++) {
    const row=value.days[i];
    if(!fields(row,["source","activity","local_date"],["id"],true) || row.id==="" || row.local_date<=0 || !integer(row.started_at,false) || !integer(row.updated_at,false) ||
      !Array.isArray(row.rounds) || !fields(row.details,["version","duration_seconds","repetitions","start_seconds","end_seconds","cycles"],["item","title"],true)) return false;
    if(row.mood===undefined) row.mood=0;
    if(!integer(row.mood,true) || row.mood<0 || row.mood>5) return false;
    for(let j=0;j<row.rounds.length;j++) if(!integer(row.rounds[j],true)) return false;
  }
  return true;
}
export function replyStatus(value:unknown):Status {
  if(!isObject(value)) return "failed";
  const status=value.status;
  if(status==="ok") return "ok";
  if(status==="missing") return "missing";
  if(status==="unavailable") return "unavailable";
  if(status==="conflict") return "conflict";
  if(status==="invalid") return "invalid";
  return "failed";
}
export function decodeLinkRead(text:string|undefined):LinkRead {
  if(text===undefined) return {status:"unavailable"};
  const parsed=parseJson(text),value=parsed.ok?parsed.value:undefined;
  const status:Status=replyStatus(value);
  if(status!=="ok") return {status};
  return isObject(value) && validLinks(value.data)?{status,data:value.data}:{status:"failed"};
}
export function decodeLinkReceipt(text:string|undefined):LinkReceipt {
  if(text===undefined) return {status:"unavailable",revision:""};
  const parsed=parseJson(text),value=parsed.ok?parsed.value:undefined;
  const status:Status=replyStatus(value);
  if(status!=="ok") return {status,revision:""};
  return isObject(value) && isObject(value.data) && typeof value.data.revision==="string" && value.data.revision!==""?{status,revision:value.data.revision}:{status:"failed",revision:""};
}
export function encodeLinkEdit(value:LinkEdit):string {return JSON.stringify({base:value.base,id:value.id,session_id:value.session_id,deleted:value.deleted,rounds:value.rounds});}
export function encodeLinkOpen(value:LinkOpen):string {return JSON.stringify({source:value.source,id:value.id,local_date:value.local_date});}
