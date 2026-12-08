import type {
  Links,
  LinkDay,
  LinkTarget,
  LinkEdit,
  HabitRecord
} from "../data/records";
import { practiceSource, withoutRounds, sunSalutation, roundSeconds } from "./rules";
import { durationText } from "../../../../modules/time/duration";
import { clockText, localMinute } from "../../../../modules/time/time";
import { filled } from "../../../../modules/text/format";

export function emptyLinks(): Links {
  return { revision: "", targets: [], days: [] };
}

export function sessionMask(links: Links, value: LinkDay): number {
  for (let i = 0; i < links.targets.length; i++) {
    const target = links.targets[i];
    if (target.source === value.source && target.activity === value.activity) {
      return target.mask;
    }
  }
  return 0;
}

export function linkedCount(links: Links, habit: HabitRecord, date: number): number {
  let count = 0;
  if (habit.sync_activity) {
    for (let i = 0; i < links.days.length; i++) {
      const row = links.days[i];
      if (
        row.local_date === date &&
        (sessionMask(links, row) & habit.sync_activity) !== 0
      ) {
        count++;
      }
    }
  }
  return count;
}

export function linkedCounts(links: Links, habit: HabitRecord): Record<string, number> {
  const result: Record<string, number> = {};
  if (habit.sync_activity) {
    for (let i = 0; i < links.days.length; i++) {
      const row = links.days[i];
      if ((sessionMask(links, row) & habit.sync_activity) !== 0) {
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
    const value = links.days[i];
    if (
      value.source !== practiceSource ||
      value.local_date !== date ||
      (sessionMask(links, value) & habit.sync_activity) === 0
    ) {
      continue;
    }
    let at = rows.length;
    rows.push(value);
    while (
      at > 0 &&
      (rows[at - 1].activity > value.activity ||
        (rows[at - 1].activity === value.activity &&
          rows[at - 1].started_at < value.started_at))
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
  const mask = sessionMask(links, value);
  let title = "",
    summary = "",
    details = "",
    rounds = value.rounds.length;
  for (let i = 0; i < links.targets.length; i++) {
    const target = links.targets[i];
    if (target.source === value.source && target.activity === value.activity) {
      title = linkLabel(target, locale);
      break;
    }
  }
  if (mask & sunSalutation) {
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
  } else if (mask & withoutRounds) {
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
  if (!(mask & sunSalutation) && value.details.title) {
    const text = locale(value.details.item);
    details = text && text !== value.details.item ? text : value.details.title;
  }
  if (mask & withoutRounds) {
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
    (action !== "delete-session" &&
      (round < 0 ||
        round >= value.rounds.length ||
        Math.floor(round) !== round ||
        (sessionMask(links, value) & withoutRounds) !== 0))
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
    rounds,
    deleted:
      action === "delete-session" || (action === "delete-round" && rounds.length === 0)
  };
}
