import { createPrintSession } from "waozi/printing/embedded";
import { readStatus, recordOwner, writeStatus } from "./data/client";
import { habits } from "./habit/selectors";
import { state } from "./state";
import { t } from "./locale";

/** All active habits, including those not scheduled today, for future paper pages. */
export function activeHabitPrintLists() {
  return [
    {
      title: t(state.locale.value, "tab_habits"),
      items: habits()
        .filter((item) => !item.deactivated && !item.deleted_at)
        .map((item) => ({ text: item.name, checked: false }))
    }
  ];
}

export function createHabitPrinting(scope: () => string | undefined) {
  return createPrintSession(
    () => {
      const identity = scope();
      if (
        identity === undefined ||
        readStatus.value !== "ok" ||
        writeStatus.value === "pending"
      )
        return undefined;
      return {
        kind: "diary",
        id: "habits/" + identity + "/" + recordOwner.value,
        title: t(state.locale.value, "tab_habits"),
        habits: activeHabitPrintLists()
      };
    },
    { locale: () => state.locale.value }
  );
}
