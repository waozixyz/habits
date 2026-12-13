import {
  model,
  commit,
  patch,
  setting,
  newId,
  recordOwner,
  readStatus,
  writeStatus
} from "../data/client";
import { now, today, localDate } from "ziran/time/time";
import { state } from "../state";
import { t } from "../locale";
import { dayEdit } from "../data/merge";
import { ago, findHabit } from "../habit/selectors";
import { dailyRewardCoins, dailyRewardDay } from "../habit/coins";
import { balanceOf, earned } from "./wallet";
import { copyObject } from "ziran/json/json";
import type { RewardRecord, Records } from "../data/records";
import { trim } from "ziran/text/ascii";
import {
  rewardIcon,
  rewardPrice,
  savedBorrowLimit,
  validRewardName
} from "./validation";

export function canChangeShop(): boolean {
  return readStatus.value === "ok" && writeStatus.value !== "pending";
}

let balanceRecords: Records | undefined;
let balanceHalves = 0;

export function balance(): number {
  if (balanceRecords !== model.value) {
    const next = model.value,
      edit = dayEdit(next.days);
    if (
      edit !== undefined &&
      balanceRecords !== undefined &&
      edit.before === balanceRecords.days &&
      balanceRecords.habits === next.habits &&
      balanceRecords.changes === next.changes &&
      balanceRecords.wallet === next.wallet &&
      balanceRecords.settings === next.settings
    ) {
      const habit = findHabit(edit.row.habit_id);
      if (habit !== undefined) {
        if (edit.previous !== undefined) {
          balanceHalves -= earned(habit, edit.previous, next.changes);
        }
        balanceHalves += earned(habit, edit.row, next.changes);
      }
    } else {
      balanceHalves = balanceOf(next);
    }
    balanceRecords = next;
  }
  return balanceHalves;
}

export function claimed(date: number): boolean {
  for (let i = 0; i < model.value.wallet.length; i++) {
    const row = model.value.wallet[i];
    if (
      row.kind === 3 &&
      row.deleted_at === 0 &&
      (row.local_date === date || (row.local_date === 0 && localDate(row.at) === date))
    ) {
      return true;
    }
  }
  return false;
}

export function rewardDay(): number {
  let count = 1;
  while (count <= model.value.wallet.length && claimed(ago(count))) {
    count++;
  }
  return dailyRewardDay(count);
}

export function dailyCoins(): number {
  return dailyRewardCoins(rewardDay());
}

export function claim() {
  if (!canChangeShop() || claimed(today())) {
    return;
  }
  const rows = patch(),
    at = now();
  rows.wallet.push({
    id: `daily:${today()}`,
    kind: 3,
    reward_id: "",
    name: t(state.locale.value, "shop_daily_title"),
    coins: dailyCoins(),
    at,
    local_date: today(),
    updated_at: at,
    deleted_at: 0
  });
  commit(rows);
}

let rewardRecords: RewardRecord[] | undefined;
let visibleRewards: RewardRecord[] = [];

export function rewards(): RewardRecord[] {
  if (rewardRecords === model.value.rewards) {
    return visibleRewards;
  }
  const rows: RewardRecord[] = [];
  for (let i = 0; i < model.value.rewards.length; i++) {
    if (model.value.rewards[i].deleted_at === 0) {
      rows.push(model.value.rewards[i]);
    }
  }
  rewardRecords = model.value.rewards;
  visibleRewards = rows;
  return rows;
}

export function findReward(id: string): RewardRecord | undefined {
  for (let i = 0; i < model.value.rewards.length; i++) {
    if (model.value.rewards[i].id === id) {
      return model.value.rewards[i];
    }
  }
  return undefined;
}

export function borrowLimit(): number {
  return savedBorrowLimit(setting("habit_shop_borrow_limit"));
}

export function buy(id: string): boolean {
  if (!canChangeShop()) {
    return false;
  }
  const all = rewards();
  for (let i = 0; i < all.length; i++) {
    if (all[i].id === id) {
      const reward = all[i];
      if (reward.price * 2 > balance() + borrowLimit() * 2) {
        return false;
      }
      const rows = patch(),
        at = now();
      rows.wallet.push({
        id: newId("purchase"),
        kind: 1,
        reward_id: id,
        name: reward.name,
        coins: reward.price,
        at,
        local_date: today(),
        updated_at: at,
        deleted_at: 0
      });
      return commit(rows, recordOwner.value, () => {
        if (
          state.screen.value === "shop" &&
          state.dialog.value === "buy" &&
          state.rewardId.value === id
        ) {
          state.dialog.value = "";
        }
      });
    }
  }
  return false;
}

export function saveReward(
  id: string,
  name: string,
  price: number,
  icon: number,
  onSaved?: () => void
): boolean {
  if (
    !canChangeShop() ||
    !validRewardName(name) ||
    price !== Math.floor(price) ||
    price !== price ||
    Math.abs(price) > 9007199254740991
  ) {
    return false;
  }
  const stored = findReward(id);
  if (id ? !stored || stored.deleted_at !== 0 : rewards().length >= 64) {
    return false;
  }
  const row = stored
    ? (copyObject(stored) as RewardRecord)
    : {
        id: newId("reward"),
        name: "",
        price: 5,
        icon: 38,
        updated_at: 0,
        deleted_at: 0
      };
  row.name = trim(name);
  row.price = rewardPrice(price);
  row.icon = rewardIcon(icon);
  row.updated_at = now();
  const rows = patch();
  rows.rewards.push(row);
  return commit(rows, recordOwner.value, onSaved);
}

export function deleteReward(id: string, onSaved?: () => void): boolean {
  if (!canChangeShop()) {
    return false;
  }
  const all = rewards();
  for (let i = 0; i < all.length; i++) {
    if (all[i].id === id) {
      const row = copyObject(all[i]) as RewardRecord;
      row.updated_at = now();
      row.deleted_at = row.updated_at;
      const rows = patch();
      rows.rewards.push(row);
      return commit(rows, recordOwner.value, onSaved);
    }
  }
  return false;
}
