import { editor, setHabitText, cancel, save } from "../editor/state";
import { state } from "../state";
import { t } from "../locale";
import { Field } from "../components/field";
import { Questions } from "../editor/questions";
import { ScheduleEditor } from "../editor/schedule";
import { Appearance } from "../editor/appearance";
import { editorWidth, editorHeight } from "../editor/layout";
import { IconButton } from "../components/icon-button";
import { TrackingControls } from "../editor/tracking-controls";
import { EditorActions } from "../editor/actions";
import { EditorConfirmation } from "../editor/confirmation";
import { LinkedPractices, PracticePicker } from "../editor/linked-practices";

export function Editor() {
  return (
    <section
      className="editor-screen"
      height={editor.quick.value ? undefined : editorHeight()}
      when={state.screen.value === "editor"}
    >
      <div className="editor-titlebar">
        <IconButton
          id="cancel-editor"
          icon={21}
          label={() => t(state.locale.value, "back_button")}
          onClick={cancel}
        />
        <h1 className="title">
          {t(
            state.locale.value,
            editor.quick.value
              ? "quick_add"
              : editor.before.value
                ? "edit_title"
                : "new_title"
          )}
        </h1>
      </div>
      <form
        className="quick-habit-form"
        when={editor.quick.value}
        onSubmit={() => {
          save();
        }}
      >
        <div className="editor-body">
          <div className="editor-content" width={editorWidth()}>
            <HabitName />
          </div>
        </div>
        <EditorActions submit={true} />
      </form>
      <div className="editor-body" id="editor-body" when={!editor.quick.value}>
        <div className="editor-content" width={editorWidth()}>
          <HabitName />
          <Field
            id="edit-description"
            multiline
            label={() => t(state.locale.value, "description_label")}
            value={() => editor.draft.value.description}
            change={(value) => setHabitText("description", value)}
          />
          <Appearance />
          <TrackingControls />
          <LinkedPractices />
          <ScheduleEditor />
          <Questions />
          <PracticePicker />
        </div>
      </div>
      <EditorActions />
      <EditorConfirmation />
    </section>
  );
}

function HabitName() {
  return (
    <Field
      id="edit-name"
      label={() => t(state.locale.value, "name_label")}
      value={() => editor.draft.value.name}
      change={(value) => setHabitText("name", value)}
    />
  );
}
