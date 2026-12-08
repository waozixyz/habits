import { editor,save,cancel } from "./state";
import { state } from "../state";
import { t } from "../locale";

export function EditorActions() {
  return <section className="editor-actions">
    <div className="editor-footer">
      <button id="delete-habit" className="action danger" when={editor.before.value!==""} onClick={()=>{state.dialog.value="delete-habit";}}>{t(state.locale.value,"delete_habit_button")}</button>
      <button id="save-habit" className="action primary" onClick={()=>{save();}}>{t(state.locale.value,editor.before.value ? "save_button" : "create_button")}</button>
      <button id="cancel-editor" className="nav" onClick={cancel}>{t(state.locale.value,"cancel_button")}</button>
    </div>
  </section>;
}
