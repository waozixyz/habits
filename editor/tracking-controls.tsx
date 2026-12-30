import { editor } from "./state";
import { state } from "../state";
import { t } from "../locale";
import { difficultyHalfCoins } from "../habit/coins";
import {
  difficultyLabel,
  difficultyPosition,
  setDifficultyPosition,
  toggleCustomCoins,
  toggleCounter,
  toggleSpan,
  stepTarget
} from "./tracking";
import { GoalFields } from "./goal-fields";
import { Field } from "../components/field";
import { hasSpanStart } from "../habit/questions";
import { Slider } from "ziran/mui/slider";

export function TrackingControls() {
  return (
    <section className="tracking-controls">
      <h2 className="editor-label">{t(state.locale.value, "difficulty_label")}</h2>
      <div className="difficulty-control">
        <p id="difficulty-value">
          {t(state.locale.value, difficultyLabel(editor.draft.value.difficulty))}
        </p>
        <Slider
          id="edit-difficulty"
          label={() => t(state.locale.value, "difficulty_label")}
          value={difficultyPosition}
          min={0}
          max={3}
          step={1}
          onChange={setDifficultyPosition}
          valueText={() =>
            t(state.locale.value, difficultyLabel(editor.draft.value.difficulty))
          }
        />
        <div className="difficulty-labels">
          <p>{t(state.locale.value, "difficulty_easy")}</p>
          <p>{t(state.locale.value, "difficulty_very_hard")}</p>
        </div>
      </div>
      <p className="editor-hint" when={editor.draft.value.custom_coins}>
        {t(state.locale.value, "coins_signed_hint")}
      </p>
      <p
        className="editor-hint"
        when={!editor.draft.value.custom_coins && !editor.draft.value.counter_enabled}
      >
        {t(
          state.locale.value,
          editor.draft.value.difficulty === 3
            ? "difficulty_earns_easy"
            : editor.draft.value.difficulty === 1
              ? "difficulty_earns_hard"
              : editor.draft.value.difficulty === 2
                ? "difficulty_earns_very_hard"
                : "difficulty_earns_medium"
        )}
      </p>
      <p
        className="editor-hint"
        when={!editor.draft.value.custom_coins && editor.draft.value.counter_enabled}
      >
        {t(state.locale.value, "coins_per_occurrence")}:{" "}
        {difficultyHalfCoins(editor.draft.value.difficulty) / 2}
      </p>
      <div className="editor-control">
        <p>{t(state.locale.value, "custom_coins")}</p>
        <button
          id="custom-coins"
          className="nav"
          aria-pressed={editor.draft.value.custom_coins}
          onClick={toggleCustomCoins}
        >
          {t(
            state.locale.value,
            editor.draft.value.custom_coins ? "toggle_on" : "toggle_off"
          )}
        </button>
      </div>
      <div when={editor.draft.value.custom_coins}>
        <Field
          id="edit-coins"
          label={() => t(state.locale.value, "coins_per_occurrence")}
          value={() => editor.coins.value}
          change={(value) => {
            editor.coins.value = value;
          }}
        />
      </div>
      <div className="editor-control">
        <p>{t(state.locale.value, "counter_mode")}</p>
        <button
          id="counter-mode"
          className="nav"
          aria-pressed={editor.draft.value.counter_enabled}
          onClick={toggleCounter}
        >
          {t(
            state.locale.value,
            editor.draft.value.counter_enabled ? "toggle_on" : "toggle_off"
          )}
        </button>
      </div>
      {!editor.before.value ? <TargetControl /> : undefined}
      <div className="editor-control">
        <p>{t(state.locale.value, "span_mode")}</p>
        <button
          id="span-mode"
          className="nav"
          aria-pressed={editor.draft.value.span}
          onClick={toggleSpan}
        >
          {t(state.locale.value, editor.draft.value.span ? "toggle_on" : "toggle_off")}
        </button>
      </div>
      <div
        when={editor.draft.value.span && !hasSpanStart(editor.draft.value.questions)}
      >
        <GoalFields
          id="span"
          answerType={5}
          goal={() => editor.draft.value.span_goal}
        />
      </div>
    </section>
  );
}

export function TargetControl() {
  return (
    <div className="editor-control" when={editor.draft.value.counter_enabled}>
      <label htmlFor="edit-target">{t(state.locale.value, "counter_target")}</label>
      <button
        id="target-minus"
        className="target-step mui-tonal"
        disabled={editor.target.value === "0"}
        onClick={() => stepTarget(-1)}
      >
        −
      </button>
      <input
        id="edit-target"
        className="field target-field"
        type="number"
        min={0}
        max={9999}
        maxLength={4}
        aria-label={t(state.locale.value, "counter_target")}
        value={editor.target.value}
        onInput={(value) => {
          editor.target.value = value;
        }}
      />
      <button
        id="target-plus"
        className="target-step mui-tonal"
        disabled={editor.target.value === "9999"}
        onClick={() => stepTarget(1)}
      >
        +
      </button>
    </div>
  );
}
