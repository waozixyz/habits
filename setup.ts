import { model,commit,patch,readStatus } from "./data/client";
import { newHabit } from "./data/defaults";
import { state } from "./state";
import { t } from "./locale";

export function initialize() {
  if (readStatus.value!=="ok" || model.value.initialized || model.value.habits.length) return;
  const rows=patch(),habit=newHabit("meditation",t(state.locale.value,"default_meditation_name"),0);
  habit.description=t(state.locale.value,"default_meditation_description");
  habit.color_r=126;habit.color_g=183;habit.color_b=230;habit.sync_mode=1;
  rows.habits.push(habit);commit(rows);
}
