import { editor,setField,save,cancel,discard } from "../editor/state";
import { state } from "../state";
import { t } from "../locale";
import { Field } from "../components/field";
import { Questions } from "../editor/questions";
import { ScheduleEditor } from "../editor/schedule";
import { Appearance } from "../editor/appearance";
import { editorWidth } from "../editor/layout";

export function Editor() {
  return <section className="editor-screen" when={state.screen.value==="editor"}>
    <div className="editor-content" width={editorWidth()}>
    <h1 className="title">{t(state.locale.value,editor.before.value ? "edit_title" : "new_title")}</h1>
    <Field id="edit-name" label={()=>t(state.locale.value,"name_label")} value={()=>editor.draft.value.name} change={value=>setField("name",value)}/>
    <Field id="edit-description" multiline label={()=>t(state.locale.value,"description_label")} value={()=>editor.draft.value.description} change={value=>setField("description",value)}/>
    <Appearance/>
    <div className="row">
      <p>{t(state.locale.value,"difficulty_label")}</p>
      <button className="nav" onClick={()=>setField("difficulty",(editor.draft.value.difficulty+1)%4)}>{t(state.locale.value,editor.draft.value.difficulty===3 ? "difficulty_easy" : editor.draft.value.difficulty===0 ? "difficulty_medium" : editor.draft.value.difficulty===1 ? "difficulty_hard" : "difficulty_very_hard")}</button>
      <button className="nav" onClick={()=>setField("counter_enabled",!editor.draft.value.counter_enabled)} aria-pressed={editor.draft.value.counter_enabled}>{t(state.locale.value,"counter_mode")} {editor.draft.value.counter_enabled ? "✓" : ""}</button>
    </div>
    <Field id="edit-target" type="number" label={()=>t(state.locale.value,"counter_target")} value={()=>editor.target.value} change={value=>{editor.target.value=value;}} min={0} max={9999}/>
    <div className="row">
      <button className="nav" onClick={()=>setField("custom_coins",!editor.draft.value.custom_coins)} aria-pressed={editor.draft.value.custom_coins}>{t(state.locale.value,"custom_coins")} {editor.draft.value.custom_coins ? "✓" : ""}</button>
      <button className="nav" onClick={()=>setField("span",!editor.draft.value.span)} aria-pressed={editor.draft.value.span}>{t(state.locale.value,"span_mode")} {editor.draft.value.span ? "✓" : ""}</button>
    </div>
    <Field id="edit-coins" label={()=>t(state.locale.value,"coins_per_occurrence")} value={()=>editor.coins.value} change={value=>{editor.coins.value=value;}}/>
    <Field id="edit-reminder" type="number" min={0} max={23} label={()=>t(state.locale.value,"reminder_label")} value={()=>editor.reminder.value} change={value=>{editor.reminder.value=value;}}/>
    <ScheduleEditor/>
    <Questions/>
    <p role="alert" when={editor.error.value!==""}>{t(state.locale.value,editor.error.value)}</p>
    <div className="row">
      <button id="save-habit" className="action primary" onClick={()=>{save();}}>{t(state.locale.value,"save_button")}</button>
      <button className="nav" onClick={cancel}>{t(state.locale.value,"cancel_button")}</button>
    </div>
    <div role="dialog" className="guide-card" when={state.dialog.value==="unsaved"}>
      <p>{t(state.locale.value,"unsaved_message")}</p>
      <button className="nav" onClick={discard}>{t(state.locale.value,"discard_button")}</button>
      <button className="nav" onClick={()=>{state.dialog.value="";}}>{t(state.locale.value,"keep_editing")}</button>
    </div>
    </div>
  </section>;
}
