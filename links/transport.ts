import {parseJson} from "ziran";
import {endpoints} from "../data/endpoints";
import {decodeLinkRead,decodeLinkReceipt,encodeLinkEdit,encodeLinkOpen,replyStatus} from "./wire";
import type {LinkStore} from "./contracts";

// The embedding app supplies its endpoint caller; the original endpoint names
// and request/reply documents pass through unchanged.
export function linkStore(call:(endpoint:string,request:string)=>string|undefined):LinkStore {
  return {
    read:()=>decodeLinkRead(call(endpoints.links,"{}")),
    edit:change=>decodeLinkReceipt(call(endpoints.editLink,encodeLinkEdit(change))),
    open:link=>{const text=call(endpoints.openLink,encodeLinkOpen(link));if(text===undefined) return "unavailable";const parsed=parseJson(text);return replyStatus(parsed.ok?parsed.value:undefined);},
  };
}
