import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { localDate, today } from "ziran/time/time";
import { model, readStatus, writeStatus } from "../data/client";
import type { HabitRecord } from "../data/records";
import {
  complete,
  countFloor,
  findDay,
  findHabit,
  habits,
} from "../habit/selectors";
import { fromWeekdays, matches, validScheduleDate } from "../habit/schedules";
import { openDay } from "../day/navigation";
import { state } from "../state";

// Dated read projection for an authenticated, selected account. Never expose
// answers or write a check-in on behalf of a calling application.
function eligible(h: HabitRecord, date: number): string {
  let active = !h.deactivated;
  if (date < today()) {
    let at = 0,
      created = false;
    for (const change of model.value.changes) {
      if (
        change.habit_id !== h.id ||
        change.deleted_at ||
        localDate(change.changed_at) > date
      )
        continue;
      if (change.kind === 1) created = true;
      if (
        (change.kind === 1 || change.kind === 10 || change.kind === 11) &&
        change.changed_at >= at
      ) {
        at = change.changed_at;
        active = change.kind !== 10;
      }
    }
    if (!created && !at && !findDay(h.id, date)) return "unknown";
    if (!at) active = true;
  }
  if (!active) return "inactive";
  let rule = fromWeekdays(h.weekdays);
  if (h.schedules.length && h.schedules[0].from > date) return "unknown";
  for (const candidate of h.schedules)
    if (candidate.from <= date) rule = candidate;
  return rule.repeat === 6 || matches(rule, date) ? "open" : "inactive";
}
function dated(h: HabitRecord, date: number) {
  const row = findDay(h.id, date);
  let status = eligible(h, date);
  let revision = row ? row.updated_at : 0;
  if (h.span)
    for (const e of model.value.entries) {
      if (e.habit_id !== h.id || e.local_date !== date || e.deleted_at)
        continue;
      revision = Math.max(revision, e.updated_at);
      if (e.ended_at === 0 && status === "open") status = "running";
    }
  if (status === "open" && complete(h.id, date)) status = "done";
  const evidence =
    status === "done"
      ? JSON.stringify([h.id, date, revision, countFloor(h.id, date)])
      : "";
  return { id: h.id, state: status, evidence };
}
export function routineSteps(payload: Record<string, unknown>): string {
  const date = payload.date;
  if (typeof date !== "number" || !validScheduleDate(date))
    return '{"status":"invalid"}';
  if (readStatus.value !== "ok" || writeStatus.value !== "ok")
    return '{"status":"unavailable"}';
  if (payload.op === "open") {
    const h =
      typeof payload.id === "string" ? findHabit(payload.id) : undefined;
    if (
      !h ||
      date > today() ||
      state.dialog.value !== "" ||
      state.screen.value === "editor" ||
      eligible(h, date) === "inactive"
    )
      return '{"status":"unavailable"}';
    if (state.screen.value !== "day")
      state.dayReturn.value = state.screen.value;
    state.openId.value = h.id;
    state.activeDate.value = date;
    openDay();
    return '{"status":"opened"}';
  }
  if (payload.op === "catalog") {
    const rows = [];
    for (const h of habits()) {
      if (h.deactivated) continue;
      const days: number[] = [];
      const first = dayOrdinal(date);
      for (let n = 0; n < 56; n++)
        if (eligible(h, calendarDate(first + n)) === "open")
          days.push(calendarDate(first + n));
      rows.push({
        id: h.id,
        label: h.name,
        reminder: h.reminder_hour >= 0,
        days,
      });
    }
    return JSON.stringify({ status: "ok", rows });
  }
  if (
    payload.op !== "read" ||
    !Array.isArray(payload.ids) ||
    payload.ids.length > 256
  )
    return '{"status":"invalid"}';
  const rows = [];
  for (const id of payload.ids) {
    if (typeof id !== "string") return '{"status":"invalid"}';
    const h = findHabit(id);
    rows.push(h ? dated(h, date) : { id, state: "missing", evidence: "" });
  }
  return JSON.stringify({ status: "ok", rows });
}

/** Nested day dialogs keep the host on the dated check-in until Back leaves it. */
export function routineDayOpen(): boolean {
  return state.screen.value === "day";
}

// Only installed calls cross the foreground service boundary. Embedded callers
// own navigation themselves and continue to receive the domain reply.
export function installedRoutineSteps(payload: Record<string, unknown>): string {
  const reply = routineSteps(payload);
  if (reply !== '{"status":"opened"}') return reply;
  state.externalDay = true;
  return '{"status":"ok","opened":true}';
}
