import * as Shared from "../shared/surface.ts";
import * as Model from "./list_state.ts";
import * as Profile from "../profile/profile_state.ts";
import { HABITS_LIST_ADD, HABITS_LIST_ALL_STATISTICS, HABITS_LIST_SHOP } from "../habits_types";
import { ButtonEmphasis, ButtonTone } from "kryon/control_props";
import { IconType } from "kryon/icon";
import * as NativeText from "kryon/text";
import { TextAlign } from "kryon/text_align";
import { Button } from "kryon/tsx/button";
import { SvgIcon } from "kryon/tsx/svg_icon";
import { Text } from "kryon/tsx/text";
import * as NativeShopIcon from "mingcute/mingcute_regular_shop";
import { Fill, CoinAmount } from "./visuals";
import * as NativeButton from "kryon/button";

export function DrawHabitsSummary(x: s32, y: s32, width: s32): s32 {
    const list_state = Model.CurrentList();
    let top_pad = Model.Scale(16n);
    let heading_height = Model.Scale(34n);
    let button_height = Model.Scale(42n);
    let gap = Model.Scale(12n);
    let add_label = Model.Locale("new_button");
    let add_width = Model.Width(add_label, list_state.font) + Model.Scale(40n);
    if (add_width < Model.Scale(120n)) {
        add_width = Model.Scale(120n);
    }
    let standalone = Profile.visible;
    let profile_size = Model.Scale(44n);
    let header_y = y + top_pad;
    let actions_right = x + width;
    if (standalone && width > profile_size + gap) {
        actions_right -= profile_size + gap;
    }
    if (add_width > ((actions_right - x) * 2n) / 3n) {
        add_width = ((actions_right - x) * 2n) / 3n;
    }
    let coins = Shared.Coins(list_state.halves);
    let coins_width = list_state.font + Model.Scale(6n) + Model.Width(coins, list_state.font);
    let heading = Model.Locale("tab_habits");
    let heading_strong = Model.NewHeadingStrong();
    nativeSet(heading_strong, 0n, { start: 0n, end: s32(heading.count) });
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
    let summary = Model.Filled(Model.Locale("done_count_label"), done, due);
    let minimum_action_size: s32 = s32(44n);
    let action_size = Model.Scale(minimum_action_size);
    let action_gap = Model.Scale(8n);
    let icon_size = Model.Scale(20n);
    let coin_padding = Model.Scale(6n);
    let coin_gap = Model.Scale(10n);
    let wide_actions_width =
        coins_width + coin_padding + coin_gap + action_gap + 2n * minimum_action_size;
    if (action_size < minimum_action_size && width >= wide_actions_width) {
        action_size = minimum_action_size;
    }
    let icon_inset = (action_size - icon_size) / 2n;
    let statistics_x = x + width - action_size;
    let shop_right = statistics_x - action_gap;
    let shop_icon_x = shop_right - action_size + icon_inset;
    let shop_x = shop_icon_x - coins_width - coin_gap - coin_padding;
    if (shop_x < x) {
        shop_x = x;
        coin_padding = 0n;
        coins_width = shop_icon_x - x - Model.Scale(5n);
    }
    let summary_y = header_y + heading_height + gap;
    let action_y = summary_y + (Model.Scale(34n) - action_size) / 2n;
    let summary_width = shop_x - x - gap;
    if (summary_width < Model.Width(summary, list_state.font)) {
        action_y = summary_y;
        summary_y += action_size + Model.Scale(6n);
        summary_width = width;
    }
    <Text
        session={list_state.session}
        props={{
            bounds: Shared.Bounds(x, header_y, actions_right - x - add_width - gap, heading_height),
            text: heading,
            size: Model.TitleFont(heading, actions_right - x - add_width - gap),
            strong: nativeSlice(heading_strong),
            wrap: NativeText.Wrap.TextWrapNone
        }}
    />;
    if (standalone && width > profile_size + gap) {
        if (
            Button({
                session: list_state.session,
                props: nativeInit<NativeButton.Props>({
                    id: 83200n,
                    key: u64(83200n),
                    bounds: Shared.Bounds(x + width - profile_size, header_y, profile_size, profile_size),
                    label: Model.Locale("entity_profile"),
                    icon_only: true,
                    circle: true,
                    emphasis: ButtonEmphasis.ButtonEmphasisGhost,
                    icon_type: s32(IconType.IconProfile),
                    image: Profile.picture,
                    disabled: list_state.modal_active || Profile.open_problem !== ""
                }),
            })
        ) {
            Profile.RequestOpen();
        }
    }
    if (
        Button({
            session: list_state.session,
            props: nativeInit<NativeButton.Props>({
                id: 4100n,
                bounds: Shared.Bounds(actions_right - add_width, header_y, add_width, button_height),
                label: add_label,
                tone: ButtonTone.ButtonToneAccent,
                emphasis: ButtonEmphasis.ButtonEmphasisFilled,
                pill: true,
                disabled: list_state.modal_active || list_state.records_loading || Model.row_count >= list_state.habit_limit
            }),
        })
    ) {
        Model.Ask(HABITS_LIST_ADD, -1n, 0n);
        return 0n;
    }
    if (
        Button({
            session: list_state.session,
            props: nativeInit<NativeButton.Props>({
                id: 4120n,
                bounds: Shared.Bounds(shop_x, action_y, shop_right - shop_x, action_size),
                label: Model.Locale("shop_button"),
                invisible: true,
                disabled: list_state.modal_active || list_state.records_loading
            }),
        })
    ) {
        Model.Ask(HABITS_LIST_SHOP, -1n, 0n);
        return 0n;
    }
    if (
        Button({
            session: list_state.session,
            props: nativeInit<NativeButton.Props>({
                id: 4121n,
                bounds: Shared.Bounds(statistics_x, action_y, action_size, action_size),
                label: Model.Locale("statistics_title"),
                icon_only: true,
                icon_type: s32(IconType.IconStat),
                tone: ButtonTone.ButtonToneNeutral,
                emphasis: ButtonEmphasis.ButtonEmphasisGhost,
                disabled: list_state.modal_active || list_state.records_loading
            }),
        })
    ) {
        Model.Ask(HABITS_LIST_ALL_STATISTICS, -1n, 0n);
        return 0n;
    }
    CoinAmount(
        coins,
        Shared.Bounds(shop_x + coin_padding, action_y, coins_width, action_size),
        list_state.font
    );
    <SvgIcon
        session={list_state.session}
        props={{
            bounds: Shared.Bounds(shop_icon_x, action_y + icon_inset, icon_size, icon_size),
            shape: NativeShopIcon.Shape,
            color: list_state.text_color
        }}
    />;
    list_state.anchor_coins = Shared.Bounds(shop_x, action_y, shop_right - shop_x, action_size);
    let progress_y = summary_y + Model.Scale(28n);
    let progress_height = Model.Scale(6n);
    if (!list_state.records_loading) {
        <Text
            session={list_state.session}
            props={{
                bounds: Shared.Bounds(x, summary_y, summary_width, Model.Scale(24n)),
                text: summary,
                size: list_state.font,
                wrap: NativeText.Wrap.TextWrapNone
            }}
        />;
    }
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
    if (list_state.account_sync_pending) {
        let segment = progress_width / 3n;
        let phase = s32(s64(list_state.now * 1000.0) % 1800n);
        if (phase > 900n) {
            phase = 1800n - phase;
        }
        let offset = ((progress_width - segment) * phase) / 900n;
        Fill(
            Shared.Bounds(x + offset, progress_y, segment, progress_height),
            float32(Model.Scale(3n)),
            list_state.accent_color
        );
    } else if (due > 0n && done > 0n) {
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
                text: Model.Locale("sync_unavailable"),
                size: list_state.small_font,
                vertical_align: TextAlign.TextAlignCenter,
                wrap: NativeText.Wrap.TextWrapNone
            }}
        />;
        bottom += Model.Scale(26n);
    }
    return bottom - Model.Scale(34n);
}
