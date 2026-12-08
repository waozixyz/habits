import { copyObject, isObject } from "../../../../../modules/json/json";
import { emptyOutbox, validOutbox } from "../../../../../modules/sync/outbox";
import type { Outbox } from "../../../../../modules/sync/outbox";
import { encodeQuestions, encodeAnswers } from "./choices";
import { encodeSchedules } from "./schedules";
import type { Records } from "../records";
import type { Document } from "../document";

export function validAccountDocument(document: Document): boolean {
  if (document.outbox !== undefined && !validOutbox(document.outbox)) {
    return false;
  }
  if (
    document.serverVersion !== undefined &&
    (typeof document.serverVersion !== "number" ||
      Math.floor(document.serverVersion) !== document.serverVersion ||
      document.serverVersion < 0 ||
      document.serverVersion > 9007199254740991)
  ) {
    return false;
  }
  if (document.syncCopies === undefined) {
    return true;
  }
  if (!isObject(document.syncCopies)) {
    return false;
  }
  const keys = Object.keys(document.syncCopies);
  for (let i = 0; i < keys.length; i++) {
    if (typeof document.syncCopies[keys[i]] !== "string") {
      return false;
    }
  }
  return true;
}

export function outbox(document: Document): Outbox {
  return document.outbox === undefined ? emptyOutbox() : (document.outbox as Outbox);
}

export function copies(document: Document): Record<string, string> {
  return document.syncCopies === undefined
    ? {}
    : (document.syncCopies as Record<string, string>);
}

export function serverVersion(document: Document): number {
  return document.serverVersion === undefined ? 0 : (document.serverVersion as number);
}
// Keep the original raw columns alongside their decoded editable values. Local
// commits regenerate them; incoming records retain even older peer encodings.
export function prepareRows(records: Records): Records | undefined {
  const result = copyObject(records) as Records;
  result.habits = [];
  result.entries = [];
  for (let i = 0; i < records.habits.length; i++) {
    const row = copyObject(records.habits[i]),
      schedule = encodeSchedules(records.habits[i].schedules),
      questions = encodeQuestions(records.habits[i].questions);
    if (schedule === undefined || questions === undefined) {
      return undefined;
    }
    row.schedule_text = schedule;
    row.questions_text = questions;
    result.habits.push(row as Records["habits"][number]);
  }
  for (let i = 0; i < records.entries.length; i++) {
    const row = copyObject(records.entries[i]),
      answers = encodeAnswers(records.entries[i].answers);
    if (answers === undefined) {
      return undefined;
    }
    row.answers_text = answers;
    result.entries.push(row as Records["entries"][number]);
  }
  return result;
}
