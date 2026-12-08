import { viewport } from "ziran/ui";
import { Dialog } from "../../../../modules/ui/dialog";
import { state } from "../state";
import { t } from "../locale";
import { editor } from "./state";
import { practices, diary, selectPractice } from "../links/rules";
import "../links/sessions.css";

function selectedPractices(): string {
  let text = "";
  for (let i = 0; i < practices.length; i++) {
    if ((editor.draft.value.sync_activity & practices[i].mask) !== 0) {
      text += (text ? ", " : "") + t(state.locale.value, practices[i].key);
    }
  }
  return text;
}

export function LinkedPractices() {
  return (
    <section className="field-group linked-practices">
      <h2 className="editor-label">{t(state.locale.value, "link_practices")}</h2>
      <button
        id="choose-practices"
        className="mui-outlined"
        onClick={() => {
          state.dialog.value = "practices";
        }}
      >
        {selectedPractices() || t(state.locale.value, "linked_practices_title")}
      </button>
      <p className="entry-muted">{t(state.locale.value, "link_practices_hint")}</p>
    </section>
  );
}

export function PracticePicker() {
  return (
    <Dialog
      id="practice-picker"
      open={() => state.dialog.value === "practices"}
      label={() => t(state.locale.value, "linked_practices_title")}
      width={() => Math.min(400, Math.max(0, viewport().width - 32))}
      onCancel={() => {
        state.dialog.value = "";
      }}
    >
      <h2>{t(state.locale.value, "linked_practices_title")}</h2>
      {practices.map((practice) => (
        <label className="practice-choice" key={practice.key}>
          <input
            id={`practice-${practice.mask}`}
            type="checkbox"
            checked={(editor.draft.value.sync_activity & practice.mask) !== 0}
            disabled={
              practice.mask !== diary &&
              (editor.draft.value.sync_activity & diary) !== 0
            }
            onChange={(checked) => {
              editor.draft.value.sync_activity = selectPractice(
                editor.draft.value.sync_activity,
                practice.mask,
                checked
              );
            }}
          />
          <span>{t(state.locale.value, practice.key)}</span>
        </label>
      ))}
      <button
        id="practices-done"
        className="mui-filled"
        onClick={() => {
          state.dialog.value = "";
        }}
      >
        {t(state.locale.value, "done_button")}
      </button>
    </Dialog>
  );
}
