import { state } from "../state";
import { t } from "../locale";
import { model } from "../data/client";
import { rewards } from "../shop/actions";
import { purchaseStatistics } from "../shop/statistics";
import { substitute } from "../shop/presentation";
import { shopWidth } from "../shop/state";
import { IconButton } from "../components/icon-button";
import { today, now, dateText } from "ziran/time/time";
import { gridRows } from "ziran/ui/grid";
import { VirtualList } from "ziran/ui/virtual-list";
import { BarChart } from "ziran/charts/bars";
import { slotDate } from "../statistics/chart-data";
import type { Records } from "../data/records";
import type { PurchaseStatistics as PurchaseTotals } from "../shop/statistics";

let previousRecords: Records | undefined;
let previousDate = 0;
let previousTime = 0;
let previousTotals: PurchaseTotals | undefined;

function stats(id: string): PurchaseTotals {
  const records = model.value;
  const date = today();
  const at = now();
  if (id !== "") {
    return purchaseStatistics(records, id, date, at);
  }
  if (
    previousRecords !== records ||
    previousDate !== date ||
    previousTime !== at ||
    previousTotals === undefined
  ) {
    previousRecords = records;
    previousDate = date;
    previousTime = at;
    previousTotals = purchaseStatistics(records, id, date, at);
  }
  return previousTotals!;
}

function value(index: number): number {
  const row = stats("");
  return index === 0
    ? row.purchase_count
    : index === 1
      ? row.spent_coins
      : index === 2
        ? row.week_count
        : row.month_count;
}

function label(index: number): string {
  return t(
    state.locale.value,
    ["shop_stats_purchases", "shop_stats_spent", "shop_stats_week", "shop_stats_month"][
      index
    ]
  );
}

function PurchaseDiagram(props: { coins?: boolean }) {
  const title = () => label(props.coins ? 1 : 0);
  const values = () =>
    props.coins ? stats("").daily_coins : stats("").daily_purchases;
  return (
    <section className="shop-card">
      <h2>
        {title()} · {label(3)}
      </h2>
      <BarChart
        id={props.coins ? "purchase-spending-chart" : "purchase-count-chart"}
        label={title}
        values={values}
        labels={() => values().map((_value, index) => slotDate(index))}
        ticks={() => [slotDate(0), slotDate(29)]}
        width={() => Math.max(1, shopWidth() - 34)}
        color={() => "#00864b"}
        height={104}
      />
    </section>
  );
}

export function PurchaseStatistics() {
  return (
    <section
      className="shop-screen"
      when={state.screen.value === "purchase-statistics"}
    >
      <div className="shop-content">
        <div className="screen-titlebar">
          <IconButton
            id="purchase-statistics-back"
            icon={21}
            label={() => t(state.locale.value, "back_button")}
            onClick={() => {
              state.screen.value = "shop";
            }}
          />
          <h1>{t(state.locale.value, "shop_stats_title")}</h1>
        </div>
        <p className="shop-muted" when={stats("").purchase_count === 0}>
          {t(state.locale.value, "shop_stats_empty")}
        </p>
        <div when={stats("").purchase_count > 0}>
          {gridRows([0, 1, 2, 3], shopWidth() >= 280 ? 2 : 1).map((row, index) => (
            <div className="shop-controls" key={`stats-${index}`}>
              {row.map((item) => (
                <div
                  className="shop-card purchase-figure"
                  width={shopWidth() >= 280 ? (shopWidth() - 8) / 2 : shopWidth()}
                  key={`figure-${item}`}
                >
                  <p className="shop-balance-number">{value(item)}</p>
                  <p className="shop-muted">{label(item)}</p>
                </div>
              ))}
            </div>
          ))}
          <p className="shop-muted">
            {substitute(
              t(state.locale.value, "shop_stats_last"),
              dateText(stats("").last_date)
            )}
          </p>
          <PurchaseDiagram />
          <PurchaseDiagram coins />
        </div>
        <VirtualList
          id="reward-statistics-rows"
          count={() => rewards().length}
          rowHeight={156}
          render={(index) => (
            <div className="shop-card purchase-reward">
              <h2>{rewards()[index].name}</h2>
              <p>
                {t(state.locale.value, "shop_stats_purchases")}:{" "}
                {stats(rewards()[index].id).purchase_count} ·{" "}
                {t(state.locale.value, "shop_stats_month")}:{" "}
                {stats(rewards()[index].id).month_count}
              </p>
              <p
                className="shop-muted"
                when={stats(rewards()[index].id).purchase_count > 0}
              >
                {substitute(
                  t(state.locale.value, "shop_stats_last"),
                  dateText(stats(rewards()[index].id).last_date)
                )}
              </p>
            </div>
          )}
        />
      </div>
    </section>
  );
}
