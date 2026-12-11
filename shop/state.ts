import { signal } from "ziran";
import { state } from "../state";
import { bounds, viewport } from "ziran";
import { integer } from "ziran/text/ascii";
import { setSetting, recordOwner, readStatus } from "../data/client";
import {
  saveReward,
  deleteReward,
  borrowLimit,
  findReward,
  canChangeShop
} from "./actions";
import { rewardIcon, rewardPrice, validRewardName } from "./validation";
import { activityPageSize } from "./activity";

let draftOwner = -1,
  draftVersion = 0;
export const form = {
  editing: signal(""),
  name: signal(""),
  price: signal("5"),
  icon: signal(38),
  iconsOpen: signal(false)
};
export const activityLimit = signal(activityPageSize);

export function shopWidth(): number {
  return Math.min(520, viewport().width - 32);
}

export function iconColumns(): number {
  const box = bounds("reward-icons");
  return Math.max(1, Math.floor((box ? box.width : shopWidth() - 32) / 52));
}

export function resetForm() {
  draftVersion++;
  draftOwner = recordOwner.value;
  form.editing.value = "";
  form.name.value = "";
  form.price.value = "5";
  form.icon.value = 38;
  form.iconsOpen.value = false;
}

export function openShop() {
  resetForm();
  activityLimit.value = activityPageSize;
  state.dialog.value = "";
  state.screen.value = "shop";
}

export function editReward(id: string) {
  if (readStatus.value !== "ok") {
    return;
  }
  const row = findReward(id);
  if (!row || row.deleted_at !== 0) {
    return;
  }
  draftVersion++;
  draftOwner = recordOwner.value;
  form.editing.value = id;
  form.name.value = row.name;
  form.price.value = String(rewardPrice(row.price));
  form.icon.value = rewardIcon(row.icon);
  form.iconsOpen.value = false;
}

export function canSave(): boolean {
  const price = integer(form.price.value);
  return (
    canChangeShop() && validRewardName(form.name.value) && price >= 1 && price <= 9999
  );
}

function savedDraft(): () => void {
  const owner = draftOwner,
    version = draftVersion,
    editing = form.editing.value,
    name = form.name.value,
    price = form.price.value,
    icon = form.icon.value;
  return () => {
    if (
      owner === recordOwner.value &&
      version === draftVersion &&
      state.screen.value === "shop" &&
      form.editing.value === editing &&
      form.name.value === name &&
      form.price.value === price &&
      form.icon.value === icon
    ) {
      resetForm();
    }
  };
}

export function submitReward() {
  if (draftOwner === recordOwner.value && state.screen.value === "shop" && canSave()) {
    saveReward(
      form.editing.value,
      form.name.value,
      integer(form.price.value),
      form.icon.value,
      savedDraft()
    );
  }
}

export function removeReward() {
  if (draftOwner === recordOwner.value && state.screen.value === "shop") {
    deleteReward(form.editing.value, savedDraft());
  }
}

export function stepPrice(step: number) {
  const price = integer(form.price.value);
  form.price.value = String(
    Math.max(1, Math.min(9999, (price === price ? price : 5) + step))
  );
}

export function changeBorrow(value: string) {
  const number = integer(value);
  if (canChangeShop() && number >= 0 && number <= 9999) {
    setSetting("habit_shop_borrow_limit", String(number));
  }
}

export function stepBorrow(step: number) {
  changeBorrow(String(Math.max(0, Math.min(9999, borrowLimit() + step))));
}
