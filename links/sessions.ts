import type {
  Links,
  LinkDay,
  LinkTarget,
  LinkEdit,
  HabitRecord,
  LinkView
} from "../data/records";
import { diary, withoutRounds, sunSalutation, roundSeconds } from "./rules";
import { containsTarget, hasLinkedTargets, targetFor } from "./targets";
import { durationText } from "../../../../modules/time/duration";
import { clockText, localMinute } from "../../../../modules/time/time";
import { filled } from "../../../../modules/text/format";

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

export function canEditSession(links: Links, row: LinkDay, round: boolean): boolean {
  const target = targetFor(links, row);
  if (target === undefined || target.editable === false) {
    return false;
  }
  const view = viewOf(target);
  return round ? view === "rounds" : view !== "open";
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
  if (
    value.rounds.length > 256 ||
    !canEditSession(links, value, action !== "delete-session") ||
    (action !== "delete-session" &&
      (round < 0 || round >= value.rounds.length || Math.floor(round) !== round))
  ) {
    return undefined;
  }
  if (
    action !== "delete-session" &&
    action !== "delete-round" &&
    action !== "save-round"
  ) {
    return undefined;
  }
  const seconds = roundSeconds(text);
  if (action === "save-round" && seconds !== seconds) {
    return undefined;
  }
  const rounds: number[] = [];
  for (let i = 0; i < value.rounds.length; i++) {
    if (i !== round || action !== "delete-round") {
      rounds.push(i === round && action === "save-round" ? seconds : value.rounds[i]);
    }
  }
  return {
    base: links.revision,
    id,
    session_id: value.id,
    source: value.source,
    app: value.app,
    rounds,
    deleted:
      action === "delete-session" || (action === "delete-round" && rounds.length === 0)
  };
}
