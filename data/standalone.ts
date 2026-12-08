import {documents} from "../../../modules/storage/documents";
import {createStore} from "./store";
import {prototypeRecords} from "./migrate";
import {setRecordStore,model,readStatus,writeStatus,commit} from "./client";

export function startStandalone() {
  setRecordStore(createStore(documents("habits")));
  if(readStatus.value==="ok" && model.value.revision==="local-0") {
    const migrated=prototypeRecords();
    if(migrated.ok) commit(migrated.records);else writeStatus.value="failed";
  }
}
