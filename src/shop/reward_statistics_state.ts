import { nativeZero } from "ziran:contracts";
import * as Shared from "surface";
import * as Shop from "shop_state";
import { HabitsShopReward } from "habits_ui_types";
import * as Text from "kryon/text";
import { Color } from "kryon/drawing_props";
import { TextHeight } from "kryon/text_measure";
import { TextAlign } from "kryon/text_align";
import { Vec } from "std/vec";
import { Append } from "std/format";
import { SemanticKind } from "kryon/Semantic";

export function PurchaseDate(date: s32): string {
    let month: s32 = date / 100n % 100n;
    let day: s32 = date % 100n;
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), s64(date / 10000n));
    Append(nativeRef(out), "-");
    if (month < 10n) {
        Append(nativeRef(out), "0");
    }
    Append(nativeRef(out), s64(month));
    Append(nativeRef(out), "-");
    if (day < 10n) {
        Append(nativeRef(out), "0");
    }
    Append(nativeRef(out), s64(day));
    return BuilderFinish(out);
}
export function RewardStatisticsText(reward_input: NativeInput<HabitsShopReward>): string {
    let reward = nativeInit<HabitsShopReward>(reward_input);
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), Shop.Locale("shop_stats_purchases"));
    Append(nativeRef(out), ": ");
    Append(nativeRef(out), reward.statistics.purchase_count);
    Append(nativeRef(out), " · ");
    Append(nativeRef(out), Shop.Locale("shop_stats_month"));
    Append(nativeRef(out), ": ");
    Append(nativeRef(out), reward.statistics.month_count);
    return BuilderFinish(out);
}
export function RewardStatisticsHeight(reward_input: NativeInput<HabitsShopReward>, width: s32): s32 {
    let reward = nativeInit<HabitsShopReward>(reward_input);
    let inner: s32 = width - Shop.Scale(Shop.SHOP_CARD_PADDING * 2n + 10n);
    let height: s32 = Shop.ParagraphHeight(RewardStatisticsText(reward), inner, Shop.CurrentShop().small_font);
    if (reward.statistics.purchase_count > 0n) {
        height += Shop.Scale(4n) + Shop.ParagraphHeight(Shop.Filled(Shop.Locale("shop_stats_last"), PurchaseDate(reward.statistics.last_date)), inner, Shop.CurrentShop().small_font);
    }
    return height + Shop.Scale(14n);
}
export function StatisticsColor(index: s32): Color {
    let colors: NativeArray<Color, 4n> = [{ r: 63n, g: 137n, b: 216n, a: 255n }, Shop.CoinColor(), { r: 48n, g: 159n, b: 128n, a: 255n }, { r: 155n, g: 104n, b: 207n, a: 255n }];
    return nativeAt(colors, index);
}
export function StatisticsLabel(index: s32): string {
    let keys: NativeArray<string, 4n> = ["shop_stats_purchases", "shop_stats_spent", "shop_stats_week", "shop_stats_month"];
    return Shop.Locale(nativeAt(keys, index));
}
export function StatisticsValue(index: s32): string {
    let values: NativeArray<s64, 4n> = [Shop.CurrentShop().statistics.purchase_count, Shop.CurrentShop().statistics.spent_coins, Shop.CurrentShop().statistics.week_count, Shop.CurrentShop().statistics.month_count];
    return Shared.Number(nativeAt(values, index));
}
export function StatisticsColumns(width: s32): s32 {
    return width >= Shop.Scale(280n) ? 2n : 1n;
}
export function StatisticsInnerWidth(width: s32): s32 {
    return (width - Shop.Scale(8n) * (StatisticsColumns(width) - 1n)) / StatisticsColumns(width) - Shop.Scale(32n);
}
export function StatisticsNumberHeight(width: s32): s32 {
    let height: s32 = Shop.Scale(30n);
    for (let index: s32 = s32(0n); index <= 3n; index += 1n) {
        let value_h: s32 = TextHeight(Shop.CurrentShop().session, { key: 0n, bounds: Shared.Bounds(0n, 0n, StatisticsInnerWidth(width), 0n), text: StatisticsValue(index), size: Shop.CurrentShop().font + Shop.Scale(6n), fallback_font: 0n, style_kind: 0n, id: 0n, semantic_kind: SemanticKind.SemanticNone, heading_level: 0n, class_name: 0n, wrap: Text.Wrap.TextWrapAnywhere, align: TextAlign.TextAlignStart, vertical_align: TextAlign.TextAlignStart, disabled: false, selectable: false, strikethrough: false, strong: nativeZero<NativeSlice<Text.Range>>(), typing: false, typed: 0n, links: nativeZero<NativeSlice<Text.Range>>(), typeface: "", line_gap: 0n, rotation: 0.0, origin: { x: 0.0, y: 0.0 } });
        if (value_h > height) {
            height = value_h;
        }
    }
    return height;
}
export function StatisticsCardHeight(width: s32): s32 {
    let inner: s32 = StatisticsInnerWidth(width);
    let height: s32 = 0n;
    for (let index: s32 = s32(0n); index <= 3n; index += 1n) {
        let label_h: s32 = Shop.ParagraphHeight(StatisticsLabel(index), inner, Shop.CurrentShop().small_font);
        if (label_h > height) {
            height = label_h;
        }
    }
    return height + StatisticsNumberHeight(width) + Shop.Scale(34n);
}
export function StatisticsHeight(width: s32): s32 {
    let title_h: s32 = Shop.SectionTitleHeight(Shop.Locale("shop_stats_title"), width) + Shop.Scale(10n);
    if (Shop.CurrentShop().statistics.purchase_count === 0n) {
        return title_h + Shop.ParagraphHeight(Shop.Locale("shop_stats_empty"), width, Shop.CurrentShop().small_font);
    }
    let rows: s32 = 4n / StatisticsColumns(width);
    let last: string = Shop.Filled(Shop.Locale("shop_stats_last"), PurchaseDate(Shop.CurrentShop().statistics.last_date));
    return title_h + rows * StatisticsCardHeight(width) + rows * Shop.Scale(8n) + Shop.ParagraphHeight(last, width, Shop.CurrentShop().small_font);
}
export function StatisticsRewardHeight(reward_input: NativeInput<HabitsShopReward>, width: s32): s32 {
    let reward = nativeInit<HabitsShopReward>(reward_input);
    return Shop.ParagraphHeight(reward.name, width - Shop.Scale(32n), Shop.CurrentShop().font) + RewardStatisticsHeight(reward, width) + Shop.Scale(32n);
}
