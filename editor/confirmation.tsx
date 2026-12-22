import { viewport } from "ziran";
import { Dialog, DialogActions, DialogBody } from "ziran/ui/dialog";
import { state } from "../state";
import { enqueueNotification } from "../notifications";
import { t } from "../locale";
import { editor } from "./state";
import { writeStatus } from "../data/client";
import { deleteHabit } from "../habit/actions";
import { confirmEditor } from "../navigation/leave";

export function EditorConfirmation() {
  const width = () => Math.min(380, Math.max(0, viewport().width - 32));
  return (
    <div>
      <Dialog
        id="unsaved-editor"
        scrollable
        open={() => state.dialog.value === "unsaved"}
        label={() => t(state.locale.value, "unsaved_title")}
        width={width}
        onCancel={() => {
          confirmEditor("stay");
        }}
      >
        <h2>{t(state.locale.value, "unsaved_title")}</h2>
        <DialogBody>
          <p>{t(state.locale.value, "unsaved_message")}</p>
        </DialogBody>
        <DialogActions>
          <button
            id="save-unsaved-editor"
            className="mui-filled"
            disabled={writeStatus.value === "pending"}
            onClick={() => {
              confirmEditor("save");
            }}
          >
            {t(state.locale.value, "save_button")}
          </button>
          <button
            id="keep-editor"
            autoFocus={true}
            className="mui-outlined"
            onClick={() => {
              confirmEditor("stay");
            }}
          >
            {t(state.locale.value, "keep_editing")}
          </button>
          <button
            id="discard-editor"
            className="mui-outlined mui-error"
            onClick={() => {
              confirmEditor("discard");
            }}
          >
            {t(state.locale.value, "discard_button")}
          </button>
        </DialogActions>
      </Dialog>
      <Dialog
        id="delete-editor"
        scrollable
        open={() => state.dialog.value === "delete-habit"}
        label={() => t(state.locale.value, "delete_title")}
        width={width}
        onCancel={() => {
          state.dialog.value = "";
        }}
      >
        <h2>{t(state.locale.value, "delete_title")}</h2>
        <DialogBody>
          <p>{t(state.locale.value, "delete_message")}</p>
        </DialogBody>
        <DialogActions>
          <button
            id="cancel-delete-habit"
            autoFocus={true}
            className="mui-outlined"
            onClick={() => {
              state.dialog.value = "";
            }}
          >
            {t(state.locale.value, "cancel_button")}
          </button>
          <button
            id="confirm-delete-habit"
            className="mui-filled mui-error"
            disabled={writeStatus.value === "pending"}
            onClick={() => {
              if (!deleteHabit() && writeStatus.value !== "pending") {
                state.dialog.value = "";
                enqueueNotification("results_write_failed");
              }
            }}
          >
            {t(state.locale.value, "delete_button")}
          </button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
