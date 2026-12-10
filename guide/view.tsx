import { Guide as LumiGuide } from "waozi-apps/lumi/guide-view";
import { t as lumiText } from "waozi-apps/lumi/locale";
import { filled } from "ziran/text/format";
import { state } from "../state";
import { t } from "../locale";
import {
  step,
  guideVisible,
  guideAnchor,
  nextGuide,
  previousGuide,
  dismissGuide
} from "./state";

const textKeys = [
  "guide_overview_progress",
  "guide_coins",
  "guide_overview_grid",
  "guide_meditation_edit"
];

export function Guide() {
  return (
    <LumiGuide
      id="habits-guide"
      open={guideVisible}
      anchor={guideAnchor}
      index={() => step.value}
      count={textKeys.length}
      text={() => t(state.locale.value, textKeys[step.value])}
      shape={() => (step.value === 1 || step.value === 3 ? "pill" : "rounded")}
      labels={{
        title: () => t(state.locale.value, "guide_title"),
        previous: () => t(state.locale.value, "back_button"),
        next: () => lumiText(state.locale.value, "next_button"),
        finish: () => lumiText(state.locale.value, "finish_button"),
        close: () => t(state.locale.value, "close_button"),
        progress: (current, total) =>
          filled(t(state.locale.value, "tutorial_step_progress"), current, total)
      }}
      onPrevious={previousGuide}
      onNext={nextGuide}
      onClose={() => {
        dismissGuide();
      }}
    />
  );
}
