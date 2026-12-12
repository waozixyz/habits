import { ProfileAction } from "waozi/entity/profile";
import { importFile, poll } from "ziran/files/transfer";
import { workspace } from "ziran/files/workspace";
import type { Workspace } from "ziran/files/workspace";
import { commit, model, readStatus, recordOwner, writeStatus } from "../data/client";
import type { Records } from "../data/records";
import { hosted } from "../host/client";
import { enqueueNotification } from "../notifications";
import { state } from "../state";
import { t } from "../locale";
import { readBreezeBackup } from "./breeze";
import { breezeImportRows } from "./breeze-rows";

// The ZIP reader refuses archives beyond 64 MiB of compressed input, and the
// released file transfer copies at most 64 MiB, so both bounds agree.
const zipLimit = 64 * 1024 * 1024;

let scratch: Workspace | undefined;
let transfer = -1;
let staged: { rows: Records; owner: number } | undefined;

export function breezeImportAvailable(): boolean {
  return !hosted.value && readStatus.value === "ok";
}

function closeScratch() {
  if (scratch !== undefined) {
    scratch.close();
    scratch = undefined;
  }
}

function failImport() {
  enqueueNotification("breeze_import_failed");
}

function startImport() {
  if (transfer >= 0 || staged !== undefined || !breezeImportAvailable()) {
    return;
  }
  const locale = state.locale.value,
    picked = workspace("habits-breeze-pick");
  const result = importFile(
    {
      title: t(locale, "breeze_import_button"),
      confirm: t(locale, "breeze_import_confirm"),
      cancel: t(locale, "cancel_button"),
      types: [
        "application/zip",
        "application/x-zip-compressed",
        "application/octet-stream"
      ]
    },
    picked.root(),
    "breeze.zip",
    zipLimit
  );
  if (result.state === "started") {
    scratch = picked;
    transfer = result.id;
  } else {
    picked.close();
    if (result.state === "error") {
      failImport();
    }
  }
}

function receiveBackup() {
  const active = scratch;
  scratch = undefined;
  if (active === undefined) {
    return;
  }
  try {
    const backup = readBreezeBackup(active.root(), "breeze.zip"),
      rows = breezeImportRows(model.value, backup.records);
    if (rows === undefined) {
      enqueueNotification("breeze_import_nothing");
    } else {
      staged = { rows, owner: recordOwner.value };
    }
  } catch {
    failImport();
  } finally {
    active.close();
  }
}

/** Polls a pending Breeze ZIP transfer and commits its new rows once. */
export function breezeImportFrame(): boolean {
  let changed = false;
  if (transfer >= 0) {
    const result = poll(transfer);
    if (result.state !== "pending") {
      transfer = -1;
      changed = true;
      if (result.state === "done") {
        receiveBackup();
      } else {
        closeScratch();
        if (result.state === "error") {
          failImport();
        }
      }
    }
  }
  if (staged !== undefined) {
    if (staged.owner !== recordOwner.value || !breezeImportAvailable()) {
      staged = undefined;
      changed = true;
    } else if (writeStatus.value === "ok") {
      commit(staged.rows, staged.owner, () =>
        enqueueNotification("breeze_import_done")
      );
      const status: string = writeStatus.value;
      staged = undefined;
      // An accepted commit reports pending until its durable receipt; any
      // other status refused the rows without changing existing data.
      if (status !== "pending") {
        failImport();
      }
      changed = true;
    }
  }
  return changed;
}

/** The profile entry that imports a user-selected legacy Breeze export. */
export function BreezeImportAction() {
  return (
    <ProfileAction
      id="habits-breeze-import"
      label={() => t(state.locale.value, "breeze_import_button")}
      icon={
        <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden={true}>
          <path
            d="M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"
            fill="none"
            stroke="currentColor"
            stroke-width={1.8}
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      }
      onActivate={startImport}
      when={breezeImportAvailable}
      disabled={() => transfer >= 0 || staged !== undefined}
    />
  );
}
