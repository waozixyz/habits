import * as Shared from "../shared/surface.zi";
import * as Model from "./list_state.zi";
import * as Profile from "../profile/profile_state.zi";
import { HABITS_LIST_ADD, HABITS_LIST_ALL_STATISTICS, HABITS_LIST_SHOP } from "../habits_types.zi";
import { ButtonEmphasis, ButtonTone } from "kryon/control_props";
import { IconType } from "kryon/icon";
import * as NativeText from "kryon/text";
import { TextAlign } from "kryon/text_align";
import { Button } from "kryon/tsx/button";
import { SvgIcon } from "kryon/tsx/svg_icon";
import { Text } from "kryon/tsx/text";
import * as NativeShopIcon from "mingcute/mingcute_regular_shop";
import { Fill, CoinAmount } from "./visuals.tsx";

export function DrawHabitsSummary(x: s32, y: s32, width: s32): s32 {
    const list_state = Model.CurrentList();
    let heading_height = Model.Scale(34n);
    let button_height = Model.Scale(42n);
    let gap = Model.Scale(12n);
    let add_label = Model.Locale("habit_new_button");
    let add_width = Model.Width(add_label, list_state.font) + Model.Scale(40n);
    if (add_width < Model.Scale(120n)) {
        add_width = Model.Scale(120n);
    }
    let minimum_action_size: s32 = s32(44n);
    let action_size = Model.Scale(minimum_action_size);
    let action_gap = Model.Scale(8n);
    let icon_size = Model.Scale(20n);
    let profile_size = Model.Scale(44n);
    let coins = Shared.Coins(list_state.halves);
    let coins_width = list_state.font + Model.Scale(6n) + Model.Width(coins, list_state.font);
    let heading = Model.Locale("tab_habits");
    let heading_strong = Model.NewHeadingStrong();
    nativeSet(heading_strong, 0n, { start: 0n, end: s32(heading.count) });
    const standalone = Profile.visible;
    let due: s32 = s32(0n);
    let done: s32 = s32(0n);
    const today_days = Model.TodayDays();
    for (let index = s32(0n); index < Model.row_count; index += s32(1)) {
        if (nativeAt(today_days, index).planned) {
            due += 1n;
            if (nativeAt(today_days, index).complete) {
                done += 1n;
            }
        }
    }
    let summary = Model.Filled(Model.Locale("habits_done_count_label"), done, due);
    let cluster_width = coins_width + action_gap + action_size + action_gap + action_size;
    let group_width = cluster_width + gap + add_width;
    if (standalone) {
        group_width += gap + profile_size;
    }
    let wrapped = false;
    let action_y = y;
    let add_y = y;
    let add_height = button_height;
    let summary_y = y + heading_height + gap;
    let summary_width = width;
    let title_width = width;
    let add_x = x + width - add_width;
    let statistics_x = x + width - action_size;
    let shop_right = statistics_x - action_gap;
    let shop_x = shop_right - action_size;
    let coins_x = shop_x - action_gap - coins_width;
    if (standalone) {
        wrapped = width - group_width - gap < Model.Width(heading, Model.Scale(NativeText.Text24));
        if (wrapped) {
            action_y = y + heading_height + gap;
        }
        summary_y = action_y + action_size + gap;
        title_width = wrapped ? width : width - group_width - gap;
        let right = x + width;
        let profile_bounds = Shared.Bounds(right - profile_size, action_y, profile_size, profile_size);
        right -= profile_size + gap;
        let available_add_width = right - gap - cluster_width - x;
        if (add_width > available_add_width) {
            add_width = available_add_width;
        }
        add_x = right - add_width;
        add_y = action_y;
        add_height = action_size;
        right = add_x - gap;
        statistics_x = right - action_size;
        shop_right = statistics_x - action_gap;
        shop_x = shop_right - action_size;
        coins_x = shop_x - action_gap - coins_width;
        <Text
            session={list_state.session}
            props={{
                bounds: Shared.Bounds(x, y, title_width, heading_height),
                text: heading,
                size: Model.TitleFont(heading, title_width),
                strong: nativeSlice(heading_strong),
                wrap: NativeText.Wrap.TextWrapNone
            }}
        />;
        if (
            Button({
                session: list_state.session,
                props: {
                    id: 83200n,
                    key: u64(83200n),
                    bounds: profile_bounds,
                    label: Model.Locale("habit_entity_profile"),
                    icon_only: true,
                    circle: true,
                    emphasis: ButtonEmphasis.ButtonEmphasisGhost,
                    icon_type: s32(IconType.IconProfile),
                    image: Profile.picture,
                    disabled: list_state.modal_active || Profile.open_problem !== ""
                }
            })
        ) {
            Profile.open_requested = true;
        }
    } else {
        if (add_width > (width * 2n) / 3n) {
            add_width = (width * 2n) / 3n;
        }
        title_width = width - add_width - gap;
        add_x = x + width - add_width;
        let wide_actions_width =
            coins_width + Model.Scale(6n) + Model.Scale(10n) + action_gap + 2n * minimum_action_size;
        if (action_size < minimum_action_size && width >= wide_actions_width) {
            action_size = minimum_action_size;
            statistics_x = x + width - action_size;
            shop_right = statistics_x - action_gap;
            shop_x = shop_right - action_size;
            coins_x = shop_x - action_gap - coins_width;
        }
        action_y = summary_y + (Model.Scale(34n) - action_size) / 2n;
        summary_width = coins_x - x - gap;
        if (summary_width < Model.Width(summary, list_state.font)) {
            action_y = summary_y;
            summary_y += action_size + Model.Scale(6n);
            summary_width = width;
        }
        <Text
            session={list_state.session}
            props={{
                bounds: Shared.Bounds(x, y, title_width, heading_height),
                text: heading,
                size: Model.TitleFont(heading, title_width),
                strong: nativeSlice(heading_strong),
                wrap: NativeText.Wrap.TextWrapNone
            }}
        />;
    }
    if (Button({
        session: list_state.session,
        props: {
            id: 4100n,
            bounds: Shared.Bounds(add_x, add_y, add_width, add_height),
            label: add_label,
            tone: ButtonTone.ButtonToneAccent,
            emphasis: ButtonEmphasis.ButtonEmphasisFilled,
            pill: true,
            disabled: list_state.modal_active || Model.row_count >= list_state.habit_limit
        }
    })) {
        Model.Ask(HABITS_LIST_ADD, -1n, 0n);
        return 0n;
    }
    if (coins_x < x) {
        coins_x = x;
    }
    let coins_width_shown = shop_x - action_gap - coins_x;
    if (coins_width_shown < 0n) {
        coins_width_shown = 0n;
    }
    let icon_inset = (action_size - icon_size) / 2n;
    let shop_bounds = Shared.Bounds(shop_x, action_y, action_size, action_size);
    if (
        Button({
            session: list_state.session,
            props: {
                id: 4120n,
                bounds: shop_bounds,
                label: Model.Locale("habits_shop_button"),
                icon_only: true,
                tone: ButtonTone.ButtonToneNeutral,
                emphasis: ButtonEmphasis.ButtonEmphasisGhost,
                disabled: list_state.modal_active
            }
        })
    ) {
        Model.Ask(HABITS_LIST_SHOP, -1n, 0n);
        return 0n;
    }
    if (
        Button({
            session: list_state.session,
            props: {
                id: 4121n,
                bounds: Shared.Bounds(statistics_x, action_y, action_size, action_size),
                label: Model.Locale("habit_statistics_title"),
                icon_only: true,
                icon_type: s32(IconType.IconStat),
                tone: ButtonTone.ButtonToneNeutral,
                emphasis: ButtonEmphasis.ButtonEmphasisGhost,
                disabled: list_state.modal_active
            }
        })
    ) {
        Model.Ask(HABITS_LIST_ALL_STATISTICS, -1n, 0n);
        return 0n;
    }
    CoinAmount(
        coins,
        Shared.Bounds(coins_x, action_y, coins_width_shown, action_size),
        list_state.font
    );
    <SvgIcon
        session={list_state.session}
        props={{
            bounds: Shared.Bounds(shop_x + icon_inset, action_y + icon_inset, icon_size, icon_size),
            shape: NativeShopIcon.Shape,
            color: list_state.text_color
        }}
    />;
    list_state.anchor_coins = Shared.Bounds(coins_x, action_y, shop_right - coins_x, action_size);
    let progress_y = summary_y + Model.Scale(28n);
    let progress_height = Model.Scale(6n);
    <Text
        session={list_state.session}
        props={{
            bounds: Shared.Bounds(x, summary_y, summary_width, Model.Scale(24n)),
            text: summary,
            size: list_state.font,
            wrap: NativeText.Wrap.TextWrapNone
        }}
    />;
    list_state.anchor_progress = Shared.Bounds(x, summary_y, summary_width, Model.Scale(24n));
    let progress_width = summary_width;
    if (progress_width > Model.Scale(420n)) {
        progress_width = Model.Scale(420n);
    }
    Fill(
        Shared.Bounds(x, progress_y, progress_width, progress_height),
        float32(Model.Scale(3n)),
        Shared.Alpha(list_state.text_color, 0.12)
    );
    if (due > 0n && done > 0n) {
        let progress_fill = (progress_width * done) / due;
        if (progress_fill > progress_width) {
            progress_fill = progress_width;
        }
        Fill(
            Shared.Bounds(x, progress_y, progress_fill, progress_height),
            float32(Model.Scale(3n)),
            list_state.accent_color
        );
    }
    let bottom = progress_y + progress_height;
    if (list_state.account_sync_unavailable) {
        <Text
            session={list_state.session}
            props={{
                bounds: Shared.Bounds(x, bottom, summary_width, Model.Scale(20n)),
                text: Model.Locale("habit_sync_unavailable"),
                size: list_state.small_font,
                vertical_align: TextAlign.TextAlignCenter,
                wrap: NativeText.Wrap.TextWrapNone
            }}
        />;
        bottom += Model.Scale(26n);
    }
    return bottom - Model.Scale(34n);
}
