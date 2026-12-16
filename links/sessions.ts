import type {
  Links,
  LinkDay,
  LinkTarget,
  LinkEdit,
  HabitRecord,
  LinkView
} from "../data/records";
import { diary, withoutRounds, sunSalutation } from "./rules";
import { containsTarget, hasLinkedTargets, targetFor } from "./targets";
import {
  canEditSession as sdkCanEditSession,
  sessionChange as sdkSessionChange
} from "ziran/app/links";
import { copyObject } from "ziran/json/json";
import { durationText } from "ziran/time/duration";
import { clockText, localMinute } from "ziran/time/time";
import { filled } from "ziran/text/format";

export function emptyLinks(): Links {
  return { revision: "", targets: [], days: [] };
}

export function sessionMask(links: Links, value: LinkDay): number {
  const target = targetFor(links, value);
  return target === undefined ? 0 : target.mask;
}

export function sessionId(value: LinkDay): string {
  return value.app === undefined ? value.id : value.app + "/" + value.id;
}

export function viewOf(target: LinkTarget): LinkView {
  if (target.view !== undefined) {
    return target.view;
  }
  return (target.mask & diary) !== 0
    ? "open"
    : (target.mask & sunSalutation) !== 0
      ? "repetitions"
      : (target.mask & withoutRounds) !== 0
        ? "duration"
        : "rounds";
}

// Only Habits interprets historical activity masks. The SDK receives explicit
// presentation metadata, including for providers predating the view field.
function sessionLinks(links: Links): Links {
  const targets: LinkTarget[] = [];
  for (let i = 0; i < links.targets.length; i++) {
    const target = copyObject(links.targets[i]) as LinkTarget;
    target.view = viewOf(target);
    targets.push(target);
  }
  return { revision: links.revision, targets, days: links.days };
}

export function canEditSession(links: Links, row: LinkDay, round: boolean): boolean {
  return sdkCanEditSession(sessionLinks(links), row, round);
}

export function linkedCount(links: Links, habit: HabitRecord, date: number): number {
  let count = 0;
  if (hasLinkedTargets(habit)) {
    for (let i = 0; i < links.days.length; i++) {
      const row = links.days[i];
      const target = targetFor(links, row);
      if (
        row.local_date === date &&
        target !== undefined &&
        containsTarget(habit, target)
      ) {
        count++;
      }
    }
  }
  return count;
}

export function linkedCounts(links: Links, habit: HabitRecord): Record<string, number> {
  const result: Record<string, number> = {};
  if (hasLinkedTargets(habit)) {
    for (let i = 0; i < links.days.length; i++) {
      const row = links.days[i];
      const target = targetFor(links, row);
      if (target !== undefined && containsTarget(habit, target)) {
        const key = String(row.local_date);
        result[key] = (result[key] || 0) + 1;
      }
    }
  }
  return result;
}

export function daySessions(links: Links, habit: HabitRecord, date: number): LinkDay[] {
  const rows: LinkDay[] = [];
  for (let i = 0; i < links.days.length; i++) {
    const value = links.days[i],
      target = targetFor(links, value);
    if (
      value.local_date !== date ||
      target === undefined ||
      !containsTarget(habit, target) ||
      viewOf(target) === "open"
    ) {
      continue;
    }
    let at = rows.length;
    rows.push(value);
    const owner = value.app === undefined ? "" : value.app;
    while (
      at > 0 &&
      (String(rows[at - 1].app || "") > owner ||
        (String(rows[at - 1].app || "") === owner &&
          (rows[at - 1].activity > value.activity ||
            (rows[at - 1].activity === value.activity &&
              rows[at - 1].started_at < value.started_at))))
    ) {
      rows[at] = rows[at - 1];
      at--;
    }
    rows[at] = value;
  }
  return rows;
}

export function linkLabel(target: LinkTarget, locale: (key: string) => string): string {
  if (target.name_key) {
    const text = locale(target.name_key);
    if (text !== target.name_key || !target.name) {
      return text;
    }
  }
  return target.name;
}

export function sessionText(
  links: Links,
  value: LinkDay,
  locale: (key: string) => string
): { title: string; time: string; summary: string; details: string; rounds: number } {
  const target = targetFor(links, value),
    view = target === undefined ? "rounds" : viewOf(target),
    title = target === undefined ? "" : linkLabel(target, locale);
  let summary = "",
    details = "",
    rounds = value.rounds.length;
  if (view === "repetitions") {
    const repetitions =
      value.details.repetitions > 0
        ? value.details.repetitions
        : rounds
          ? value.rounds[0]
          : 1;
    summary = filled(locale("practice_home_repetitions"), repetitions);
    if (value.details.version === 1) {
      details =
        durationText(value.details.duration_seconds) +
        " · " +
        filled(
          locale("sun_salutation_seconds_per_breath"),
          value.details.start_seconds
        ) +
        " → " +
        filled(locale("sun_salutation_seconds_per_breath"), value.details.end_seconds);
    }
  } else if (view === "duration") {
    let duration = value.details.duration_seconds;
    if (duration <= 0) {
      for (let i = 0; i < value.rounds.length; i++) {
        duration += value.rounds[i];
      }
    }
    summary = durationText(duration);
  } else {
    summary = filled(locale("results_rounds"), rounds);
  }
  if (view !== "repetitions" && value.details.title) {
    const text = locale(value.details.item);
    details = text && text !== value.details.item ? text : value.details.title;
  }
  if (view !== "rounds") {
    rounds = 0;
  }
  return {
    title,
    time: clockText(localMinute(value.started_at) - 1),
    summary,
    details,
    rounds
  };
}

export function sessionChange(
  links: Links,
  value: LinkDay,
  round: number,
  action: string,
  text: string,
  id: string
): LinkEdit | undefined {
  return sdkSessionChange(sessionLinks(links), value, round, action, text, id);
}
