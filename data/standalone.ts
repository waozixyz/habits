import { documents } from "../../../../modules/storage/documents";
import { startStandaloneAccounts } from "../../entity/account/standalone";
import { observeAccounts } from "../../entity/account/state";
import { profile } from "../../entity/profile/state";
import { createStore } from "./store";
import { createAccountStore } from "./account";
import { prototypeRecords } from "./migrate";
import {
  setRecordStore,
  clearRecordStore,
  model,
  readStatus,
  writeStatus,
  commit
} from "./client";
import { restoreView } from "../host/view";

export function startStandalone() {
  const storage = documents("habits");
  let selected = "";
  startStandaloneAccounts();
  observeAccounts((owner, status) => {
    if (status !== "ok") {
      selected = "";
      clearRecordStore("failed");
      restoreView();
      return;
    }
    const node = profile.value.nodes[profile.value.preferred],
      scope = owner === "" ? "guest" : owner + "\n" + node;
    if (scope === selected) {
      return;
    }
    selected = scope;
    setRecordStore(
      owner === "" ? createStore(storage) : createAccountStore(storage, { owner, node })
    );
    if (
      owner === "" &&
      readStatus.value === "ok" &&
      model.value.revision === "local-0"
    ) {
      const migrated = prototypeRecords();
      if (migrated.ok) {
        commit(migrated.records);
      } else {
        writeStatus.value = "failed";
      }
    }
    restoreView();
  });
}
