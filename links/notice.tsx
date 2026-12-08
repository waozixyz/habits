import { viewport } from "ziran/ui";
import { Dialog } from "../../../../modules/ui/dialog";
import { state } from "../state";
import { t } from "../locale";
import { linkNotice } from "./client";

export function LinkNotice() {
  return (
    <Dialog
      id="links-unavailable"
      open={() => linkNotice.value}
      label={() => t(state.locale.value, "links_unavailable")}
      width={() => Math.min(360, Math.max(0, viewport().width - 32))}
      onCancel={() => {
        linkNotice.value = false;
      }}
    >
      <p>{t(state.locale.value, "links_unavailable")}</p>
      <button
        id="links-notice-done"
        className="mui-filled"
        onClick={() => {
          linkNotice.value = false;
        }}
      >
        {t(state.locale.value, "done_button")}
      </button>
    </Dialog>
  );
}
