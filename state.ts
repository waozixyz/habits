import { signal } from "ziran";
import { setting, setSetting } from "./data/client";
import { languageCodes } from "ziran/i18n/languages";
import { today } from "ziran/time/time";

export const state = {
  locale: signal(0),
  guideSeen: signal(setting("habits_guide_seen") === "1" ? 1 : 0),
  screen: signal("overview"),
  openId: signal(""),
  activeDate: signal(today()),
  habitTab: signal("calendar"),
  habitReturn: signal("overview"),
  monthOffset: signal(0),
  dayReturn: signal("overview"),
  dialog: signal(""),
  rewardId: signal(""),
  entryId: signal(""),
  expandedId: signal("")
};

export function restorePreferences() {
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
