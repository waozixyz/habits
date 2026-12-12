import type { HabitRecord, LinkTarget } from "../data/records";
import { linkLabel } from "./sessions";
import { containsTarget } from "./targets";

// Use the provider's exact identity, including the app for generic (source 0)
// targets. An unavailable or read-only provider cannot open an activity.
export function linkedActivities(
  habit: HabitRecord,
  targets: LinkTarget[],
  translate: (key: string) => string
) {
  const result: { target: LinkTarget; name: string }[] = [];
  for (let i = 0; i < targets.length; i++) {
    const target = targets[i];
    if (target.openable !== false && containsTarget(habit, target)) {
      result.push({ target, name: linkLabel(target, translate) });
    }
  }
  return result;
}
