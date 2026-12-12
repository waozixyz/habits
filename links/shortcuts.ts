import { signal } from "ziran";
import { launchableApps, launchApp } from "ziran/app/installed";
import type { LaunchableApp } from "ziran/app/installed";
import type { HabitRecord } from "../data/records";
import { linkNotice } from "./client";
import { hasKey } from "./targets";

export const androidLauncher = signal(false);
const entries = signal<LaunchableApp[]>([]);
let lastRequest = "";
let lastNames: string[] | undefined;
export const appQuery = signal("");

// Resolve saved names only when entering a habit. Enumerate the whole launcher
// only when the user opens the picker, never while scrolling or checking a day.
export function refreshShortcuts(
  android: boolean,
  screen: string,
  habit: HabitRecord | undefined,
  picking: boolean
): boolean {
  const changed = androidLauncher.value !== android;
  if (changed) {
    androidLauncher.value = android;
  }
  const names = android && !picking ? habit?.linked_apps : undefined;
  const key = !android
    ? ""
    : picking
      ? "picker"
      : names !== undefined && names.length > 0
        ? screen
        : "";
  if (key === lastRequest && names === lastNames) {
    return changed;
  }
  lastRequest = key;
  lastNames = names;
  entries.value = key === "" ? [] : (launchableApps(picking ? undefined : names) ?? []);
  return true;
}

export function appLabel(packageName: string): string {
  const list = entries.value;
  for (let i = 0; i < list.length; i++) {
    if (list[i].packageName === packageName) {
      return list[i].label;
    }
  }
  return packageName;
}

export function shortcutNames(habit: HabitRecord | undefined): string[] {
  return habit?.linked_apps ?? [];
}

export function choices(habit: HabitRecord): LaunchableApp[] {
  const list = entries.value;
  const names = shortcutNames(habit);
  const available: string[] = [];
  const filtered: LaunchableApp[] = [];
  const query = appQuery.value.toLowerCase();
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    available.push(item.packageName);
    if (
      !query ||
      item.label.toLowerCase().indexOf(query) >= 0 ||
      item.packageName.toLowerCase().indexOf(query) >= 0
    ) {
      filtered.push(item);
    }
  }
  // Keep uninstalled apps removable, even on another device.
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    if (
      !hasKey(available, name) &&
      (!query || name.toLowerCase().indexOf(query) >= 0)
    ) {
      filtered.push({ packageName: name, label: name });
    }
  }
  return filtered;
}

export function toggleShortcut(habit: HabitRecord, name: string, checked: boolean) {
  const before = shortcutNames(habit);
  const next: string[] = [];
  for (let i = 0; i < before.length; i++) {
    if (before[i] !== name) {
      next.push(before[i]);
    }
  }
  if (checked && next.length < 64) {
    next.push(name);
  }
  habit.linked_apps = next;
}

export function openShortcut(name: string) {
  if (!androidLauncher.value || !launchApp(name)) {
    linkNotice.value = true;
  }
}
