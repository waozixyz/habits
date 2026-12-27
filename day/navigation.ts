import { state } from "../state";
import { selected, countFloor } from "../habit/selectors";
import { linkStatus, linkNotice } from "../links/client";
import { cancelRound } from "../links/round-state";
import { hasLinkedTargets } from "../links/targets";

export function openDay() {
  state.externalDay = false;
  cancelRound();
  state.dialog.value = "";
  state.screen.value = "day";
  if (
    hasLinkedTargets(selected()) &&
    linkStatus.value !== "ok" &&
    countFloor(state.openId.value, state.activeDate.value) > 0
  ) {
    linkNotice.value = true;
  }
}
