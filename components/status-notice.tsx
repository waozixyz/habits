import { Snackbar } from "ziran/mui/snackbar";
import { dismissNotification, notification } from "../notifications";
import { state } from "../state";
import { t } from "../locale";

export function StatusNotice() {
  return (
    <Snackbar
      id="habits-status"
      open={() => notification.value !== ""}
      message={() => t(state.locale.value, notification.value)}
      closeLabel={() => t(state.locale.value, "close_button")}
      onClose={dismissNotification}
    />
  );
}
