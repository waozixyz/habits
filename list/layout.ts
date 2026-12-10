import { bounds, signal, viewport } from "ziran";
import { setting } from "../data/client";
import { integer } from "ziran/text/ascii";
import { measureTextWidth } from "ziran/ui/text-width";
import { dayLabel } from "./presentation";

export const dayTargetSize = 48;
const readableNameWidth = 136;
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

// The table scrolls horizontally when its four-day layout needs more room.
export function tableLayout(
  width: number,
  preferred = 150,
  minimumDayWidth = dayTargetSize
): TableLayout {
  const minimum = Math.max(dayTargetSize, Math.ceil(minimumDayWidth));
  const maximum = Math.max(72, minimum);
  let days = 7;
  while (days > 4 && width - preferred < days * minimum) {
    days--;
  }
  const dayWidth = Math.min(
    maximum,
    Math.max(minimum, Math.floor((width - preferred) / days))
  );
  const nameWidth = Math.max(
    Math.min(preferred, readableNameWidth),
    width - dayWidth * days
  );
  return { nameWidth, dayWidth, days };
}

export function savedNameWidth(text: string): number {
  const saved = text.length <= 9 ? integer(text) : NaN;
  return saved >= 72 && saved <= 320 ? saved : 150;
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
  const measured = measuredLayout();
  renderedLayout = measured;
  return measured;
}

function measuredLayout(): TableLayout {
  let minimum = dayTargetSize;
  for (let i = 0; i < dayHeadings.length; i++) {
    minimum = Math.max(minimum, dayHeadings[i].width());
  }
  const available = bounds("habit-table-viewport");
  return tableLayout(
    Math.max(0, available ? available.width : viewport().width - 56),
    previewNameWidth.value || savedNameWidth(setting("habits_name_width")),
    minimum
  );
}

export function tableContentWidth(): number {
  const table = layout();
  return table.nameWidth + table.dayWidth * table.days;
}

export function canResizeNames(): boolean {
  const table = layout();
  return (
    table.nameWidth + table.dayWidth * table.days <
    320 + 7 * Math.max(72, table.dayWidth)
  );
}
