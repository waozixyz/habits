import { focus, signal, viewport } from "ziran";
import { Icon } from "ziran/icons/icon";
import { Menu } from "ziran/mui/menu";
import { canAddHabit, editHabit } from "../editor/state";
import { t } from "../locale";
import { state } from "../state";
import { drag } from "./reorder";

/** A host can build the menu while nobody touches the app. */
export const addMenuOpen = signal(false);

export function AddMenu() {
  return (
    <Menu
      id="add-habit"
      label={() => t(state.locale.value, "new_title")}
      trigger={() => <Icon id={() => 90} size={24} label={() => ""} />}
      triggerClassName="mui-filled habit-add-button"
      placement="bottom-start"
      width={() => Math.min(248, viewport().width - 32)}
      disabled={() => !canAddHabit() || drag.moving.value}
      items={() => [
        { id: "quick", label: t(state.locale.value, "quick_add") },
        { id: "detailed", label: t(state.locale.value, "detailed_add") }
      ]}
      open={() => addMenuOpen.value}
      onOpenChange={(value) => {
        addMenuOpen.value = value;
      }}
      onSelect={(id) => {
        editHabit("", id === "quick");
        if (id === "quick" && state.screen.value === "editor") {
          focus("edit-name");
        }
      }}
    />
  );
}

export function closeAddMenu(): boolean {
  if (addMenuOpen.value) {
    addMenuOpen.value = false;
    return true;
  }
  return false;
}
