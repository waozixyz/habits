import { state } from "../state";
import { t } from "../locale";
import { ago } from "../habit/selectors";
import { VirtualList } from "../../../../modules/ui/virtual-list";
import { HistoryDay } from "./day-button";
import { historyDays, loadMore } from "./state";

export function WeeklyHistory() {
  return (
    <div id="history-weekly" when={state.habitTab.value === "weekly"}>
      <VirtualList
        id="history-rows"
        count={() => historyDays.value}
        rowHeight={54}
        render={(offset) => <HistoryDay date={() => ago(offset)} calendar={false} />}
      />
      <button
        id="load-history"
        className="history-load"
        when={historyDays.value < 36500}
        onClick={loadMore}
      >
        {t(state.locale.value, "load_more_button")}
      </button>
    </div>
  );
}
