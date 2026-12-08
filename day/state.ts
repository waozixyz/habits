import { signal } from "ziran";
import { today } from "../../../../modules/time/time";
import type { EntryRecord } from "../data/records";
import {
  timePickerState,
  type TimePickerState
} from "../../../../modules/ui/time-picker-state";

export function emptyEntry(): EntryRecord {
  return {
    id: "",
    habit_id: "",
    local_date: today(),
    started_at: 0,
    ended_at: 0,
    start_minute: 0,
    answers: [],
    updated_at: 0,
    deleted_at: 0
  };
}

export const entry = signal(emptyEntry());
export const entryStart = signal(""),
  entryEnd = signal(""),
  entryError = signal(false);

const timeFields = signal<Record<string, TimePickerState>>({});

export function resetTimeFields() {
  timeFields.value = {};
}

export function timeFieldState(id: string): TimePickerState {
  if (!timeFields.value[id]) {
    timeFields.value[id] = timePickerState();
  }
  return timeFields.value[id];
}
