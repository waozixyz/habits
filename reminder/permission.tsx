import { viewport } from "ziran";
import { Dialog, DialogActions, DialogBody } from "ziran/ui/dialog";
import { t } from "../locale";
import { state } from "../state";
import { authorizeReminders } from "./reminders";

function close() {
  state.dialog.value = "";
}

/** Says why a reminder needs Android's permission. It closes by itself once
 * the person comes back with everything allowed. */
export function ReminderPermission() {
  return (
    <Dialog
      id="reminder-permission"
      scrollable
      open={() => state.dialog.value === "reminder"}
      label={() => t(state.locale.value, "reminder_allow")}
      width={() => Math.min(380, viewport().width - 32)}
      onCancel={close}
    >
      <h2>{t(state.locale.value, "reminder_allow")}</h2>
      <DialogBody>
        <p>{t(state.locale.value, "reminder_allow_text")}</p>
      </DialogBody>
      <DialogActions>
        <button id="reminder-cancel" className="mui-outlined" onClick={close}>
          {t(state.locale.value, "cancel_button")}
        </button>
        <button
          id="reminder-allow"
          className="mui-filled"
          autoFocus={true}
          onClick={authorizeReminders}
        >
          {t(state.locale.value, "reminder_allow")}
        </button>
      </DialogActions>
    </Dialog>
  );
}
