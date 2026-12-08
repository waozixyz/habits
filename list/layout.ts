import { signal, viewport } from "ziran/ui";
import { setting } from "../data/client";

export const previewNameWidth = signal(0);

export interface TableLayout {
  nameWidth: number;
  dayWidth: number;
  days: number;
  names: boolean;
}

// The original table keeps four to seven days, then hides names on narrow screens.
export function tableLayout(width: number, preferred = 150): TableLayout {
  let days = 7;
  while (days > 4 && width - preferred < days * 30) {
    days--;
  }
  let nameWidth = Math.min(preferred, Math.max(36, width - days * 30));
  let dayWidth = Math.max(1, Math.floor((width - nameWidth) / days));
  if (nameWidth >= 72) {
    return { nameWidth, dayWidth, days, names: true };
  }
  days = Math.min(7, Math.max(4, Math.floor((width - 36) / 30)));
  dayWidth = Math.min(72, Math.max(1, Math.floor((width - 36) / days)));
  nameWidth = width - dayWidth * days;
  return { nameWidth, dayWidth, days, names: false };
}

export function layout(): TableLayout {
  const text = setting("habits_name_width");
  let saved = 0;
  for (let i = 0; i < text.length; i++) {
    const digit = text.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9) {
      saved = 0;
      break;
    }
    saved = saved * 10 + digit;
  }
  return tableLayout(
    Math.max(0, viewport().width - 56),
    previewNameWidth.value || (saved >= 72 && saved <= 320 ? saved : 150)
  );
}
