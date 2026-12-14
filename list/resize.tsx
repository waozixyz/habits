import { signal } from "ziran";
import type { ClickEvent, KeyEvent } from "ziran";
import { setSetting, recordOwner } from "../data/client";
import { canResizeNames, layout, maximumNameWidth, previewNameWidth } from "./layout";
import { state } from "../state";
import { t } from "../locale";

const dragging = signal(false);
let startX = 0,
  startWidth = 0,
  owner = -1;

function width(value: number): number {
  return Math.max(72, Math.min(maximumNameWidth(), Math.floor(value + 0.5)));
}

function begin(event: ClickEvent) {
  owner = recordOwner.value;
  startX = event.clientX;
  startWidth = layout().nameWidth;
  previewNameWidth.value = startWidth;
  dragging.value = true;
}

function move(event: ClickEvent): boolean {
  if (!dragging.value) {
    return false;
  }
  if (owner !== recordOwner.value) {
    cancel();
    return true;
  }
  const next = width(startWidth + event.clientX - startX);
  if (next === previewNameWidth.value) {
    return false;
  }
  previewNameWidth.value = next;
  return true;
}

function save() {
  if (owner !== recordOwner.value) {
    cancel();
    return;
  }
  if (!dragging.value) {
    return;
  }
  const value = previewNameWidth.value;
  dragging.value = false;
  setSetting("habits_name_width", String(value));
  previewNameWidth.value = 0;
}

function cancel() {
  dragging.value = false;
  previewNameWidth.value = 0;
}

function key(event: KeyEvent): boolean {
  let value = layout().nameWidth;
  if (event.key === "ArrowLeft") {
    value -= event.shiftKey ? 1 : 8;
  } else if (event.key === "ArrowRight") {
    value += event.shiftKey ? 1 : 8;
  } else if (event.key === "Home") {
    value = 72;
  } else if (event.key === "End") {
    value = maximumNameWidth();
  } else if (event.key === "Escape") {
    cancel();
    return true;
  } else {
    return false;
  }
  setSetting("habits_name_width", String(width(value)));
  return true;
}

export function columnResizeVisible(): boolean {
  return dragging.value || canResizeNames();
}

export function ColumnResize() {
  return (
    <button
      id="resize-habit-column"
      when={columnResizeVisible()}
      className="column-resize"
      role="separator"
      aria-orientation="vertical"
      aria-label={t(state.locale.value, "resize_habit_column")}
      title={t(state.locale.value, "resize_habit_column")}
      aria-valuemin={72}
      aria-valuemax={maximumNameWidth()}
      aria-valuenow={layout().nameWidth}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={save}
      onPointerCancel={cancel}
      onKeyDown={key}
    >
      <div className="column-resize-line" />
    </button>
  );
}
