import type { HabitRecord, LinkTarget } from "../data/records";
import { practiceMask, practices, practiceSource } from "./rules";
import { linkLabel } from "./sessions";
import { containsTarget } from "./targets";

export function linkedPracticeNames(
  habit: HabitRecord,
  targets: LinkTarget[],
  translate: (key: string) => string
): { id: string; name: string }[] {
  const linked: { id: string; name: string }[] = [];
  function add(id: string, name: string) {
    for (let i = 0; i < linked.length; i++) {
      if (linked[i].id === id) {
        return;
      }
    }
    linked.push({ id, name });
  }

  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    if (
      target.source === practiceSource &&
      (target.app === undefined || target.app === "practice") &&
      containsTarget(habit, target)
    ) {
      add(target.id, linkLabel(target, translate));
    }
  }

  // Released numeric links use the same identifiers as the Practice provider.
  for (let i = 0; i < practices.length; i++) {
    const practice = practices[i];
    if ((habit.sync_activity & practiceMask & practice.mask) !== 0) {
      add(practice.key, translate(practice.key));
    }
  }
  const keys = habit.linked_targets;
  if (keys !== undefined) {
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      if (key.indexOf("practice/") === 0) {
        const id = key.slice("practice/".length);
        add(id, translate(id) || id);
      }
    }
  }
  return linked;
}
