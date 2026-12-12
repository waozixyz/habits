import { today } from "ziran/time/time";
import { selected } from "../habit/selectors";
import { t } from "../locale";
import { state } from "../state";
import { links, linkWriteStatus, openLink } from "./client";
import { linkedActivities } from "./practice-links";
import { appLabel, openShortcut, shortcutNames, androidLauncher } from "./shortcuts";
import { targetKey } from "./targets";
import { practiceSource } from "./rules";

export function PracticeActions() {
  const translate = (key: string) => t(state.locale.value, key);
  const activities = () => {
    const habit = selected();
    return habit ? linkedActivities(habit, links.value.targets, translate) : [];
  };
  return (
    <div
      className="detail-links"
      when={
        activities().length > 0 ||
        (androidLauncher.value && shortcutNames(selected()).length > 0)
      }
    >
      <section
        className="habit-detail-card detail-practice"
        when={activities().length > 0}
      >
        <h2>{translate("link_practices")}</h2>
        {activities().map((item) => (
          <button
            id={
              item.target.source === practiceSource
                ? `open-practice-${item.target.id}`
                : `open-target-${targetKey(item.target) || item.target.id}`
            }
            key={targetKey(item.target) || item.target.id}
            className="mui-text detail-practice-action"
            aria-label={item.name}
            disabled={linkWriteStatus.value === "pending"}
            onClick={() => {
              openLink({
                source: item.target.source,
                app: item.target.app,
                id: item.target.id,
                local_date: today()
              });
            }}
          >
            {item.name} ›
          </button>
        ))}
      </section>
      <section
        className="habit-detail-card detail-practice"
        when={androidLauncher.value && shortcutNames(selected()).length > 0}
      >
        <h2>{translate("app_shortcuts")}</h2>
        {shortcutNames(selected()).map((name) => (
          <button
            id={"open-app-" + name}
            key={name}
            className="mui-text detail-practice-action"
            aria-label={appLabel(name)}
            onClick={() => openShortcut(name)}
          >
            {appLabel(name)} ↗
          </button>
        ))}
      </section>
    </div>
  );
}
