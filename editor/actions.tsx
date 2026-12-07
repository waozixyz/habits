import { editor,save,cancel,discard } from "./state";
import { deleteHabit } from "../habit/actions";
import { state } from "../state";
import { t } from "../locale";

export function EditorActions() {
  return <section className="editor-actions">
    <div className="editor-footer" when={state.dialog.value===""}>
      <button id="delete-habit" className="action danger" when={editor.before.value!==""} onClick={()=>{state.dialog.value="delete-habit";}}>{t(state.locale.value,"delete_habit_button")}</button>
      <button id="save-habit" className="action primary" onClick={()=>{save();}}>{t(state.locale.value,editor.before.value ? "save_button" : "create_button")}</button>
      <button id="cancel-editor" className="nav" onClick={cancel}>{t(state.locale.value,"cancel_button")}</button>
    </div>
    <div role="dialog" aria-label={t(state.locale.value,"unsaved_message")} className="editor-dialog" when={state.dialog.value==="unsaved"}>
      <p>{t(state.locale.value,"unsaved_message")}</p>
      <button id="discard-editor" className="nav" onClick={discard}>{t(state.locale.value,"discard_button")}</button>
      <button id="keep-editor" className="nav" onClick={()=>{state.dialog.value="";}}>{t(state.locale.value,"keep_editing")}</button>
    </div>
    <div role="alertdialog" aria-label={t(state.locale.value,"delete_title")} className="editor-dialog" when={state.dialog.value==="delete-habit"}>
      <h2 className="mui-h6">{t(state.locale.value,"delete_title")}</h2>
      <p>{t(state.locale.value,"delete_message")}</p>
      <button id="confirm-delete-habit" className="action danger" onClick={()=>{if (!deleteHabit()) editor.error.value="results_write_failed";}}>{t(state.locale.value,"delete_button")}</button>
      <button id="cancel-delete-habit" className="nav" onClick={()=>{state.dialog.value="";}}>{t(state.locale.value,"cancel_button")}</button>
    </div>
  </section>;
}
