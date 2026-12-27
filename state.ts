import { signal } from "ziran";
import { languageCodes } from "ziran/i18n/languages";
import { today } from "ziran/time/time";

export const state = {
  locale: signal(0),
  screen: signal("overview"),
  openId: signal(""),
  activeDate: signal(today()),
  habitTab: signal("calendar"),
  habitReturn: signal("overview"),
  monthOffset: signal(0),
  externalDay: false,
  dayReturn: signal("overview"),
  dialog: signal(""),
  rewardId: signal(""),
  entryId: signal("")
};

export function setLocale(code: string) {
  let index = 0;
  for (let i = 0; i < languageCodes.length; i++) {
    if (languageCodes[i] === code) {
      index = i;
    }
  }
  state.locale.value = index;
}
