import { editor,setField } from "../editor/state";
import { state } from "../state";
import { t } from "../locale";
import { Field } from "../components/field";
import { Questions } from "../editor/questions";
import { ScheduleEditor } from "../editor/schedule";
import { Appearance } from "../editor/appearance";
import { editorWidth } from "../editor/layout";
import { TrackingControls } from "../editor/tracking-controls";
import { EditorActions } from "../editor/actions";
import {EditorConfirmation} from "../editor/confirmation";
import {LinkedPractices,PracticePicker} from "../editor/linked-practices";

export function Editor() {
  return <section className="editor-screen" when={state.screen.value==="editor"}>
    <div className="editor-content" width={editorWidth()}>
    <h1 className="title">{t(state.locale.value,editor.before.value ? "edit_title" : "new_title")}</h1>
    <div>
    <Field id="edit-name" label={()=>t(state.locale.value,"name_label")} value={()=>editor.draft.value.name} change={value=>setField("name",value)}/>
    <Field id="edit-description" multiline label={()=>t(state.locale.value,"description_label")} value={()=>editor.draft.value.description} change={value=>setField("description",value)}/>
    <Appearance/>
    <TrackingControls/>
    <LinkedPractices/>
    <ScheduleEditor/>
    <Questions/>
    </div>
    <p role="alert" when={editor.error.value!==""}>{t(state.locale.value,editor.error.value)}</p>
    <EditorActions/>
    <PracticePicker/>
    </div>
    <EditorConfirmation/>
  </section>;
}
