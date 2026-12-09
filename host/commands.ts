import { bounds } from "ziran/ui";
import { state } from "../state";
import { linkNotice } from "../links/client";
import { hasUnsaved } from "../editor/state";
import { overview } from "../navigation/overview";
import { habits } from "../habit/selectors";
import { profileProblem } from "./client";

export function command(value: string): string {
  if (value === "help:page") {
    return state.screen.value === "statistics"
      ? "statistics"
      : state.screen.value === "shop" || state.screen.value === "purchase-statistics"
        ? "shop"
        : "";
  }
  if (value === "web:open") {
    if (hasUnsaved()) {
      return "";
    }
    overview();
    return "1";
  }
  if (value === "web:can-suspend") {
    return (state.screen.value === "overview" || state.screen.value === "habit") &&
      state.dialog.value === "" &&
      profileProblem.value === "" &&
      !linkNotice.value
      ? "1"
      : "0";
  }
  if (
    (value === "web:first-day-x" || value === "web:first-day-y") &&
    state.screen.value === "overview" &&
    state.dialog.value === ""
  ) {
    const rows = habits();
    for (let i = 0; i < rows.length; i++) {
      if (!rows[i].deactivated) {
        const cell = bounds(`habit-cell-${rows[i].id}-0`);
        return cell && cell.width > 0 && cell.height > 0
          ? String(
              value === "web:first-day-x"
                ? cell.x + cell.width / 2
                : cell.y + cell.height / 2
            )
          : "";
      }
    }
  }
  return "";
}
