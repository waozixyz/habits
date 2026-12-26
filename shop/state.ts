import { signal } from "ziran";
import { state } from "../state";
import { bounds, viewport } from "ziran";
import { integer } from "ziran/text/ascii";
import { recordOwner, readStatus } from "../data/client";
import { saveReward, deleteReward, findReward, canChangeShop } from "./actions";
import { rewardIcon, rewardPrice, validRewardName } from "./validation";
import { suggestRewardIcon } from "./icon-tags";
import { activityPageSize } from "./activity";

let iconPicked = false;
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
  return Math.max(1, viewport().width - 32);
}

export function iconColumns(): number {
  const box = bounds("reward-icons");
  return Math.max(1, Math.floor((box ? box.width : shopWidth() - 32) / 52));
}

export function setRewardName(value: string) {
  form.name.value = value;
  if (!form.editing.value && !iconPicked) form.icon.value = suggestRewardIcon(value);
}

export function pickRewardIcon(id: number) {
  iconPicked = true;
  form.icon.value = id;
  form.iconsOpen.value = false;
}

export function resetForm() {
  iconPicked = false;
  draftVersion++;
  draftOwner = recordOwner.value;
  form.editing.value = "";
  form.name.value = "";
  form.price.value = "5";
  form.icon.value = 38;
  form.iconsOpen.value = false;
}

export function addReward() {
  if (readStatus.value === "ok") {
    resetForm();
    state.dialog.value = "reward";
  }
}

export function closeReward() {
  resetForm();
  state.dialog.value = "";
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
  state.dialog.value = "reward";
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
      state.dialog.value === "reward" &&
      state.screen.value === "shop" &&
      form.editing.value === editing &&
      form.name.value === name &&
      form.price.value === price &&
      form.icon.value === icon
    ) {
      closeReward();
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
