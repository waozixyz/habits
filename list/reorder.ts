import { bounds, signal, viewport } from "ziran/ui";
import type { PointerEvent, KeyEvent } from "ziran/ui";
import { scrollBy } from "../../../../modules/scroll";
import { dragGesture } from "../../../../modules/ui/drag";
import type { DragPoint } from "../../../../modules/ui/drag";
import { habits, findHabit } from "../habit/selectors";
import { reorderHabit } from "../habit/actions";
import { openHistory } from "../history/state";
import { state } from "../state";
import { retainHabit } from "./window";

export const dropPosition = signal(-1),
  dropInactive = signal(false),
  dropId = signal(""),
  dropAtEnd = signal(false),
  previewWidth = signal(150);
let grabX = 0,
  grabY = 0;

function contains(
  box: { x: number; y: number; width: number; height: number } | undefined,
  point: DragPoint
): boolean {
  return (
    box !== undefined &&
    point.x >= box.x &&
    point.x < box.x + box.width &&
    point.y >= box.y &&
    point.y < box.y + box.height
  );
}

function target(id: string, point: DragPoint) {
  dropPosition.value = -1;
  dropInactive.value = false;
  dropId.value = "";
  dropAtEnd.value = false;
  const row = findHabit(id);
  if (!row || state.screen.value !== "overview") {
    return;
  }
  if (contains(bounds("habit-drop-inactive"), point)) {
    dropInactive.value = !row.deactivated;
    return;
  }
  const table = bounds("habit-drop-list"),
    view = viewport();
  if (
    !table ||
    point.x < table.x ||
    point.x >= table.x + table.width ||
    point.y < Math.max(0, table.y) ||
    point.y >= view.height
  ) {
    return;
  }
  const all = habits();
  let position = 0;
  for (let i = 0; i < all.length; i++) {
    if (!all[i].deactivated) {
      if (contains(bounds(`habit-row-${all[i].id}`), point)) {
        dropPosition.value = position;
        dropId.value = all[i].id;
        return;
      }
      position++;
    }
  }
  dropPosition.value = position;
  dropAtEnd.value = true;
}

export const drag = dragGesture({
  tap: (id: string) => {
    const row = findHabit(id);
    if (!row) {
      return;
    }
    if (row.deactivated) {
      openHistory(id);
    } else {
      state.expandedId.value = state.expandedId.value === id ? "" : id;
    }
  },
  move: target,
  drop: (id: string, point: DragPoint) => {
    target(id, point);
    const row = findHabit(id);
    if (!row) {
      return;
    }
    if (dropInactive.value) {
      reorderHabit(id, 0, "deactivate", () => {
        if (state.screen.value === "overview" && state.expandedId.value === id) {
          state.expandedId.value = "";
          scrollBy(-2147483648);
        }
      });
    } else if (dropPosition.value >= 0) {
      reorderHabit(id, dropPosition.value, row.deactivated ? "activate" : "move");
    }
    dropPosition.value = -1;
    dropInactive.value = false;
    dropId.value = "";
    dropAtEnd.value = false;
  },
  edge: () => {
    const table = bounds("habit-drop-list");
    return { top: Math.max(0, table ? table.y : 0), bottom: viewport().height };
  }
});

export function beginReorder(id: string, event: PointerEvent) {
  const row = findHabit(id);
  if (!row) {
    return;
  }
  const box = bounds(row.deactivated ? `inactive-${id}` : `habit-name-${id}`);
  if (!box) {
    return;
  }
  retainHabit(id);
  grabX = event.clientX - box.x;
  grabY = event.clientY - box.y;
  previewWidth.value = box.width;
  dropPosition.value = -1;
  dropInactive.value = false;
  dropId.value = "";
  dropAtEnd.value = false;
  drag.start(id, event);
}

export function previewPosition(): DragPoint {
  return { x: drag.point.value.x - grabX, y: drag.point.value.y - grabY };
}

export function activePosition(id: string): number {
  const all = habits();
  let position = 0;
  for (let i = 0; i < all.length; i++) {
    if (!all[i].deactivated) {
      if (all[i].id === id) {
        return position;
      }
      position++;
    }
  }
  return -1;
}

export function reorderKey(id: string, event: KeyEvent): boolean {
  if (event.key === "Escape" && drag.active.value) {
    drag.cancel();
    return true;
  }
  if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) {
    return false;
  }
  retainHabit(id);
  const at = activePosition(id);
  if (at < 0) {
    return false;
  }
  const next = at + (event.key === "ArrowUp" ? -1 : 1);
  let count = 0;
  const all = habits();
  for (let i = 0; i < all.length; i++) {
    if (!all[i].deactivated) {
      count++;
    }
  }
  if (next >= 0 && next < count) {
    reorderHabit(id, next, "move");
  }
  return true;
}
