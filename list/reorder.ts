import { bounds, signal, viewport } from "ziran";
import type { PointerEvent, KeyEvent } from "ziran";
import { dragGesture } from "ziran/ui/drag";
import { scrollBy } from "ziran/scroll/index";
import type { DragPoint } from "ziran/ui/drag";
import { habits, findHabit } from "../habit/selectors";
import { archiveHabit, reorderHabit } from "../habit/actions";
import { reorderedHabits } from "../habit/order";
import { openHistory } from "../history/state";
import { state } from "../state";
import { activeHabits, retainHabit } from "./window";
import { orderPreview } from "./order-preview";
import { model, recordOwner, writeStatus } from "../data/client";
import type { Records } from "../data/records";

export const previewWidth = signal(150);
let grabX = 0,
  grabY = 0;
let departureOwner = -1;
let departureRecords: Records | undefined;
let departurePosition = -1;
let dropPosition = -1;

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

export function habitArchiveDropVisible(): boolean {
  return drag.moving.value && state.screen.value === "overview";
}

export function archiveDropBounds() {
  const view = viewport();
  const width = Math.max(0, Math.min(272, view.width - 32));
  return {
    x: Math.floor((view.width - width) / 2),
    y: view.height - 66,
    width,
    height: 50
  };
}

export function overArchiveDrop(point: DragPoint): boolean {
  return contains(archiveDropBounds(), point);
}

function validDrag(): boolean {
  return (
    state.screen.value === "overview" &&
    departureOwner === recordOwner.value &&
    departureRecords === model.value &&
    writeStatus.value !== "pending"
  );
}

function target(id: string, point: DragPoint) {
  dropPosition = -1;
  const row = findHabit(id);
  if (!row || !validDrag() || overArchiveDrop(point)) {
    return;
  }
  const table = bounds("habit-drop-list"),
    view = viewport();
  if (
    !table ||
    point.x < table.x ||
    point.x >= table.x + table.width ||
    point.y < Math.max(0, table.y) ||
    point.y >= Math.min(view.height, table.y + table.height)
  ) {
    return;
  }
  const all = activeHabits();
  let source = -1;
  for (let i = 0; i < all.length; i++) {
    if (all[i].id === id) {
      source = i;
    }
  }
  if (source < 0) {
    return;
  }
  dropPosition = source;
  for (let i = 0; i < all.length; i++) {
    const box = bounds(`habit-row-${all[i].id}`);
    if (!contains(box, point) || i === source || !box) {
      continue;
    }
    if (
      (i < source && point.y >= box.y + box.height / 2) ||
      (i > source && point.y < box.y + box.height / 2)
    ) {
      return;
    }
    orderPreview.value = reorderedHabits(all, id, i, "move");
    dropPosition = i;
    return;
  }
}

const gesture = dragGesture({
  scrollBy: (pixels) => scrollBy(pixels, "habit-drop-list"),
  tap: (id: string) => {
    const row = findHabit(id);
    if (!row) {
      return;
    }
    retainHabit(id);
    openHistory(id);
  },
  move: target,
  drop: (id: string, point: DragPoint) => {
    if (validDrag() && overArchiveDrop(point)) {
      archiveHabit(id);
    } else {
      target(id, point);
      if (dropPosition >= 0 && dropPosition !== departurePosition) {
        reorderHabit(id, dropPosition, "move");
      }
    }
    clearPreview();
  },
  edge: () => {
    const table = bounds("habit-drop-list");
    const view = viewport();
    const point = gesture.point.value;
    const box = archiveDropBounds();
    // Keep an autoscroll band above Archive, and pause scrolling over the target.
    const bottom = overArchiveDrop(point)
      ? view.height + 48
      : point.x >= box.x && point.x < box.x + box.width && point.y < box.y
        ? box.y
        : Math.min(view.height, table ? table.y + table.height : view.height);
    return { top: Math.max(0, table ? table.y : 0), bottom };
  }
});

function clearPreview() {
  if (orderPreview.value.length > 0) {
    orderPreview.value = [];
  }
  dropPosition = -1;
}

export const drag = {
  active: gesture.active,
  moving: gesture.moving,
  point: gesture.point,
  start: gesture.start,
  move: gesture.move,
  // A finger that moves before it holds a habit scrolls the list instead.
  yields: () => !gesture.moving.value,
  click: gesture.click,
  release: (event: PointerEvent) => {
    gesture.release(event);
    if (gesture.active.value === "") {
      clearPreview();
    }
  },
  cancel: () => {
    gesture.cancel();
    clearPreview();
  },
  frame: (time: number): boolean => {
    if (gesture.active.value === "") {
      return false;
    }
    if (departureOwner !== recordOwner.value || departureRecords !== model.value) {
      gesture.cancel();
      clearPreview();
      return true;
    }
    return gesture.frame(time);
  }
};

export function beginReorder(id: string, event: PointerEvent) {
  const row = findHabit(id);
  if (!row || row.deactivated || writeStatus.value === "pending") {
    return;
  }
  const box = bounds(`habit-name-${id}`);
  if (!box) {
    return;
  }
  retainHabit(id);
  grabX = event.clientX - box.x;
  grabY = event.clientY - box.y;
  previewWidth.value = box.width;
  clearPreview();
  departureOwner = recordOwner.value;
  departureRecords = model.value;
  departurePosition = activePosition(id);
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
