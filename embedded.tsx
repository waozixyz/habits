import {App as HabitsView} from "./app-view";
import {setHost,refreshHost as refresh} from "./host/client";
import {restoreView} from "./host/view";
import {connectServices as services} from "./host/services";
import type {Status} from "./data/endpoints";
import {recordOwner} from "./data/client";
import type {HabitsHost as Host} from "./host/contracts";

export type HabitsHost=Host;
export function connectHost(host:HabitsHost) {
  const status:Status=setHost(host);restoreView();return status;
}
export function refreshHost() {
  const owner=recordOwner.value;
  const status:Status=refresh();
  if(owner!==recordOwner.value) restoreView();
  return status;
}
export function connectServices(call:(endpoint:string,request:string)=>string|undefined):HabitsHost {return services(call);}
export function App() {return <HabitsView/>;}
