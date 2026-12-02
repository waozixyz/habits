import { nativeZero } from "ziran:contracts";
import * as ViewData from "frames";
import * as TextField from "kryon/text_field";
import { Bounds, Number, Coins, Surface } from "surface";
import { Vector2 } from "kryon/geometry";
import { Vec } from "std/vec";
import { ScalePixels } from "kryon/DPI";
import * as Image from "kryon/image";
import * as Text from "kryon/text";
import { Color } from "kryon/drawing_props";
import { SemanticKind } from "kryon/Semantic";
import { TextAlign } from "kryon/text_align";
import { TextWidth, TextHeight } from "kryon/text_measure";
import { HabitsShopFrame, HabitsShopReward, HabitsShopActivity } from "habits_ui_types";
import { HabitsCoinColor } from "coin_color";
import { HABIT_ICON_GIFT } from "habit_icons";
import { RewardIconAsset, RewardIconLabelKey, REWARD_ICON_COUNT } from "reward_icons";
import { HabitRewardPriceClamp, HabitRewardIconClamp } from "habit_coins";
import { Append } from "std/format";

export const SHOP_COLUMN_MAX = 640n;
export const SHOP_DEFAULT_PRICE = 5n;
export const SHOP_BALANCE_HEIGHT = 92n;
export const SHOP_ROW_HEIGHT = 60n;
export const SHOP_ROW_GAP = 8n;
export const SHOP_GAP = 16n;
export const SHOP_SCROLLBAR_ROOM = 14n;
export const SHOP_CARD_PADDING = 16n;
export const SHOP_FORM_PADDING = 14n;
export const SHOP_FIELD_HEIGHT = 44n;
export const SHOP_ICON_SIZE = 40n;
export const SHOP_ICON_STEP_X = 48n;
export const SHOP_ICON_STEP_Y = 44n;
export const SHOP_BACK_SHAPE = "S1.8rr:M15 5L8 12L15 19";
export const SHOP_BORROW_LIMIT_MAX = 9999n;
export const SHOP_ACTIVITY_ROW = 40n;
export const SHOP_DONE_SHAPE = "S2rr:M5 12L10 17L19 7";
export const SHOP_DAILY_CLAIM_HEIGHT = 44n;
export let shop: HabitsShopFrame = nativeZero<HabitsShopFrame>();
export function RewardImage(icon: s32): Image.Props {
    return { asset_path: RewardIconAsset(icon), alt_text: Locale(RewardIconLabelKey(icon)), bounds: { x: 0.0, y: 0.0, width: 0.0, height: 0.0 }, source: { x: 0.0, y: 0.0, width: 0.0, height: 0.0 }, origin: { x: 0.0, y: 0.0 }, rotation: 0.0, fit: Image.ImageFit.ImageFitStretch, class_name: 0n, id: 0n, radius: 0.0, texture: { id: 0n, width: 0n, height: 0n, mipmaps: 0n, format: 0n }, tint: 0n, key: 0n, smooth: true, mesh: nativeZero<Image.ImageMesh>(), clip_polygon: nativeZero<NativeSlice<Vector2>>(), preview_path: "", full_size: { x: 0.0, y: 0.0 } };
}
export function Scale(pixels: s32): s32 {
    return ScalePixels(pixels, shop.scale);
}
export function Width(text: string, font: s32): s32 {
    return TextWidth(shop.session, { key: 0n, bounds: { x: 0.0, y: 0.0, width: 0.0, height: 0.0 }, text: text, size: font, fallback_font: 0n, style_kind: 0n, id: 0n, semantic_kind: SemanticKind.SemanticNone, heading_level: 0n, class_name: 0n, wrap: Text.Wrap.TextWrapAuto, align: TextAlign.TextAlignStart, vertical_align: TextAlign.TextAlignStart, disabled: false, selectable: false, strikethrough: false, strong: nativeZero<NativeSlice<Text.Range>>(), typing: false, typed: 0n, links: nativeZero<NativeSlice<Text.Range>>(), typeface: "", line_gap: 0n, rotation: 0.0, origin: { x: 0.0, y: 0.0 } });
}
export function ParagraphHeight(text: string, width: s32, font: s32): s32 {
    return TextHeight(shop.session, { key: 0n, bounds: Bounds(0n, 0n, width, 0n), text: text, size: font, fallback_font: 0n, style_kind: 0n, id: 0n, semantic_kind: SemanticKind.SemanticNone, heading_level: 0n, class_name: 0n, wrap: Text.Wrap.TextWrapAuto, align: TextAlign.TextAlignStart, vertical_align: TextAlign.TextAlignStart, disabled: false, selectable: false, strikethrough: false, strong: nativeZero<NativeSlice<Text.Range>>(), typing: false, typed: 0n, links: nativeZero<NativeSlice<Text.Range>>(), typeface: "", line_gap: 0n, rotation: 0.0, origin: { x: 0.0, y: 0.0 } });
}
export function CoinColor(): Color {
    return HabitsCoinColor(shop.highlight_color, shop.text_color);
}
export function Filled(template: string, value: string): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    let at: s64 = 0n;
    while (at < template.count) {
        if (at + 1n < template.count && nativeAt(template, at) === u8(37n) && nativeAt(template, at + 1n) === u8(115n)) {
            Append(nativeRef(out), value);
            at += 2n;
        } else {
            Append(nativeRef(out), nativeSlice(template, at, at + 1n));
            at += 1n;
        }
    }
    return BuilderFinish(out);
}
export function CoinAmountWidth(amount: string, font: s32): s32 {
    return font + Scale(6n) + Width(amount, font);
}
export function FormReset(): void {
    shop.editing = "";
    shop.name = "";
    shop.name_cursor = 0n;
    shop.name_anchor = 0n;
    shop.name_scroll_x = 0n;
    shop.name_focused = false;
    shop.price = SHOP_DEFAULT_PRICE;
    shop.price_focused = false;
    shop.price_scroll_x = 0n;
    shop.icon = HABIT_ICON_GIFT;
    shop.icon_open = false;
    PriceText();
}
export function FormEdit(reward_input: NativeInput<HabitsShopReward>): void {
    let reward = nativeInit<HabitsShopReward>(reward_input);
    shop.editing = reward.id;
    shop.name = reward.name;
    shop.name_cursor = s32(reward.name.count);
    shop.name_anchor = shop.name_cursor;
    shop.name_scroll_x = 0n;
    shop.name_focused = false;
    shop.price = HabitRewardPriceClamp(reward.price);
    shop.price_focused = false;
    shop.icon = HabitRewardIconClamp(reward.icon);
    shop.icon_open = false;
    PriceText();
}
export function PriceText(): void {
    shop.price_text = Number(s64(shop.price));
    shop.price_cursor = s32(shop.price_text.count);
    shop.price_anchor = shop.price_cursor;
}
export function BorrowText(): void {
    shop.borrow_text = Number(s64(shop.borrow_limit));
    shop.borrow_cursor = s32(shop.borrow_text.count);
    shop.borrow_anchor = shop.borrow_cursor;
}
export function Editing(): boolean {
    return shop.editing.count > 0n;
}
export function TypedName(): string {
    let value: string = shop.name;
    let start: s64 = 0n;
    let end: s64 = value.count;
    while (start < end && (nativeAt(value, start) === u8(32n) || nativeAt(value, start) === u8(9n))) {
        start += 1n;
    }
    while (end > start && (nativeAt(value, end - 1n) === u8(32n) || nativeAt(value, end - 1n) === u8(9n))) {
        end -= 1n;
    }
    return nativeSlice(value, start, end);
}
export function FormSubmit(): void {
    let name: string = TypedName();
    if (name.count === 0n) {
        return;
    }
    if (!ViewData.SaveHabitReward({ id: shop.editing, name: name, price: shop.price, icon: shop.icon, statistics: { purchase_count: 0n, spent_coins: 0n, week_count: 0n, month_count: 0n, last_date: 0n } })) {
        return;
    }
    FormReset();
}
export function DailyCardHeight(): s32 {
    return Scale(SHOP_DAILY_CLAIM_HEIGHT);
}
export function BorrowRowHeight(): s32 {
    return Scale(SHOP_FIELD_HEIGHT) + Scale(20n);
}
export function ActivityAmount(line_input: NativeInput<HabitsShopActivity>): string {
    let line = nativeInit<HabitsShopActivity>(line_input);
    let amount: string = Coins(line.halves < 0n ? -line.halves : line.halves);
    let signed: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(signed), line.halves < 0n ? "-" : "+");
    Append(nativeRef(signed), amount);
    return BuilderFinish(signed);
}
export function ActivityStacked(line_input: NativeInput<HabitsShopActivity>, width: s32): boolean {
    let line = nativeInit<HabitsShopActivity>(line_input);
    let amount_w: s32 = CoinAmountWidth(ActivityAmount(line), shop.font);
    let day_w: s32 = Width(line.day, shop.small_font) + Scale(12n);
    return width - Scale(32n) - amount_w - day_w - Scale(12n) < Scale(100n);
}
export function ActivityRowHeight(line_input: NativeInput<HabitsShopActivity>, width: s32): s32 {
    let line = nativeInit<HabitsShopActivity>(line_input);
    if (!ActivityStacked(line, width)) {
        return Scale(SHOP_ACTIVITY_ROW);
    }
    let name_w: s32 = width - Scale(44n) - CoinAmountWidth(ActivityAmount(line), shop.font);
    if (name_w < 1n) {
        name_w = 1n;
    }
    let height: s32 = ParagraphHeight(line.name, name_w, shop.font);
    if (height < Scale(24n)) {
        height = Scale(24n);
    }
    return height + Scale(32n);
}
export function SectionTitleHeight(title: string, width: s32): s32 {
    return ParagraphHeight(title, width, shop.font + Scale(2n));
}
export function RewardBuyWidth(): s32 {
    let width: s32 = Width(Locale("shop_buy_button"), shop.font) + Scale(36n);
    return width < Scale(84n) ? Scale(84n) : width;
}
export function RewardStacked(reward_input: NativeInput<HabitsShopReward>, width: s32): boolean {
    let reward = nativeInit<HabitsShopReward>(reward_input);
    let price_w: s32 = CoinAmountWidth(Number(s64(reward.price)), shop.font);
    return width - Scale(94n) - price_w - RewardBuyWidth() < Scale(100n);
}
export function RewardMainHeight(reward_input: NativeInput<HabitsShopReward>, width: s32): s32 {
    let reward = nativeInit<HabitsShopReward>(reward_input);
    if (!RewardStacked(reward, width)) {
        return Scale(SHOP_ROW_HEIGHT);
    }
    let name_h: s32 = ParagraphHeight(reward.name, width - Scale(70n), shop.font);
    if (name_h < Scale(26n)) {
        name_h = Scale(26n);
    }
    return name_h + Scale(SHOP_CARD_PADDING) * 2n + Scale(48n);
}
export function IconColumns(width: s32): s32 {
    let columns: s32 = width / Scale(SHOP_ICON_STEP_X);
    if (columns < 1n) {
        columns = 1n;
    }
    return columns;
}
export function IconGridHeight(width: s32): s32 {
    let columns: s32 = IconColumns(width);
    let rows: s32 = (REWARD_ICON_COUNT + columns - 1n) / columns;
    return rows * Scale(SHOP_ICON_STEP_Y);
}
export function ActionLabel(): string {
    return Locale(Editing() ? "save_button" : "shop_add_button");
}
export function ActionWidth(label: string): s32 {
    let width: s32 = Width(label, shop.font) + Scale(40n);
    if (width < Scale(96n)) {
        width = Scale(96n);
    }
    return width;
}
export function FormWraps(width: s32): boolean {
    let inner_w: s32 = width - Scale(SHOP_FORM_PADDING) * 2n;
    let label_w: s32 = Width(Locale("shop_price_label"), shop.font) + Scale(10n);
    let controls: s32 = label_w + Scale(44n) + Scale(76n) + Scale(44n) + Scale(22n) + Scale(16n);
    return controls + ActionWidth(ActionLabel()) > inner_w;
}
export function FormHeight(width: s32): s32 {
    let pad: s32 = Scale(SHOP_FORM_PADDING);
    let height: s32 = pad + Scale(30n) + Scale(SHOP_FIELD_HEIGHT) + Scale(10n) + Scale(SHOP_FIELD_HEIGHT) + pad;
    if (shop.icon_open) {
        height += IconGridHeight(width - pad * 2n) + Scale(10n);
    }
    if (FormWraps(width)) {
        height += Scale(10n) + Scale(SHOP_FIELD_HEIGHT);
    }
    if (Editing()) {
        height += Scale(10n) + Scale(42n);
    }
    return height;
}
export function ActivityHeaderHeight(width: s32): s32 {
    let height: s32 = SectionTitleHeight(Locale("profile_progress_title"), width - Scale(52n));
    return height > Scale(44n) ? height : Scale(44n);
}
export function CurrentShop(): NativeRef<HabitsShopFrame> {
    return nativeRef(shop);
}
export function SetShop(value_input: NativeInput<HabitsShopFrame>): void {
    let value = nativeInit<HabitsShopFrame>(value_input);
    shop = value;
}
export function SurfaceStyle(): Surface {
    return { session: shop.session, scale: shop.scale, font: shop.font, small_font: shop.small_font, muted_class: shop.muted_class, fill: shop.card_fill, border: shop.card_border, coin: CoinColor(), radius: shop.card_radius, padding: Scale(SHOP_CARD_PADDING), modal_active: shop.modal_active, empty_width_fits: false };
}
export function Clipboard(result_input: NativeInput<TextField.Result>): void {
    let result = nativeInit<TextField.Result>(result_input);
    if (result.clipboard_write) {
        shop.clipboard_write = true;
        shop.clipboard_text = result.clipboard_text;
    }
}
export function Locale(key: string): string {
    return ViewData.Locale(key);
}
