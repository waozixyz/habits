import { Popover } from "ziran/ui/popover";
import {
  drag,
  previewWidth,
  previewPosition,
  archiveDropBounds,
  overArchiveDrop
} from "./reorder";
import { state } from "../state";
import { findHabit } from "../habit/selectors";
import { HabitBadge } from "./habit-row";
import { ArchiveIcon } from "../components/archive-icon";
import { t } from "../locale";

function selected() {
  return findHabit(drag.active.value);
}

export function ReorderPreview() {
  return (
    <div>
      <div
        when={drag.active.value !== ""}
        onFrame={(time: number) => {
          if (state.screen.value === "overview") {
            return drag.frame(time);
          }
          drag.cancel();
          return true;
        }}
      />
      <Popover
        id="habit-drag-preview"
        open={() => drag.moving.value && selected() !== undefined}
        position={previewPosition}
        width={() => previewWidth.value}
        onClose={drag.cancel}
        className="habit-drag-preview"
      >
        <div className="habit-drag-face" aria-hidden={true}>
          <HabitBadge habit={() => selected()!} size={32} />
          <p when={previewWidth.value >= 80}>{selected()!.name}</p>
        </div>
      </Popover>
      <div
        id="habit-archive-drop"
        className={
          overArchiveDrop(drag.point.value)
            ? "ziran-popover habit-archive-drop habit-archive-drop-active"
            : "ziran-popover habit-archive-drop"
        }
        popover="manual"
        popoverOpen={drag.moving.value && state.screen.value === "overview"}
        onDismiss={drag.cancel}
        popoverPlacement="top-start"
        popoverX={archiveDropBounds().x}
        popoverY={archiveDropBounds().y}
        width={archiveDropBounds().width}
        height={archiveDropBounds().height}
        role="status"
      >
        <ArchiveIcon />
        <p>{t(state.locale.value, "habit_archive_button")}</p>
      </div>
    </div>
  );
}
