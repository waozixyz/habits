import { bounds, signal, viewport } from "ziran";
import { setting } from "../data/client";
import { integer } from "ziran/text/ascii";
import { measureTextWidth } from "ziran/ui/text-width";
import { dayLabel } from "./presentation";

export const dayTargetSize = 48;
export const previewNameWidth = signal(0);
const dayHeadings = [0, 1, 2, 3, 4, 5, 6].map((offset) =>
  measureTextWidth(`habit-day-label-${offset}`, () => dayLabel(offset))
);
export const dayHeadingMeasurements = dayHeadings.map((text) => text.measurements);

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

export function layout(): TableLayout {
  const rendered = renderedLayout;
  if (rendered !== undefined) {
    return rendered;
  }
  const measured = measuredLayout(bounds("habit-table-viewport")?.width ?? viewport().width - 56);
  renderedLayout = measured;
  return measured;
}

function minimumDayWidth(): number {
  let minimum = dayTargetSize;
  for (let i = 0; i < dayHeadings.length; i++) {
    minimum = Math.max(minimum, dayHeadings[i].width());
  }
  return Math.ceil(minimum);
}

// A cold mount measures the viewport and day headings together. Ziran
// resolves that read again before presenting the first frame, so no rows
// need to be constructed with provisional column widths.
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
