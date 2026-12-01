import * as ViewData from "../model/frames.zi";
import * as Model from "./list_state.zi";
import { HABITS_SCREEN_HISTORY } from "habit_model_types";
import { HABITS_LIST_NONE } from "../habits_types.zi";
import { Rectangle } from "kryon/geometry";
import { SamplePointer } from "kryon/pointer_input";
import { Overview } from "./overview.tsx";
import { HabitPage } from "./page.tsx";

export function HabitsListView(): void {
    const list_state = Model.CurrentList();
    Model.SetList(ViewData.ReadList());
    list_state.action = HABITS_LIST_NONE;
    list_state.action_habit = -1n;
    list_state.action_day = 0n;
    list_state.action_target = -1n;
    list_state.action_decrement = false;
    list_state.save = false;
    list_state.anchor_progress = nativeInit<Rectangle>({});
    list_state.anchor_coins = nativeInit<Rectangle>({});
    list_state.anchor_table = nativeInit<Rectangle>({});
    list_state.anchor_history = nativeInit<Rectangle>({});
    list_state.anchor_statistics = nativeInit<Rectangle>({});
    list_state.anchor_edit = nativeInit<Rectangle>({});
    list_state.anchor_day = nativeInit<Rectangle>({});
    list_state.first_day = nativeInit<Rectangle>({});
    Model.SetPointerFrame(SamplePointer());
    Model.ReadRows();
    let page =
        list_state.screen_mode === HABITS_SCREEN_HISTORY &&
        list_state.selected >= 0n &&
        list_state.selected < Model.row_count &&
        !Model.Row(list_state.selected).deactivated;
    if (page) {
        HabitPage();
    } else {
        let page_padding = Model.Scale(16n);
        let page_bounds = list_state.bounds;
        page_bounds.x = page_bounds.x + float32(page_padding);
        page_bounds.width = page_bounds.width - float32(page_padding) * 2.0;
        nativeDeref(list_state).bounds = page_bounds;
        Overview();
    }
    ViewData.WriteList(nativeDeref(list_state));
}
