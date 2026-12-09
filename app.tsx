import { App as HabitsView, appearance } from "./app-view";
import { startStandalone } from "./data/standalone";
import { restoreView } from "./host/view";
import { reminderFrame } from "./reminder/reminders";

const syncFrame = startStandalone();
restoreView();

export function App() {
  return (
    <HabitsView
      frame={() => {
        const changed = syncFrame();
        reminderFrame();
        return changed;
      }}
    />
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
