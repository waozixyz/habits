import { Checkbox } from "ziran/mui/checkbox";
import { viewport } from "ziran";
import { Dialog, DialogBody, DialogActions } from "ziran/ui/dialog";
import { state } from "../state";
import { t } from "../locale";
import { editor } from "./state";
import { links } from "../links/client";
import {
  androidLauncher,
  choices,
  appLabel,
  appQuery,
  shortcutNames,
  toggleShortcut
} from "../links/shortcuts";
import { linkLabel } from "../links/sessions";
import {
  containsTarget,
  hasKey,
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

function selectedApps(): string {
  const ids = shortcutNames(editor.draft.value);
  let label = "";
  for (let i = 0; i < ids.length; i++) {
    label += (i > 0 ? ", " : "") + appLabel(ids[i]);
  }
  return label;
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
      <button
        id="choose-apps"
        className="mui-outlined"
        when={androidLauncher.value}
        aria-label={t(state.locale.value, "app_shortcuts")}
        onClick={() => {
          appQuery.value = "";
          state.dialog.value = "apps";
        }}
      >
        {t(state.locale.value, "app_shortcuts")} ↗
      </button>
      <p
        className="entry-muted"
        when={androidLauncher.value && shortcutNames(editor.draft.value).length > 0}
      >
        {selectedApps()}
      </p>
    </section>
  );
}

export function PracticePicker() {
  return (
    <Dialog
      id="practice-picker"
      scrollable
      open={() => state.dialog.value === "practices"}
      label={() => t(state.locale.value, "linked_practices_title")}
      width={() => Math.min(400, Math.max(0, viewport().width - 32))}
      onCancel={() => {
        state.dialog.value = "";
      }}
    >
      <h2>{t(state.locale.value, "linked_practices_title")}</h2>
      <DialogBody>
        <p
          className="entry-muted"
          when={hasUnresolvedTargets(editor.draft.value, links.value.targets)}
        >
          {t(state.locale.value, "links_unavailable")}
        </p>
        {links.value.targets.map((target) => (
          <div className="practice-choice" key={targetKey(target) || target.id}>
            <Checkbox
              id={`practice-${targetKey(target) || target.id}`}
              label={() => label(target)}
              checked={() => containsTarget(editor.draft.value, target)}
              disabled={() => blocks(target)}
              onChange={(checked) => {
                toggleTarget(editor.draft.value, target, checked);
              }}
            />
          </div>
        ))}
      </DialogBody>
      <DialogActions>
        <button
          when={hasUnresolvedTargets(editor.draft.value, links.value.targets)}
          className="mui-outlined"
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
      </DialogActions>
    </Dialog>
  );
}

export function AppPicker() {
  const close = () => {
    state.dialog.value = "";
  };
  const names = () => shortcutNames(editor.draft.value);
  return (
    <Dialog
      id="app-picker"
      open={() => state.dialog.value === "apps"}
      scrollable={true}
      label={() => t(state.locale.value, "app_shortcuts")}
      width={() => Math.min(420, Math.max(0, viewport().width - 32))}
      onCancel={close}
      closeLabel={() => t(state.locale.value, "close_button")}
    >
      <h2>{t(state.locale.value, "app_shortcuts")}</h2>
      <input
        id="app-search"
        type="search"
        className="field"
        value={appQuery.value}
        aria-label={t(state.locale.value, "name_label")}
        placeholder={t(state.locale.value, "name_label")}
        onInput={(text) => {
          appQuery.value = text;
        }}
      />
      <DialogBody>
        {choices(editor.draft.value).map((app) => (
          <div className="practice-choice app-choice" key={app.packageName}>
            <Checkbox
              label={() => app.label}
              id={"shortcut-" + app.packageName}
              checked={() => hasKey(names(), app.packageName)}
              disabled={() => names().length >= 64 && !hasKey(names(), app.packageName)}
              onChange={(checked) =>
                toggleShortcut(editor.draft.value, app.packageName, checked)
              }
            />
          </div>
        ))}
      </DialogBody>
      <DialogActions>
        <button id="apps-done" className="mui-filled" onClick={close}>
          {t(state.locale.value, "done_button")}
        </button>
      </DialogActions>
    </Dialog>
  );
}
