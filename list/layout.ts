import { bounds, signal, viewport } from "ziran/ui";
import { setting } from "../data/client";
import { integer } from "../../../../modules/text/ascii";
import { measureTextWidth } from "../../../../modules/ui/text-width";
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
  names: boolean;
}

// The original table keeps four to seven days, then hides names on narrow screens.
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
  let dayWidth = Math.min(
    maximum,
    Math.max(minimum, Math.floor((width - preferred) / days))
  );
  let nameWidth = width - dayWidth * days;
  if (nameWidth >= 72) {
    return { nameWidth, dayWidth, days, names: true };
  }
  days = Math.min(7, Math.max(4, Math.floor((width - 36) / minimum)));
  dayWidth = Math.min(
    maximum,
    Math.max(0, Math.floor(width / days)),
    Math.max(1, Math.floor((width - 36) / days))
  );
  nameWidth = Math.max(0, width - dayWidth * days);
  return { nameWidth, dayWidth, days, names: false };
}

export function savedNameWidth(text: string): number {
  const saved = text.length <= 9 ? integer(text) : NaN;
  return saved >= 72 && saved <= 320 ? saved : 150;
}

export function layout(): TableLayout {
  let minimum = dayTargetSize;
  for (let i = 0; i < dayHeadings.length; i++) {
    minimum = Math.max(minimum, dayHeadings[i].width());
  }
  const content = bounds("habit-table-content");
  return tableLayout(
    Math.max(0, content ? content.width : viewport().width - 56),
    previewNameWidth.value || savedNameWidth(setting("habits_name_width")),
    minimum
  );
}

export function canResizeNames(): boolean {
  const table = layout();
  return (
    table.nameWidth + table.dayWidth * table.days <
    320 + 7 * Math.max(72, table.dayWidth)
  );
}
