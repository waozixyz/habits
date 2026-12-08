import { Guide as LumiGuide } from "../../lumi/guide/view";
import { t as lumiText } from "../../lumi/locale";
import { filled } from "../../../../modules/text/format";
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
  "guide_meditation_views",
  "guide_meditation_statistics",
  "guide_meditation_edit",
  "guide_meditation_session_data"
];

export function Guide() {
  return (
    <LumiGuide
      id="habits-guide"
      open={guideVisible}
      anchor={guideAnchor}
      index={() => step.value}
      count={7}
      text={() => t(state.locale.value, textKeys[step.value])}
      shape={() =>
        step.value === 1 || (step.value >= 3 && step.value <= 5) ? "pill" : "rounded"
      }
      labels={{
        previous: () => t(state.locale.value, "back_button"),
        next: () => lumiText(state.locale.value, "next_button"),
        finish: () => t(state.locale.value, "practice_start_button"),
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
