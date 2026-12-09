import { viewport } from "ziran/ui";
import { Dialog } from "../../../../modules/ui/dialog";
import { state } from "../state";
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
        open={() => state.dialog.value === "unsaved"}
        label={() => t(state.locale.value, "unsaved_title")}
        width={width}
        onCancel={() => {
          confirmEditor("stay");
        }}
      >
        <h2>{t(state.locale.value, "unsaved_title")}</h2>
        <p>{t(state.locale.value, "unsaved_message")}</p>
        <div className="editor-confirm-actions">
          <button
            id="keep-editor"
            autoFocus={true}
            className="mui-text"
            onClick={() => {
              confirmEditor("stay");
            }}
          >
            {t(state.locale.value, "keep_editing")}
          </button>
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
            id="discard-editor"
            className="mui-text"
            onClick={() => {
              confirmEditor("discard");
            }}
          >
            {t(state.locale.value, "discard_button")}
          </button>
        </div>
      </Dialog>
      <Dialog
        id="delete-editor"
        open={() => state.dialog.value === "delete-habit"}
        label={() => t(state.locale.value, "delete_title")}
        width={width}
        onCancel={() => {
          state.dialog.value = "";
        }}
      >
        <h2>{t(state.locale.value, "delete_title")}</h2>
        <p>{t(state.locale.value, "delete_message")}</p>
        <div className="editor-confirm-actions">
          <button
            id="cancel-delete-habit"
            autoFocus={true}
            className="mui-text"
            onClick={() => {
              state.dialog.value = "";
            }}
          >
            {t(state.locale.value, "cancel_button")}
          </button>
          <button
            id="confirm-delete-habit"
            className="action danger"
            disabled={writeStatus.value === "pending"}
            onClick={() => {
              editor.error.value = "";
              if (!deleteHabit() && writeStatus.value !== "pending") {
                state.dialog.value = "";
                editor.error.value = "results_write_failed";
              }
            }}
          >
            {t(state.locale.value, "delete_button")}
          </button>
        </div>
      </Dialog>
    </div>
  );
}
