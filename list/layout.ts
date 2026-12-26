import { bounds, signal, viewport } from "ziran";
import { setting } from "../data/client";
import { integer } from "ziran/text/ascii";
export const dayTargetSize = 48;
export const previewNameWidth = signal(0);

export interface TableLayout {
  nameWidth: number;
  dayWidth: number;
  days: number;
}

// Keep today reachable even when the user gives the name column all remaining space.
export function tableLayout(
  width: number,
  preferred = 150,
  minimumDayWidth = dayTargetSize
): TableLayout {
  const minimum = Math.max(dayTargetSize, Math.ceil(minimumDayWidth));
  const name = Math.max(0, Math.min(Math.max(72, preferred), width - minimum));
  const days = Math.max(1, Math.min(7, Math.floor((width - name) / minimum)));
  const dayWidth = Math.max(minimum, Math.floor((width - name) / days));
  const nameWidth = Math.max(0, width - dayWidth * days);
  return { nameWidth, dayWidth, days };
}

export function savedNameWidth(text: string): number {
  const saved = text.length <= 9 ? integer(text) : NaN;
  return saved >= 72 ? saved : 150;
}

let renderedLayout: TableLayout | undefined;

export function beginTableRender(): boolean {
  renderedLayout = undefined;
  return true;
}

// Main padding (16), table padding (12) and border (1) on each side.
export function initialTableWidth(): number {
  return Math.max(0, viewport().width - 2 * (16 + 12 + 1));
}

export function layout(): TableLayout {
  const rendered = renderedLayout;
  if (rendered !== undefined) {
    return rendered;
  }
  const measured = measuredLayout(bounds("habit-table-viewport")?.width ?? initialTableWidth());
  renderedLayout = measured;
  return measured;
}

function minimumDayWidth(): number {
  return Math.max(dayTargetSize, bounds("habit-heading-width")?.width ?? 0);
}

// Layout verifies the container and all seven headings before painting.
// A different host width or a wider translation triggers a correction.
export function measureTable(): boolean {
  const available = bounds("habit-table-viewport");
  if (available === undefined) return false;
  renderedLayout = measuredLayout(available.width);
  return true;
}

function measuredLayout(width: number): TableLayout {
  return tableLayout(
    Math.max(0, width),
    previewNameWidth.value || savedNameWidth(setting("habits_name_width")),
    minimumDayWidth()
  );
}

export function tableContentWidth(): number {
  const table = layout();
  return table.nameWidth + table.dayWidth * table.days;
}

export function maximumNameWidth(): number {
  return Math.max(72, tableContentWidth() - minimumDayWidth());
}

export function canResizeNames(): boolean {
  return maximumNameWidth() > 72;
}
