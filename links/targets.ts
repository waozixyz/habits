import type { HabitRecord, LinkDay, LinkTarget, Links } from "../data/records";

export function validLinkName(value: string): boolean {
  if (value.length < 1 || value.length > 64) {
    return false;
  }
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (
      !(c >= 97 && c <= 122) &&
      !(c >= 48 && c <= 57) &&
      c !== 45 &&
      c !== 46 &&
      c !== 95
    ) {
      return false;
    }
  }
  return true;
}

export function validTargetKeys(value: unknown): value is string[] {
  if (!Array.isArray(value) || value.length > 64) {
    return false;
  }
  const seen: string[] = [];
  for (let i = 0; i < value.length; i++) {
    const key: unknown = value[i];
    if (typeof key !== "string" || hasKey(seen, key)) {
      return false;
    }
    const at = key.indexOf("/");
    if (
      at < 1 ||
      !validLinkName(key.slice(0, at)) ||
      !validLinkName(key.slice(at + 1))
    ) {
      return false;
    }
    seen.push(key);
  }
  return true;
}

function hasKey(keys: string[], key: string): boolean {
  for (let i = 0; i < keys.length; i++) {
    if (keys[i] === key) {
      return true;
    }
  }
  return false;
}

export function targetKey(target: LinkTarget): string {
  return target.app === undefined ? "" : target.app + "/" + target.id;
}

export function hasLinkedTargets(habit: HabitRecord): boolean {
  const keys = habit.linked_targets;
  return habit.sync_activity !== 0 || (keys !== undefined && keys.length > 0);
}

export function containsTarget(habit: HabitRecord, target: LinkTarget): boolean {
  const keys = habit.linked_targets,
    key = targetKey(target);
  return (
    (habit.sync_activity & target.mask) !== 0 ||
    (key !== "" && keys !== undefined && hasKey(keys, key))
  );
}

export function hasUnresolvedTargets(
  habit: HabitRecord,
  targets: LinkTarget[]
): boolean {
  let missingMask = habit.sync_activity;
  const available: string[] = [],
    keys = habit.linked_targets;
  for (let i = 0; i < targets.length; i++) {
    missingMask &= ~targets[i].mask;
    available.push(targetKey(targets[i]));
  }
  if (keys !== undefined) {
    for (let i = 0; i < keys.length; i++) {
      if (!hasKey(available, keys[i])) {
        return true;
      }
    }
  }
  return missingMask !== 0;
}

export function targetFor(links: Links, day: LinkDay): LinkTarget | undefined {
  for (let i = 0; i < links.targets.length; i++) {
    const target = links.targets[i];
    if (
      target.app === day.app &&
      target.source === day.source &&
      target.activity === day.activity
    ) {
      return target;
    }
  }
  return undefined;
}

export function toggleTarget(habit: HabitRecord, target: LinkTarget, on: boolean) {
  const key = targetKey(target),
    before = habit.linked_targets;
  if (on && target.exclusive === true) {
    habit.sync_activity = 0;
  }
  const keys: string[] = [];
  if (before !== undefined && !(on && target.exclusive === true)) {
    for (let i = 0; i < before.length; i++) {
      if (before[i] !== key) {
        keys.push(before[i]);
      }
    }
  }
  if (on && key !== "" && target.mask === 0 && keys.length >= 64) {
    return;
  }
  if (on && key !== "" && target.mask === 0) {
    keys.push(key);
  }
  habit.sync_activity = on
    ? habit.sync_activity | target.mask
    : habit.sync_activity & ~target.mask;
  if (before !== undefined || keys.length > 0) {
    habit.linked_targets = keys;
  }
}
