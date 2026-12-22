import { parseJson } from "ziran";
import { service } from "ziran";
import { isObject } from "ziran/json/json";
import { calendarDate, dayOrdinal } from "ziran/time/calendar";
import { fromLocalMinute, now, today } from "ziran/time/time";
import { model, readStatus, recordOwner } from "../data/client";
import type { HabitRecord } from "../data/records";
import { scheduled } from "../habit/schedules";
import { t } from "../locale";
import { state } from "../state";

const alarms = service("alarms");
const prefix = "reminder-";
const occurrences = 16;
const scanDays = 3660;

interface Alarm {
  id: string;
  at: number;
  title: string;
  text: string;
  open: string;
}

function call(request: Record<string, unknown>) {
  const response = alarms(JSON.stringify(request));
  if (response === undefined) {
    return undefined;
  }
  const parsed = parseJson(response);
  return parsed.ok && isObject(parsed.value) ? parsed.value : undefined;
}

export function authorizeReminders(): void {
  call({ op: "authorize" });
}

function enabled(habit: HabitRecord): boolean {
  return (
    habit.id !== "" &&
    !habit.deleted_at &&
    !habit.deactivated &&
    habit.reminder_hour >= 0 &&
    habit.reminder_hour <= 23
  );
}

function upcoming(
  habits: HabitRecord[],
  current: number,
  date: number,
  title: string
): Alarm[] {
  const pending: Alarm[] = [];
  const first = dayOrdinal(date);
  for (let i = 0; i < habits.length; i++) {
    const habit = habits[i];
    let count = 0;
    for (let day = 0; day < scanDays && count < occurrences; day++) {
      const occurrence = calendarDate(first + day);
      if (scheduled(habit, occurrence)) {
        const at = fromLocalMinute(occurrence, habit.reminder_hour * 60);
        if (at > current) {
          pending.push({
            id: prefix + habit.id,
            at: at * 1000,
            title,
            text: habit.name,
            open: "habits"
          });
          count++;
        }
      }
    }
  }
  return pending;
}

let available = true;
let looked = 0;

// Whether a tapped habit reminder just opened the app. Android reports it once.
export function reminderOpened(): boolean {
  const current = now();
  if (!available || looked === current) {
    return false;
  }
  looked = current;
  const response = call({ op: "opened" });
  return response !== undefined && response.open === "habits";
}

let checked = 0;
let armedScope = -1;
let applied = "";

// The Android host confirms the complete set before we mark it applied. The
// next frame check retries a failed replacement and notices permission changes
// after the user returns from Android settings.
export function reminderFrame(): void {
  const current = now();
  if (!available || checked === current) {
    return;
  }
  checked = current;
  const owner = recordOwner.value;
  const known = readStatus.value === "ok";
  if (!known && (armedScope < 0 || armedScope === owner)) {
    return;
  }
  const status = call({ op: "status" });
  if (status === undefined) {
    available = false;
    return;
  }
  const eligible: HabitRecord[] = [];
  if (known) {
    const habits = model.value.habits;
    for (let i = 0; i < habits.length; i++) {
      if (enabled(habits[i])) {
        eligible.push(habits[i]);
      }
    }
  }
  const ready = status.state === "ready";
  if (!ready && eligible.length !== 0) {
    applied = "";
    if (armedScope === owner || armedScope < 0) {
      return;
    }
  }
  const date = today();
  const locale = state.locale.value;
  const key = JSON.stringify([
    owner,
    date,
    status.zone,
    locale,
    ready,
    eligible.map((habit) => [
      habit.id,
      habit.reminder_hour,
      habit.weekdays,
      habit.name,
      habit.schedules
    ])
  ]);
  if (key === applied) {
    return;
  }
  const pending = ready
    ? upcoming(eligible, current, date, t(locale, "reminder_title"))
    : [];
  const response = call({ op: "replace", prefix, alarms: pending });
  if (response !== undefined && response.state === "replaced") {
    applied = ready || eligible.length === 0 ? key : "";
    armedScope = owner;
  }
}
