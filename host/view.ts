import { state } from "../state";
import { drag } from "../list/reorder";
import { activityLimit, resetForm } from "../shop/state";
import { activityPageSize } from "../shop/activity";
import {
  entry,
  entryStart,
  entryEnd,
  entryError,
  emptyEntry,
  resetTimeFields
} from "../day/state";
import { editor } from "../editor/state";
import { cancelRound } from "../links/round-state";
import { previewNameWidth } from "../list/layout";
import { completionYear, weekOffset } from "../history/state";
import { measurementSelection } from "../statistics/measurement-state";
import { newHabit } from "../data/defaults";
import { today } from "ziran/time/time";
import { closeAddMenu } from "../list/add-menu";

export function restoreView(screen = "overview") {
  state.screen.value = screen;
  state.openId.value = "";
  state.habitReturn.value = "overview";
  state.dialog.value = "";
  state.rewardId.value = "";
  state.entryId.value = "";
  state.dayReturn.value = "overview";
  state.activeDate.value = today();
  state.monthOffset.value = 0;
  state.habitTab.value = "calendar";
  drag.cancel();
  resetForm();
  activityLimit.value = activityPageSize;
  entry.value = emptyEntry();
  entryStart.value = "";
  entryEnd.value = "";
  entryError.value = false;
  resetTimeFields();
  cancelRound();
  previewNameWidth.value = 0;
  weekOffset.value = 0;
  completionYear.value = 0;
  measurementSelection.value = { id: "", index: -1 };
  editor.draft.value = newHabit("", "", 0);
  editor.before.value = "";
  editor.baseline.value = "";
  editor.error.value = "";
  closeAddMenu();
}
