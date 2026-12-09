import { App as HabitsView, appearance } from "./app-view";
import { startStandalone } from "./data/standalone";
import { restoreView } from "./host/view";
import { reminderFrame } from "./reminder/reminders";
import { diaryPhotoFrame, DiaryDayDialog } from "../diary/view";
import { state } from "./state";
import { t } from "./locale";

const syncFrame = startStandalone();
restoreView();

export function App() {
  return (
    <HabitsView
      frame={() => {
        const changed = syncFrame();
        reminderFrame();
        const photoChanged = diaryPhotoFrame();
        return changed || photoChanged;
      }}
    >
      <DiaryDayDialog
        label={() => t(state.locale.value, "habit_link_diary")}
        save={() => t(state.locale.value, "save_button")}
        cancel={() => t(state.locale.value, "cancel_button")}
        preview={() => t(state.locale.value, "diary_preview")}
        keepEditing={() => t(state.locale.value, "keep_editing")}
        back={() => t(state.locale.value, "back_button")}
        next={() => t(state.locale.value, "next_button")}
        error={() => t(state.locale.value, "results_write_failed")}
        unavailable={() => t(state.locale.value, "links_unavailable")}
      />
    </HabitsView>
  );
}

export default (
  <window
    title="Habits"
    w={1000}
    h={760}
    bg={
      appearance.result.value.state === "ready"
        ? appearance.result.value.theme.colors.window
        : undefined
    }
  >
    <App />
  </window>
);
