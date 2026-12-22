import { App as HabitsView, appearance } from "./app-view";
import { startStandalone } from "./data/standalone";
import { restoreView } from "./host/view";
import { reminderFrame } from "./reminder/reminders";
import { breezeImportFrame } from "./imports/action";

const habits = startStandalone();
restoreView();

export function HabitsService(request: string): string {
  return habits.handle(request);
}

export function HabitsServiceFrame(): boolean {
  return habits.frame();
}

export function App() {
  return (
    <HabitsView
      frame={() => {
        const changed = habits.frame();
        const answered = reminderFrame();
        return breezeImportFrame() || changed || answered;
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
    {App()}
  </window>
);
