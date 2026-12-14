import { equalIgnoringCase } from "ziran/text/ascii";
import { today } from "ziran/time/time";
import { commit, model, newId, patch, recordOwner, writeStatus } from "../data/client";
import { newHabit } from "../data/defaults";
import type { LinkTarget } from "../data/records";
import type { HabitsTabSession } from "../embedded";
import { practiceSource } from "../links/rules";
import { containsTarget, toggleTarget } from "../links/targets";
import { changesBetween } from "./changes";
import { fromWeekdays, setSchedule } from "./schedules";
import { habits } from "./selectors";

type HabitReceipt = () => "pending" | "added" | "failed";

/** Offer a daily link in the active Habits store. Recheck ownership and duplicates
 * at the click, and only report success after that particular write is durable. */
export function offerPracticeHabit(
  session: HabitsTabSession,
  target: LinkTarget,
  name: string
): (() => HabitReceipt) | undefined {
  const owner = recordOwner.value;
  function available(): boolean {
    if (
      target.source !== practiceSource ||
      !target.mask ||
      !session.archive.scope() ||
      recordOwner.value !== owner ||
      writeStatus.value === "pending"
    ) {
      return false;
    }
    for (const habit of habits()) {
      if (containsTarget(habit, target) || equalIgnoringCase(habit.name, name)) {
        return false;
      }
    }
    return true;
  }
  if (!available()) {
    return undefined;
  }
  return () => {
    if (!available()) {
      return () => "failed";
    }
    const item = newHabit(newId("habit"), name, habits().length);
    item.icon = target.icon;
    toggleTarget(item, target, true);
    item.sync_mode = 1;
    if (!setSchedule(item, fromWeekdays(127), today(), model.value.days, true)) {
      return () => "failed";
    }
    const rows = patch();
    rows.habits.push(item);
    rows.changes = changesBetween(undefined, item, item.updated_at, () =>
      newId("change")
    );
    let added = false;
    commit(rows, owner, () => {
      added = true;
    });
    return () => {
      if (owner !== recordOwner.value || !session.archive.scope()) {
        return "failed";
      }
      if (added) {
        return "added";
      }
      return writeStatus.value === "pending" ? "pending" : "failed";
    };
  };
}
