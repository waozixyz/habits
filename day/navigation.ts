import { state } from "../state";
import { selected, countFloor } from "../habit/selectors";
import { linkStatus, linkNotice } from "../links/client";
import { cancelRound } from "../links/round-state";

export function openDay() {
  cancelRound();
  state.dialog.value = "";
  state.screen.value = "day";
  if (
    selected().sync_activity &&
    linkStatus.value !== "ok" &&
    countFloor(state.openId.value, state.activeDate.value) > 0
  ) {
    linkNotice.value = true;
  }
}
