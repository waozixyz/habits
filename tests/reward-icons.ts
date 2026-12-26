import { print } from "ziran";
import { model, readStatus } from "../data/client";
import { rewardIconTags, suggestRewardIcon } from "../shop/icon-tags";
import { addReward, editReward, form, pickRewardIcon, setRewardName } from "../shop/state";
import { rewardIcon } from "../shop/validation";

function expectIcon(name: string, id: number) {
  setRewardName(name);
  if (form.icon.value !== id) throw new Error(name + " selected " + form.icon.value);
}

export function main(): void {
  if (rewardIconTags.length !== 89) throw new Error("Missing reward icons");
  for (let i = 0; i < rewardIconTags.length; i++) {
    for (const tag of rewardIconTags[i].split("|")) {
      if (!tag || rewardIcon(i + 1) !== i + 1 || suggestRewardIcon(tag) !== i + 1) {
        throw new Error("Wrong tag for icon " + (i + 1) + ": " + tag);
      }
    }
  }
  readStatus.value = "ok";
  addReward();
  expectIcon("sweet", 59);
  expectIcon("Some SWEETS!", 59);
  expectIcon("swete", 59);
  expectIcon("A bubble-tea", 86);
  expectIcon("Chocolate ice cream", 57);
  expectIcon("steam", 38);
  expectIcon("coffee", 85);
  expectIcon("", 38);
  expectIcon("Pizza", 42);
  pickRewardIcon(42);
  expectIcon("Movie night", 42);
  pickRewardIcon(38);
  expectIcon("cookies", 38);
  addReward();
  expectIcon("Movie night", 39);
  model.value.rewards.push({
    id: "saved", name: "tea", price: 5, icon: 12, updated_at: 1, deleted_at: 0
  });
  editReward("saved");
  expectIcon("energy drink", 12);
  pickRewardIcon(89);
  expectIcon("soda", 89);
  print("PASS reward icon tags, live suggestions, manual choices and edits");
}
