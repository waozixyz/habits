import { signal, type Signal } from "ziran";
import { setting, setSetting } from "./data/client";
import { languageCodes } from "../../../modules/i18n/languages";
import { today } from "../../../modules/time/time";

function localeIndex(): number {
  const code = setting("habit_language");
  for (let i = 0; i < languageCodes.length; i++) {
    if (languageCodes[i] === code) {
      return i;
    }
  }
  return 0;
}

export const state = {
  locale: signal(localeIndex()),
  guideSeen: signal(setting("habits_guide_seen") === "1" ? 1 : 0),
  screen: signal("overview"),
  openId: signal(""),
  activeDate: signal(today()),
  habitTab: signal("calendar"),
  monthOffset: signal(0),
  dayReturn: signal("overview"),
  dialog: signal(""),
  rewardId: signal(""),
  entryId: signal(""),
  expandedId: signal(""),
  showInactive: signal(false)
};

export function storeNumber(target: Signal<number>, key: string, value: number) {
  const stored = key === "locale" ? languageCodes[value] : String(value);
  setSetting(key === "locale" ? "habit_language" : "habits_guide_seen", stored, () => {
    target.value = value;
  });
}

export function restorePreferences() {
  state.locale.value = localeIndex();
  state.guideSeen.value = setting("habits_guide_seen") === "1" ? 1 : 0;
}

export function setLocale(code: string) {
  let index = 0;
  for (let i = 0; i < languageCodes.length; i++) {
    if (languageCodes[i] === code) {
      index = i;
    }
  }
  state.locale.value = index;
}

export function setGuideSeen(onDurable: () => void): boolean {
  return setSetting("habits_guide_seen", "1", () => {
    state.guideSeen.value = 1;
    onDurable();
  });
}
