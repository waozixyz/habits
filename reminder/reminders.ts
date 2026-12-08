import { service } from "ziran/host";
import { t } from "../locale";
import { state } from "../state";
import { model } from "../data/client";
import { fromLocalMinute, now, today } from "../../../../modules/time/time";
import { calendarDate, dayOrdinal } from "../../../../modules/time/calendar";
import { scheduled } from "../habit/schedules";
import type { HabitRecord } from "../data/records";

const alarms = service("alarms");

// The host keeps one-shot specifications without recurrence rules, so the
// recurrence scope stays here: every sync replaces the pending reminders of
// one habit with its upcoming occurrences inside a bounded horizon. Alarm
// times are epoch milliseconds, as the Android host consumes them. When the
// platform cannot schedule, the calls report unavailable and nothing is
// faked: the habit has no alarm on that platform.
const HORIZON = 16;
const SCAN_LIMIT = 3660;

function reminderId(habit: HabitRecord): string {
  return "reminder-" + habit.id;
}

/** Replace the pending reminders of one habit after any record change. */
export function syncReminder(habit: HabitRecord): void {
  if (!habit.id) {
    return;
  }
  alarms(JSON.stringify({ op: "cancel", id: reminderId(habit) }));
  if (
    habit.deleted_at ||
    habit.deactivated ||
    habit.reminder_hour < 0 ||
    habit.reminder_hour > 23
  ) {
    return;
  }
  const current = now() * 1000;
  let date = today(),
    pending = 0;
  for (let scanned = 0; scanned < SCAN_LIMIT && pending < HORIZON; scanned++) {
    const at = fromLocalMinute(date, habit.reminder_hour * 60) * 1000;
    if (at === at && at > current && scheduled(habit, date)) {
      alarms(
        JSON.stringify({
          op: "schedule",
          id: reminderId(habit),
          at,
          title: t(state.locale.value, "reminder_title"),
          text: habit.name
        })
      );
      pending++;
    }
    date = calendarDate(dayOrdinal(date) + 1);
  }
}

// Reminder arming follows the committed records, not individual UI actions:
// the frame handler re-arms exactly the habits whose reminder-relevant state
// changed since the last armed revision, so reminders also arm for habits
// that arrive through account sync and stay armed after edits anywhere.
let armedRevision: string | undefined;
let armedIds: string[] = [];
let armedMarks: string[] = [];

function signature(habit: HabitRecord): string {
  return (
    String(habit.deleted_at) +
    "|" +
    String(habit.deactivated ? 1 : 0) +
    "|" +
    String(habit.reminder_hour) +
    "|" +
    String(habit.weekdays) +
    "|" +
    habit.name +
    "|" +
    JSON.stringify(habit.schedules)
  );
}

/** Re-arm reminders for changed habits; runs once per committed revision. */
export function reminderFrame(): void {
  const revision = model.value.revision;
  if (armedRevision === revision) {
    return;
  }
  armedRevision = revision;
  const rows = model.value.habits,
    nextIds: string[] = [],
    nextMarks: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const habit = rows[i],
      mark = signature(habit);
    let index = -1;
    for (let j = 0; j < armedIds.length; j++) {
      if (armedIds[j] === habit.id) {
        index = j;
        break;
      }
    }
    nextIds.push(habit.id);
    nextMarks.push(mark);
    if (index >= 0 && armedMarks[index] === mark) {
      continue;
    }
    syncReminder(habit);
  }
  for (let j = 0; j < armedIds.length; j++) {
    let kept = false;
    for (let i = 0; i < nextIds.length; i++) {
      if (nextIds[i] === armedIds[j]) {
        kept = true;
        break;
      }
    }
    if (!kept) {
      alarms(JSON.stringify({ op: "cancel", id: "reminder-" + armedIds[j] }));
    }
  }
  armedIds = nextIds;
  armedMarks = nextMarks;
}

/** Re-arm exactly the habits of one applied record list, for a caller
    hook that knows when records changed, such as the data client after a
    sync. This module touches no sync path itself; the marks are updated so
    the frame handler does not repeat the work for the same revision. */
export function resyncReminders(list: HabitRecord[]): void {
  for (let i = 0; i < list.length; i++) {
    const habit = list[i];
    syncReminder(habit);
    let known = false;
    for (let j = 0; j < armedIds.length; j++) {
      if (armedIds[j] === habit.id) {
        armedMarks[j] = signature(habit);
        known = true;
        break;
      }
    }
    if (!known) {
      armedIds.push(habit.id);
      armedMarks.push(signature(habit));
    }
  }
}
