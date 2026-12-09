import { editor, save } from "./state";
import { writeStatus } from "../data/client";
import { state } from "../state";
import { t } from "../locale";
import { editorWidth } from "./layout";

export function EditorActions() {
  return (
    <section className="editor-actions" height={editor.error.value ? 92 : 64}>
      <div className="editor-divider" />
      <p className="editor-error" role="alert" when={editor.error.value !== ""}>
        {t(state.locale.value, editor.error.value)}
      </p>
      <div className="editor-footer" width={editorWidth()}>
        <button
          id="delete-habit"
          className="action danger"
          when={editor.before.value !== ""}
          disabled={writeStatus.value === "pending"}
          onClick={() => {
            state.dialog.value = "delete-habit";
          }}
        >
          {t(state.locale.value, "delete_habit_button")}
        </button>
        <button
          id="save-habit"
          className="action primary"
          disabled={writeStatus.value === "pending"}
          onClick={() => {
            save();
          }}
        >
          {t(state.locale.value, editor.before.value ? "save_button" : "create_button")}
        </button>
      </div>
    </section>
  );
}
