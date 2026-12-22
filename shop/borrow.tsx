import { signal, viewport } from "ziran";
import { integer } from "ziran/text/ascii";
import { Dialog, DialogActions, DialogBody } from "ziran/ui/dialog";
import { recordOwner, setSetting } from "../data/client";
import { borrowLimitKey } from "../data/sync/settings";
import { t } from "../locale";
import { state } from "../state";
import { borrowLimit, canChangeShop } from "./actions";

const draft = signal("");
let owner = -1;

function close() {
  state.dialog.value = "";
}

function step(amount: number) {
  const value = integer(draft.value);
  draft.value = String(
    Math.max(0, Math.min(9999, (value === value ? value : 0) + amount))
  );
}

function canSave(): boolean {
  const value = integer(draft.value);
  return owner === recordOwner.value && canChangeShop() && value >= 0 && value <= 9999;
}

// Opens the bank with the current limit, 0 when none was set.
export function openBorrow() {
  if (canChangeShop()) {
    owner = recordOwner.value;
    draft.value = String(borrowLimit());
    state.dialog.value = "borrow";
  }
}

export function BorrowButton() {
  return (
    <button
      id="open-shop-bank"
      className="shop-action shop-bank"
      aria-label={t(state.locale.value, "shop_borrow_label")}
      title={t(state.locale.value, "shop_borrow_label")}
      disabled={!canChangeShop()}
      onClick={openBorrow}
    >
      <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden={true}>
        <path
          d="M3 9l9-5 9 5H3Zm1 11h16M6 12v5m6-5v5m6-5v5"
          fill="none"
          stroke="currentColor"
          stroke-width={1.8}
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>
  );
}

export function BorrowDialog() {
  return (
    <Dialog
      id="shop-bank-dialog"
      scrollable
      open={() => state.screen.value === "shop" && state.dialog.value === "borrow"}
      label={() => t(state.locale.value, "shop_borrow_label")}
      width={() => Math.min(380, viewport().width - 32)}
      onCancel={close}
    >
      <h2>{t(state.locale.value, "shop_borrow_label")}</h2>
      <DialogBody>
        <div className="shop-controls shop-bank-controls">
          <button
            className="shop-step"
            disabled={integer(draft.value) <= 0}
            onClick={() => step(-1)}
          >
            −
          </button>
          <input
            id="borrow-limit"
            aria-label={t(state.locale.value, "shop_borrow_label")}
            className="field shop-number"
            type="number"
            min={0}
            max={9999}
            value={draft.value}
            onInput={(value) => {
              draft.value = value;
            }}
          />
          <button
            className="shop-step"
            disabled={integer(draft.value) >= 9999}
            onClick={() => step(1)}
          >
            +
          </button>
        </div>
      </DialogBody>
      <DialogActions>
        <button className="mui-outlined" autoFocus={true} onClick={close}>
          {t(state.locale.value, "cancel_button")}
        </button>
        <button
          className="mui-filled"
          disabled={!canSave()}
          onClick={() => {
            if (canSave()) {
              const value = integer(draft.value);
              if (value === borrowLimit()) {
                close();
              } else {
                setSetting(borrowLimitKey, String(value), () => {
                  if (owner === recordOwner.value && state.dialog.value === "borrow") {
                    close();
                  }
                });
              }
            }
          }}
        >
          {t(state.locale.value, "save_button")}
        </button>
      </DialogActions>
    </Dialog>
  );
}
