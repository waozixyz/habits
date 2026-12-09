import { Coin } from "../../../../modules/icons/coin";
import { state } from "../state";
import { writeStatus } from "../data/client";
import { t } from "../locale";
import { integer } from "../../../../modules/text/ascii";
import { gridRows } from "../../../../modules/ui/grid";
import {
  form,
  iconColumns,
  canSave,
  submitReward,
  removeReward,
  resetForm,
  stepPrice
} from "./state";
import { RewardIcon, iconLabel } from "./icons";

function choices(): number[][] {
  const ids: number[] = [];
  for (let i = 1; i <= 89; i++) {
    ids.push(i);
  }
  return gridRows(ids, iconColumns());
}

export function RewardForm() {
  return (
    <section className="shop-card">
      <h2>
        {t(
          state.locale.value,
          form.editing.value ? "shop_edit_title" : "shop_add_title"
        )}
      </h2>
      <div className="shop-controls">
        <button
          id="choose-reward-icon"
          className="shop-step"
          aria-label={t(state.locale.value, "icon_label")}
          aria-expanded={form.iconsOpen.value}
          onClick={() => {
            form.iconsOpen.value = !form.iconsOpen.value;
          }}
        >
          <RewardIcon id={() => form.icon.value} />
        </button>
        <input
          id="new-reward-name"
          className="field"
          aria-label={t(state.locale.value, "name_label")}
          maxLength={63}
          placeholder={t(state.locale.value, "shop_name_placeholder")}
          value={form.name.value}
          onInput={(value) => {
            form.name.value = value;
          }}
        />
      </div>
      <div
        id="reward-icons"
        role="group"
        aria-label={t(state.locale.value, "icon_label")}
        when={form.iconsOpen.value}
      >
        {choices().map((row, index) => (
          <div className="reward-icon-row" key={`icons-${index}`}>
            {row.map((id) => (
              <button
                id={`reward-icon-${id}`}
                key={`icon-${id}`}
                className={
                  form.icon.value === id ? "reward-choice selected" : "reward-choice"
                }
                aria-label={iconLabel(id)}
                aria-pressed={form.icon.value === id}
                onClick={() => {
                  form.icon.value = id;
                  form.iconsOpen.value = false;
                }}
              >
                <RewardIcon id={() => id} size={24} />
              </button>
            ))}
          </div>
        ))}
      </div>
      <label className="shop-label" htmlFor="new-reward-price">
        {t(state.locale.value, "shop_price_label")}
      </label>
      <div className="shop-controls">
        <button
          id="reward-price-less"
          className="shop-step"
          disabled={integer(form.price.value) <= 1}
          onClick={() => stepPrice(-1)}
        >
          −
        </button>
        <input
          id="new-reward-price"
          className="field shop-number"
          type="number"
          min={1}
          max={9999}
          aria-label={t(state.locale.value, "shop_price_label")}
          value={form.price.value}
          onInput={(value) => {
            form.price.value = value;
          }}
        />
        <button
          id="reward-price-more"
          className="shop-step"
          disabled={integer(form.price.value) >= 9999}
          onClick={() => stepPrice(1)}
        >
          +
        </button>
        <Coin size={18} className="coin-symbol" />
        <div className="sp" />
      </div>
      <button
        id="add-reward"
        className="shop-primary"
        disabled={!canSave()}
        onClick={submitReward}
      >
        {t(state.locale.value, form.editing.value ? "save_button" : "add_button")}
      </button>
      <div className="shop-controls" when={form.editing.value !== ""}>
        <button
          id="delete-reward"
          className="shop-action danger"
          disabled={writeStatus.value === "pending"}
          onClick={removeReward}
        >
          {t(state.locale.value, "delete_button")}
        </button>
        <button id="cancel-reward-edit" className="shop-action" onClick={resetForm}>
          {t(state.locale.value, "cancel_button")}
        </button>
      </div>
    </section>
  );
}
