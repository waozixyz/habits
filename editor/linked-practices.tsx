import { viewport } from "ziran/ui";
import { Dialog } from "../../../../modules/ui/dialog";
import { state } from "../state";
import { t } from "../locale";
import { editor } from "./state";
import { links } from "../links/client";
import { linkLabel } from "../links/sessions";
import {
  containsTarget,
  hasLinkedTargets,
  hasUnresolvedTargets,
  targetKey,
  toggleTarget
} from "../links/targets";
import type { LinkTarget } from "../data/records";
import "../links/sessions.css";

function selectedPractices(): string {
  let text = "";
  const targets = links.value.targets;
  for (let i = 0; i < targets.length; i++) {
    if (containsTarget(editor.draft.value, targets[i])) {
      text += (text ? ", " : "") + label(targets[i]);
    }
  }
  return text;
}

function label(target: LinkTarget): string {
  return linkLabel(target, (key) => t(state.locale.value, key));
}

function blocks(target: LinkTarget): boolean {
  if (target.exclusive === true) {
    return false;
  }
  const targets = links.value.targets;
  for (let i = 0; i < targets.length; i++) {
    if (
      targets[i].exclusive === true &&
      containsTarget(editor.draft.value, targets[i])
    ) {
      return true;
    }
  }
  return false;
}

export function LinkedPractices() {
  return (
    <section className="field-group linked-practices">
      <h2 className="editor-label">{t(state.locale.value, "link_practices")}</h2>
      <button
        id="choose-practices"
        className="mui-outlined"
        disabled={
          links.value.targets.length === 0 && !hasLinkedTargets(editor.draft.value)
        }
        onClick={() => {
          state.dialog.value = "practices";
        }}
      >
        {selectedPractices() || t(state.locale.value, "linked_practices_title")}
      </button>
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
      <p
        className="entry-muted"
        when={hasUnresolvedTargets(editor.draft.value, links.value.targets)}
      >
        {t(state.locale.value, "links_unavailable")}
      </p>
      {links.value.targets.map((target) => (
        <label className="practice-choice" key={targetKey(target) || target.id}>
          <input
            id={`practice-${targetKey(target) || target.id}`}
            type="checkbox"
            checked={containsTarget(editor.draft.value, target)}
            disabled={blocks(target)}
            onChange={(checked) => {
              toggleTarget(editor.draft.value, target, checked);
            }}
          />
          <span>{label(target)}</span>
        </label>
      ))}
      <button
        when={hasUnresolvedTargets(editor.draft.value, links.value.targets)}
        className="mui-text"
        onClick={() => {
          editor.draft.value.sync_activity = 0;
          if (editor.draft.value.linked_targets !== undefined) {
            editor.draft.value.linked_targets = [];
          }
        }}
      >
        {t(state.locale.value, "clear_button")}
      </button>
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
