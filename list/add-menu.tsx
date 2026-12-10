import { focus, signal, viewport } from "ziran";
import { Icon } from "ziran/icons/icon";
import { Menu } from "ziran/mui/menu";
import { canAddHabit, editHabit } from "../editor/state";
import { t } from "../locale";
import { state } from "../state";
import { drag } from "./reorder";

const height = 52;
const inset = 16;
const open = signal(false);

export const addButtonClearance = height + 4;

function addLabel(): string {
  return t(state.locale.value, "add_button");
}

function addWidth(): number {
  return Math.min(184, Math.max(96, 60 + addLabel().length * 8));
}

export function AddMenu() {
  // A manual popover anchors Add to the viewport without taking list space.
  return (
    <div
      id="habit-add-overlay"
      className="ziran-popover habit-add-overlay"
      popover="manual"
      popoverOpen={!drag.moving.value}
      popoverPlacement="top-start"
      popoverX={Math.max(0, viewport().width - addWidth() - inset)}
      popoverY={Math.max(0, viewport().height - height - inset)}
      width={addWidth()}
    >
      <Menu
        id="add-habit"
        label={() => t(state.locale.value, "new_title")}
        trigger={() => (
          <div className="habit-add-label">
            <Icon id={() => 90} size={24} label={() => ""} />
            <p>{addLabel()}</p>
          </div>
        )}
        triggerClassName="mui-filled habit-add-button"
        placement="top-end"
        width={() => Math.min(248, viewport().width - 16)}
        disabled={() => !canAddHabit()}
        items={() => [
          { id: "quick", label: t(state.locale.value, "quick_add") },
          { id: "detailed", label: t(state.locale.value, "detailed_add") }
        ]}
        open={() => open.value}
        onOpenChange={(value) => {
          open.value = value;
        }}
        onSelect={(id) => {
          editHabit("", id === "quick");
          if (id === "quick" && state.screen.value === "editor") {
            focus("edit-name");
          }
        }}
      />
    </div>
  );
}

export function closeAddMenu(): boolean {
  if (open.value) {
    open.value = false;
    return true;
  }
  return false;
}
