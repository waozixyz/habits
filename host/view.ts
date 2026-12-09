import { state, restorePreferences } from "../state";
import { drag, dropId, dropPosition, dropInactive, dropAtEnd } from "../list/reorder";
import { resetForm } from "../shop/state";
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
import { historyDays } from "../history/state";
import { measurementSelection } from "../statistics/measurement-state";
import { newHabit } from "../data/defaults";
import { today } from "../../../../modules/time/time";
import { resetGuide } from "../guide/state";

export function restoreView(screen = "overview") {
  state.screen.value = screen;
  state.openId.value = "";
  state.expandedId.value = "";
  state.showInactive.value = false;
  state.dialog.value = "";
  state.rewardId.value = "";
  state.entryId.value = "";
  state.dayReturn.value = "overview";
  state.activeDate.value = today();
  state.monthOffset.value = 0;
  state.habitTab.value = "calendar";
  drag.cancel();
  dropId.value = "";
  dropPosition.value = -1;
  dropInactive.value = false;
  dropAtEnd.value = false;
  resetForm();
  entry.value = emptyEntry();
  entryStart.value = "";
  entryEnd.value = "";
  entryError.value = false;
  resetTimeFields();
  cancelRound();
  previewNameWidth.value = 0;
  historyDays.value = 31;
  measurementSelection.value = { id: "", index: -1 };
  editor.draft.value = newHabit("", "", 0);
  editor.before.value = "";
  editor.baseline.value = "";
  editor.error.value = "";
  resetGuide();
  restorePreferences();
}
