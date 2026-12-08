import { Popover } from "../../../../modules/ui/popover";
import { drag, previewWidth, previewPosition } from "./reorder";
import { state } from "../state";
import { findHabit } from "../habit/selectors";
import { HabitBadge } from "./habit-row";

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
    </div>
  );
}
