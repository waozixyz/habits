import { today } from "ziran/time/time";
import { selected } from "../habit/selectors";
import { t } from "../locale";
import { state } from "../state";
import { links, linkWriteStatus, openLink } from "./client";
import { linkedPracticeNames } from "./practice-links";
import { practiceSource } from "./rules";

export function PracticeActions() {
  const habit = selected();
  const translate = (key: string) => t(state.locale.value, key);
  const practices = habit
    ? linkedPracticeNames(habit, links.value.targets, translate)
    : [];
  return (
    <section className="habit-detail-card detail-practice" when={practices.length > 0}>
      <h2>{translate("linked_practices_title")}</h2>
      {practices.map((practice) => (
        <button
          id={`open-practice-${practice.id}`}
          key={practice.id}
          className="mui-outlined detail-practice-action"
          aria-label={`${translate("practice_start_button")} · ${practice.name}`}
          disabled={linkWriteStatus.value === "pending"}
          onClick={() => {
            openLink({
              source: practiceSource,
              app: "practice",
              id: practice.id,
              local_date: today()
            });
          }}
        >
          {practice.name} ›
        </button>
      ))}
    </section>
  );
}
