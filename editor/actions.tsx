import { editor, save, cancel } from "./state";
import { writeStatus } from "../data/client";
import { state } from "../state";
import { t } from "../locale";
import { editorWidth } from "./layout";

export function EditorActions(props: { submit?: boolean }) {
  return (
    <section
      className="editor-actions"
      height={64}
      when={editor.quick.value === !!props.submit}
    >
      <div className="editor-divider" />
      <div className="editor-footer" width={editorWidth()}>
        <button
          type="button"
          id="cancel-habit"
          className="action mui-outlined"
          when={editor.before.value !== ""}
          disabled={writeStatus.value === "pending"}
          onClick={cancel}
        >
          {t(state.locale.value, "cancel_button")}
        </button>
        <button
          id="save-habit"
          className="action primary mui-filled"
          type={props.submit ? "submit" : "button"}
          disabled={writeStatus.value === "pending"}
          onClick={
            props.submit
              ? undefined
              : () => {
                  save();
                }
          }
        >
          {t(state.locale.value, editor.before.value ? "save_button" : "create_button")}
        </button>
      </div>
    </section>
  );
}

export function DeleteHabit() {
  return (
    <button
      id="delete-habit"
      className="action danger mui-tonal mui-error"
      when={editor.before.value !== ""}
      disabled={writeStatus.value === "pending"}
      onClick={() => {
        state.dialog.value = "delete-habit";
      }}
    >
      {t(state.locale.value, "delete_habit_button")}
    </button>
  );
}
