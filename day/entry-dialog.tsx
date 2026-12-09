import { viewport } from "ziran/ui";
import { Dialog, DialogBody, DialogActions } from "../../../../modules/ui/dialog";
import { dateText, today } from "../../../../modules/time/time";
import { state } from "../state";
import { t } from "../locale";
import { selected } from "../habit/selectors";
import { writeStatus } from "../data/client";
import { entry } from "./state";
import { saveEntry, skipEntry, removeEntry, entryFailed } from "./entries";
import { EntryAnswers } from "./entry-answers";
import "./day.css";

export function EntryDialog() {
  return (
    <Dialog
      id="entry-dialog"
      scrollable
      open={() => state.dialog.value === "entry"}
      label={() => selected().name}
      width={() => Math.min(380, viewport().width - 32)}
      onCancel={() => {
        state.dialog.value = "";
      }}
    >
      <div className="entry-header">
        <h2>{selected().name}</h2>
        <button
          id="entry-cancel"
          className="mui-text"
          onClick={() => {
            state.dialog.value = "";
          }}
        >
          {t(state.locale.value, "cancel_button")}
        </button>
      </div>
      <p className="entry-muted">
        {state.activeDate.value === today()
          ? t(state.locale.value, "today")
          : dateText(state.activeDate.value)}
      </p>
      <DialogBody>
        <EntryAnswers />
      </DialogBody>
      <p role="alert" when={entryFailed()}>
        {t(state.locale.value, "results_write_failed")}
      </p>
      <DialogActions>
        <button
          id="entry-delete"
          className="mui-tonal mui-error"
          when={state.entryId.value !== ""}
          disabled={writeStatus.value === "pending"}
          onClick={() => {
            removeEntry();
          }}
        >
          {t(state.locale.value, "delete_button")}
        </button>
        <button
          id="entry-skip"
          className="mui-tonal"
          when={state.entryId.value === "" && entry.value.answers.length > 0}
          disabled={writeStatus.value === "pending"}
          onClick={() => {
            skipEntry();
          }}
        >
          {t(state.locale.value, "skip_button")}
        </button>
        <button
          id="entry-save"
          className="mui-filled"
          disabled={writeStatus.value === "pending"}
          onClick={() => {
            saveEntry();
          }}
        >
          {t(state.locale.value, state.entryId.value ? "save_button" : "done_button")}
        </button>
      </DialogActions>
    </Dialog>
  );
}
