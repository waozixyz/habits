import { editor } from "./state";
import { editorWidth } from "./layout";
import { palette, pickerRows, colorSlots, iconSlots } from "./pickers";
import { state } from "../state";
import { t } from "../locale";
import { HabitIcon } from "../icons/habit-icon";
import { habitColor } from "../list/presentation";
import { shownIcon } from "../links/rules";

function colorSelected(index: number): boolean {
  if (index < 0) {
    return false;
  }
  const color = palette[index],
    draft = editor.draft.value;
  return (
    draft.color_r === color.r && draft.color_g === color.g && draft.color_b === color.b
  );
}

function color(index: number): string {
  if (index < 0) {
    return "#f1f1f1";
  }
  const swatch = palette[index];
  return habitColor({ color_r: swatch.r, color_g: swatch.g, color_b: swatch.b });
}

function chooseColor(index: number) {
  if (index < 0) {
    editor.moreColors.value = true;
    return;
  }
  const swatch = palette[index];
  editor.draft.value.color_r = swatch.r;
  editor.draft.value.color_g = swatch.g;
  editor.draft.value.color_b = swatch.b;
}

export function Appearance() {
  return (
    <section className="editor-appearance">
      <h2 className="editor-label">{t(state.locale.value, "color_label")}</h2>
      <div role="group" aria-label={t(state.locale.value, "color_label")}>
        {pickerRows(colorSlots(editor.moreColors.value), editorWidth()).map(
          (row, index) => (
            <div className="picker-row" key={`colors-${index}`}>
              {row.map((slot) => (
                <button
                  id={`color-${slot}`}
                  key={`color-${slot}`}
                  className="picker-button"
                  bg={color(slot)}
                  border={
                    colorSelected(slot)
                      ? "2px solid var(--fg)"
                      : "2px solid transparent"
                  }
                  aria-label={
                    slot < 0
                      ? t(state.locale.value, "load_more_button")
                      : `${t(state.locale.value, "color_label")} ${slot + 1}`
                  }
                  aria-pressed={colorSelected(slot)}
                  onClick={() => chooseColor(slot)}
                >
                  {slot < 0 ? "…" : ""}
                </button>
              ))}
            </div>
          )
        )}
      </div>
      <h2 className="editor-label">{t(state.locale.value, "icon_label")}</h2>
      <div role="group" aria-label={t(state.locale.value, "icon_label")}>
        {pickerRows(
          iconSlots(editorWidth(), editor.moreIcons.value, editor.draft.value.icon),
          editorWidth()
        ).map((row, index) => (
          <div className="picker-row" key={`icons-${index}`}>
            {row.map((slot) => (
              <button
                id={`icon-${slot}`}
                key={`icon-${slot}`}
                className="picker-button"
                bg={slot === editor.draft.value.icon ? "#00864b" : "#f1f1f1"}
                aria-label={
                  slot === -2
                    ? t(state.locale.value, "load_more_button")
                    : `${t(state.locale.value, "icon_label")} ${slot}`
                }
                aria-pressed={slot === editor.draft.value.icon}
                onClick={() => {
                  if (slot === -2) {
                    editor.moreIcons.value = true;
                  } else {
                    editor.draft.value.icon = slot;
                  }
                }}
              >
                <p when={slot === -2}>…</p>
                <HabitIcon
                  id={() =>
                    slot === -2 ? 0 : shownIcon(slot, editor.draft.value.sync_activity)
                  }
                  name={() => editor.draft.value.name}
                  size={24}
                  color={() =>
                    slot === editor.draft.value.icon ? "#ffffff" : "#0b0b0b"
                  }
                />
              </button>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
