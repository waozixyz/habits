import { nativeZero } from "ziran:contracts";
import * as ViewData from "frames";
import * as TextField from "kryon/text_field";
import { Bounds, Replaced } from "surface";
import * as Dropdown from "kryon/dropdown";
import * as Text from "kryon/text";
import { Session } from "kryon/session";
import { Vec } from "std/vec";
import { ScalePixels } from "kryon/DPI";
import { TextAlign } from "kryon/text_align";
import { TextWidth, TextHeight } from "kryon/text_measure";
import { SemanticKind } from "kryon/Semantic";
import { HabitsDayFrame, HabitsEntryFrame } from "habits_ui_types";
import { HABITS_DAY_SCREEN_NONE, HABITS_DAY_SCREEN_SAVE_ROUND, HABITS_ENTRY_NONE } from "habits_types";
import { Append } from "std/format";

export const DAY_ENTRY_BUTTON = 44n;
export const DAY_CARD_RADIUS = 12n;
export const DAY_CARD_PADDING = 16n;
export const DAY_ANSWER_ROW_HEIGHT = 84n;
export const DAY_ANSWER_INPUT_Y = 30n;
export const DAY_ROUND_DIGITS = 3n;
export const DAY_ROUND_MAX = 32n;
export let day: HabitsDayFrame = nativeZero<HabitsDayFrame>();
export let entry: HabitsEntryFrame = nativeZero<HabitsEntryFrame>();
export let look_session: Session = { slot: 0n, epoch: 0n };
export let look_scale: float32 = 0.0;
export let look_font: s32 = 0n;
export let look_small_font: s32 = 0n;
export let look_muted: s32 = 0n;
export function Scale(pixels: s32): s32 {
    return ScalePixels(pixels, look_scale);
}
export function Width(text: string, font: s32): s32 {
    return TextWidth(look_session, { key: 0n, bounds: { x: 0.0, y: 0.0, width: 0.0, height: 0.0 }, text: text, size: font, fallback_font: 0n, style_kind: 0n, id: 0n, semantic_kind: SemanticKind.SemanticNone, heading_level: 0n, class_name: 0n, wrap: Text.Wrap.TextWrapAuto, align: TextAlign.TextAlignStart, vertical_align: TextAlign.TextAlignStart, disabled: false, selectable: false, strikethrough: false, strong: nativeZero<NativeSlice<Text.Range>>(), typing: false, typed: 0n, links: nativeZero<NativeSlice<Text.Range>>(), typeface: "", line_gap: 0n, rotation: 0.0, origin: { x: 0.0, y: 0.0 } });
}
export function ParagraphHeight(text: string, width: s32, font: s32): s32 {
    return TextHeight(look_session, { key: 0n, bounds: Bounds(0n, 0n, width, 0n), text: text, size: font, fallback_font: 0n, style_kind: 0n, id: 0n, semantic_kind: SemanticKind.SemanticNone, heading_level: 0n, class_name: 0n, wrap: Text.Wrap.TextWrapAuto, align: TextAlign.TextAlignStart, vertical_align: TextAlign.TextAlignStart, disabled: false, selectable: false, strikethrough: false, strong: nativeZero<NativeSlice<Text.Range>>(), typing: false, typed: 0n, links: nativeZero<NativeSlice<Text.Range>>(), typeface: "", line_gap: 0n, rotation: 0.0, origin: { x: 0.0, y: 0.0 } });
}
export function Filled(template: string, value: s32): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    let used: boolean = false;
    let at: s64 = 0n;
    while (at < template.count) {
        if (!used && at + 1n < template.count && nativeAt(template, at) === u8(37n) && nativeAt(template, at + 1n) === u8(100n)) {
            Append(nativeRef(out), s64(value));
            used = true;
            at += 2n;
        } else {
            Append(nativeRef(out), nativeSlice(template, at, at + 1n));
            at += 1n;
        }
    }
    return BuilderFinish(out);
}
export function TitleFont(title: string, max_width: s32): s32 {
    let large: s32 = Scale(Text.Text24);
    if (max_width <= 0n || Width(title, large) <= max_width) {
        return large;
    }
    let medium: s32 = Scale(Text.Text16);
    if (Width(title, medium) <= max_width) {
        return medium;
    }
    return Scale(Text.Text14);
}
export function DayAsk(action: s32, index: s32, round: s32): void {
    if (day.action !== HABITS_DAY_SCREEN_NONE) {
        return;
    }
    day.action = action;
    day.action_index = index;
    day.action_round = round;
}
export function CancelRound(): void {
    day.editing = false;
    day.edit_session = -1n;
    day.edit_round = -1n;
    day.edit_text = "";
    day.edit_cursor = 0n;
}
export function InsertDigit(digit: string): void {
    if ((digit.count !== 1n || nativeAt(digit, 0n) < u8(48n)) || nativeAt(digit, 0n) > u8(57n)) {
        return;
    }
    let length: s32 = s32(day.edit_text.count);
    let cursor: s32 = day.edit_cursor;
    if (cursor < 0n) {
        cursor = 0n;
    }
    if (cursor > length) {
        cursor = length;
    }
    if (length < DAY_ROUND_DIGITS) {
        day.edit_text = Replaced(day.edit_text, cursor, cursor, digit, DAY_ROUND_DIGITS);
        day.edit_cursor = cursor + 1n;
    } else if (cursor < length) {
        day.edit_text = Replaced(day.edit_text, cursor, cursor + 1n, digit, DAY_ROUND_DIGITS);
        day.edit_cursor = cursor + 1n;
    }
}
export function DeleteBeforeCursor(): void {
    let cursor: s32 = day.edit_cursor;
    if (cursor > s32(day.edit_text.count)) {
        cursor = s32(day.edit_text.count);
    }
    if (cursor <= 0n) {
        return;
    }
    day.edit_text = Replaced(day.edit_text, cursor - 1n, cursor, "", DAY_ROUND_DIGITS);
    day.edit_cursor = cursor - 1n;
}
export function SaveRound(): void {
    DayAsk(HABITS_DAY_SCREEN_SAVE_ROUND, day.edit_session, day.edit_round);
}
export function RoundKeys(): void {
    let input: TextField.Input = day.input;
    if (input.escape) {
        CancelRound();
        return;
    }
    let length: s32 = s32(day.edit_text.count);
    if (day.edit_cursor > length) {
        day.edit_cursor = length;
    }
    if (day.edit_cursor < 0n) {
        day.edit_cursor = 0n;
    }
    if (input.left && day.edit_cursor > 0n) {
        day.edit_cursor -= 1n;
    }
    if (input.right && day.edit_cursor < length) {
        day.edit_cursor += 1n;
    }
    if (input.home) {
        day.edit_cursor = 0n;
    }
    if (input.end) {
        day.edit_cursor = length;
    }
    if (input.backspace) {
        DeleteBeforeCursor();
    }
    if (input.paste && input.paste_text.count > 0n && input.paste_text.count <= DAY_ROUND_DIGITS) {
        let digits: boolean = true;
        for (let at: s64 = s64(0n); at < input.paste_text.count; at += 1n) {
            if (nativeAt(input.paste_text, at) < u8(48n) || nativeAt(input.paste_text, at) > u8(57n)) {
                digits = false;
            }
        }
        if (digits) {
            day.edit_text = input.paste_text;
            day.edit_cursor = s32(input.paste_text.count);
        }
    }
    for (let at: s64 = s64(0n); at < input.text.count; at += 1n) {
        InsertDigit(nativeSlice(input.text, at, at + 1n));
    }
    if (input.commit) {
        SaveRound();
    }
}
export function KeyboardHeight(): s32 {
    if (!day.editing || !day.keyboard) {
        return 0n;
    }
    return Scale(10n) * 2n + Scale(54n) + Scale(48n) * 4n + Scale(6n) * 4n + Scale(44n);
}
export function EntryAsk(action: s32): void {
    if (entry.action === HABITS_ENTRY_NONE) {
        entry.action = action;
    }
}
export function DateText(value: s32): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    let year: s32 = value / 10000n;
    let month: s32 = value / 100n % 100n;
    let date: s32 = value % 100n;
    Append(nativeRef(out), s64(year));
    Append(nativeRef(out), "-");
    if (month < 10n) {
        Append(nativeRef(out), "0");
    }
    Append(nativeRef(out), s64(month));
    Append(nativeRef(out), "-");
    if (date < 10n) {
        Append(nativeRef(out), "0");
    }
    Append(nativeRef(out), s64(date));
    return BuilderFinish(out);
}
export function AnswersHeight(): s32 {
    let rows: s32 = entry.answer_count;
    if (entry.span) {
        rows += 2n;
    }
    if (entry.start_answer >= 0n) {
        rows -= 1n;
    }
    if (entry.end_answer >= 0n) {
        rows -= 1n;
    }
    return rows * Scale(DAY_ANSWER_ROW_HEIGHT);
}
export function AnswerAreaHeight(other: s32): s32 {
    let room: s32 = entry.view_height - Scale(32n) - Scale(74n) - other;
    let height: s32 = AnswersHeight();
    if (height > room) {
        height = room;
    }
    if (height < Scale(DAY_ANSWER_ROW_HEIGHT)) {
        height = Scale(DAY_ANSWER_ROW_HEIGHT);
    }
    return height;
}
export function NewOptions(): NativeArray<Dropdown.Option, 1n> {
    let result: NativeArray<Dropdown.Option, 1n> = nativeZero<NativeArray<Dropdown.Option, 1n>>();
    return result;
}
export function CurrentDay(): NativeRef<HabitsDayFrame> {
    return nativeRef(day);
}
export function SetDay(value_input: NativeInput<HabitsDayFrame>): void {
    let value = nativeInit<HabitsDayFrame>(value_input);
    day = value;
}
export function CurrentEntry(): NativeRef<HabitsEntryFrame> {
    return nativeRef(entry);
}
export function SetEntry(value_input: NativeInput<HabitsEntryFrame>): void {
    let value = nativeInit<HabitsEntryFrame>(value_input);
    entry = value;
}
export function CurrentSession(): Session {
    return look_session;
}
export function SetSession(value_input: NativeInput<Session>): void {
    let value = nativeInit<Session>(value_input);
    look_session = value;
}
export function SetLook(scale: float32, font: s32, small_font: s32, muted: s32): void {
    look_scale = scale;
    look_font = font;
    look_small_font = small_font;
    look_muted = muted;
}
export function EntryClipboard(result_input: NativeInput<TextField.Result>): void {
    let result = nativeInit<TextField.Result>(result_input);
    if (result.clipboard_write) {
        entry.clipboard_write = true;
        entry.clipboard_text = result.clipboard_text;
    }
}
export function Locale(key: string): string {
    return ViewData.Locale(key);
}
