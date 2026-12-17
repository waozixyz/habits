import { viewport } from "ziran";
import { Dialog, DialogBody, DialogActions } from "ziran/ui/dialog";
import { LinearProgress } from "ziran/mui/linear-progress";
import {
  initialSync,
  dismissInitialSync,
  sync,
  syncState,
  syncStatus
} from "../host/client";
import { state } from "../state";
import { t } from "../locale";

export function InitialSync() {
  const label = () => t(state.locale.value, "syncing");
  return (
    <Dialog
      id="habits-initial-sync"
      open={() => initialSync.value}
      label={label}
      width={() => Math.min(380, viewport().width - 32)}
      onCancel={dismissInitialSync}
      closeLabel={() => t(state.locale.value, "close_button")}
    >
      <DialogBody>
        <h2>{label()}</h2>
        {syncStatus.value === "failed" ? (
          <button
            className="mui-text"
            onClick={() => {
              sync(1);
            }}
          >
            {t(state.locale.value, "sync_unavailable")} ↻
          </button>
        ) : syncState.value.progress === undefined ? (
          <LinearProgress id="habits-initial-sync-start" label={label} />
        ) : (
          <LinearProgress
            id="habits-initial-sync-progress"
            label={label}
            max={100}
            value={() => syncState.value.progress ?? 0}
          />
        )}
      </DialogBody>
      <DialogActions>
        <button className="mui-text" onClick={dismissInitialSync}>
          {t(state.locale.value, "close_button")}
        </button>
      </DialogActions>
    </Dialog>
  );
}
