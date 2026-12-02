import { nativeZero } from "ziran:contracts";
import * as ViewData from "frames";
import { Surface } from "surface";
import * as Press from "kryon/press";
import * as Text from "kryon/text";
import * as OwnedText from "std/vec";
import { Vector2, Rectangle } from "kryon/geometry";
import { Vec } from "std/vec";
import { ScalePixels } from "kryon/DPI";
import { Color } from "kryon/drawing_props";
import { DaysFromCivil } from "std/date_parse";
import { TextAlign } from "kryon/text_align";
import { TextWidth } from "kryon/text_measure";
import { ButtonState } from "kryon/control_props";
import { PointerFrame } from "kryon/input_protocol";
import { HabitsListFrame, HabitsListRow, HabitsListDay } from "habits_ui_types";
import { HABITS_LIST_NONE } from "habits_types";
import { HABIT_MAX } from "habit_model_types";
import { HabitDayIndexAgo } from "habit_date";
import { HabitsCoinColor } from "coin_color";
import { Append } from "std/format";
import { SemanticKind } from "kryon/Semantic";

export const LIST_TABLE_HEADER_HEIGHT = 40n;
export const LIST_ROW_HEIGHT = 60n;
export const LIST_ROW_ICON_SIZE = 34n;
export const LIST_ROW_SMALL_ICON_SIZE = 28n;
export const LIST_ICON_COLUMN_WIDTH = 36n;
export const LIST_NAME_PREFERRED_WIDTH = 150n;
export const LIST_NAME_MIN_WIDTH = 72n;
export const LIST_NAME_MAXIMUM_WIDTH = 320n;
export const LIST_NAME_RESIZE_HANDLE_WIDTH = 24n;
export const LIST_DAY_MIN_WIDTH = 30n;
export const LIST_DAY_MAX_WIDTH = 72n;
export const LIST_DEACTIVATED_ROW_HEIGHT = 52n;
export const LIST_INACTIVE_HEADER_HEIGHT = 52n;
export const LIST_DEACTIVATED_HINT_HEIGHT = 40n;
export const LIST_DRAG_EDGE_MARGIN = 48n;
export const LIST_DRAG_EDGE_WAIT_SECONDS = 0.15;
export const LIST_DRAG_EDGE_SPEED = 700n;
export const LIST_CARD_HOLD_SECONDS = 0.6;
export const LIST_DETAIL_ACTION_SIZE = 52n;
export const LIST_DETAIL_PADDING = 12n;
export const LIST_DETAIL_TITLE_HEIGHT = 24n;
export const LIST_DETAIL_TITLE_GAP = 8n;
export const LIST_CARD_RADIUS = 12n;
export const LIST_CARD_PADDING = 16n;
export const LIST_FIGURE_CARD_HEIGHT = 74n;
export const LIST_FACE_KEYS = 9000000n;
export const LIST_BACK_SHAPE = "S1.8rr:M15 5L8 12L15 19";
export const LIST_RESIZE_SHAPE = "S2rr:M9 7L5 12L9 17M15 7L19 12L15 17";
export const LIST_HALF_DOT_SHAPE = "F:M12 1C5.93 1 1 5.93 1 12C1 18.07 5.93 23 12 23Z";
export const LIST_CHECK_SHAPE = "S2.16rr:M7.44 12.24L10.8 15.6L17.04 8.64";
export interface HabitsRowText extends NativeZeroInitialized {
    name: OwnedText.Text;
    description: OwnedText.Text;
}
export let list: HabitsListFrame = nativeZero<HabitsListFrame>();
export let rows: NativeArray<HabitsListRow, 32n> = nativeZero<NativeArray<HabitsListRow, 32n>>();
export let row_text: NativeArray<HabitsRowText, 32n> = nativeZero<NativeArray<HabitsRowText, 32n>>();
export let row_count: s32 = 0n;
export let today_days: NativeArray<HabitsListDay, 32n> = nativeZero<NativeArray<HabitsListDay, 32n>>();
export let pointer: PointerFrame = { x: 0.0, y: 0.0, down: false, pressed: false, released: false };
export function Scale(pixels: s32): s32 {
    return ScalePixels(pixels, list.scale);
}
export function Width(text: string, font: s32): s32 {
    return TextWidth(list.session, { key: 0n, bounds: { x: 0.0, y: 0.0, width: 0.0, height: 0.0 }, text: text, size: font, fallback_font: 0n, style_kind: 0n, id: 0n, semantic_kind: SemanticKind.SemanticNone, heading_level: 0n, class_name: 0n, wrap: Text.Wrap.TextWrapAuto, align: TextAlign.TextAlignStart, vertical_align: TextAlign.TextAlignStart, disabled: false, selectable: false, strikethrough: false, strong: nativeZero<NativeSlice<Text.Range>>(), typing: false, typed: 0n, links: nativeZero<NativeSlice<Text.Range>>(), typeface: "", line_gap: 0n, rotation: 0.0, origin: { x: 0.0, y: 0.0 } });
}
export function Filled(template: string, first: s32, second: s32): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    let values: NativeArray<s32, 2n> = [first, second];
    let used: s32 = 0n;
    let at: s64 = 0n;
    while (at < template.count) {
        if (at + 1n < template.count && nativeAt(template, at) === u8(37n) && nativeAt(template, at + 1n) === u8(100n) && used < 2n) {
            Append(nativeRef(out), s64(nativeAt(values, used)));
            used += 1n;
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
export function FitFont(text: string, max_width: s32, preferred: s32, minimum: s32): s32 {
    let font: s32 = preferred;
    if (max_width <= 0n) {
        return font;
    }
    while (font > minimum && Width(text, font) > max_width) {
        font -= 1n;
    }
    return font;
}
export function TextOn(background_input: NativeInput<Color>): Color {
    let background = nativeInit<Color>(background_input);
    if (Light(background)) {
        return { r: 0n, g: 0n, b: 0n, a: 255n };
    }
    return { r: 255n, g: 255n, b: 255n, a: 255n };
}
export function Light(background_input: NativeInput<Color>): boolean {
    let background = nativeInit<Color>(background_input);
    let luma: s32 = s32(background.r) * 299n + s32(background.g) * 587n + s32(background.b) * 114n;
    return luma >= 128000n;
}
export function InkClass(background_input: NativeInput<Color>): s32 {
    let background = nativeInit<Color>(background_input);
    return Light(background) ? list.ink_dark_class : list.ink_light_class;
}
export function OffDay(accent_input: NativeInput<Color>): Color {
    let accent = nativeInit<Color>(accent_input);
    let surface: Color = list.surface_color;
    return { r: u8((s32(accent.r) * 45n + s32(surface.r) * 55n) / 100n), g: u8((s32(accent.g) * 45n + s32(surface.g) * 55n) / 100n), b: u8((s32(accent.b) * 45n + s32(surface.b) * 55n) / 100n), a: 255n };
}
export function Hairline(): s32 {
    let height: s32 = Scale(1n);
    if (height < 1n) {
        height = 1n;
    }
    return height;
}
export function PointIn(point_input: NativeInput<Vector2>, bounds_input: NativeInput<Rectangle>): boolean {
    let point = nativeInit<Vector2>(point_input);
    let bounds = nativeInit<Rectangle>(bounds_input);
    return point.x >= bounds.x && point.y >= bounds.y && point.x < bounds.x + bounds.width && point.y < bounds.y + bounds.height;
}
export function Intersection(first_input: NativeInput<Rectangle>, second_input: NativeInput<Rectangle>): Rectangle {
    let first = nativeInit<Rectangle>(first_input);
    let second = nativeInit<Rectangle>(second_input);
    let left: float32 = first.x > second.x ? first.x : second.x;
    let top: float32 = first.y > second.y ? first.y : second.y;
    let right: float32 = first.x + first.width;
    if (second.x + second.width < right) {
        right = second.x + second.width;
    }
    let bottom: float32 = first.y + first.height;
    if (second.y + second.height < bottom) {
        bottom = second.y + second.height;
    }
    if (right < left) {
        right = left;
    }
    if (bottom < top) {
        bottom = top;
    }
    return { x: left, y: top, width: right - left, height: bottom - top };
}
export function DayAgo(days_ago: s32): s32 {
    let day: s32 = HabitDayIndexAgo(list.today / 10000n, list.today / 100n % 100n, list.today % 100n, days_ago);
    return day > 0n ? day : list.today;
}
export function Weekday(day: s32): s32 {
    let days: s64 = DaysFromCivil(day / 10000n, day / 100n % 100n, day % 100n);
    let weekday: s32 = s32((days + s64(3n)) % s64(7n));
    if (weekday < 0n) {
        weekday += 7n;
    }
    return weekday;
}
export function WeekdayLabel(day: s32, column: s32): string {
    if (column === 0n) {
        return Locale("today");
    }
    let keys: NativeArray<string, 7n> = ["day_mon", "day_tue", "day_wed", "day_thu", "day_fri", "day_sat", "day_sun"];
    return Locale(nativeAt(keys, Weekday(day)));
}
export function DateText(day: s32): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    let year: s32 = day / 10000n;
    let month: s32 = day / 100n % 100n;
    let date: s32 = day % 100n;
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
export function Pointer(): Vector2 {
    return { x: pointer.x, y: pointer.y };
}
export function FaceState(bounds_input: NativeInput<Rectangle>, selected: boolean): ButtonState {
    let bounds = nativeInit<Rectangle>(bounds_input);
    let over: boolean = PointIn(Pointer(), bounds) && !list.modal_active;
    if (over && pointer.down && !list.drag_moving) {
        return ButtonState.ButtonStatePressed;
    }
    if (over && !list.touch && !pointer.down) {
        return ButtonState.ButtonStateHover;
    }
    if (selected) {
        return ButtonState.ButtonStateSelected;
    }
    return ButtonState.ButtonStateNormal;
}
export function StoreRowText(destination: NativeRef<OwnedText.Text>, value: string): void {
    if (value !== TextView(nativeDeref(destination))) {
        let fresh: OwnedText.Text = OwnedText.TextCopy(value);
        VecFree(destination.bytes);
        destination.bytes = fresh.bytes;
    }
}
export function ReadListRow(index: s32): void {
    {
        let row: HabitsListRow = ViewData.ReadListRow(index);
        StoreRowText(nativeRef(nativeAt(row_text, index).name), row.name);
        StoreRowText(nativeRef(nativeAt(row_text, index).description), row.description);
        nativeAt(rows, index).color = row.color;
        nativeAt(rows, index).icon = row.icon;
        nativeAt(rows, index).deactivated = row.deactivated;
        nativeAt(rows, index).counting = row.counting;
        nativeAt(rows, index).target = row.target;
        nativeAt(rows, index).streak = row.streak;
        nativeAt(rows, index).week_done = row.week_done;
        nativeAt(rows, index).week_planned = row.week_planned;
    }
    nativeSet(today_days, index, ViewData.ReadListDay(index, list.today));
}
export function ReadRows(): void {
    row_count = list.habit_count;
    if (row_count > HABIT_MAX) {
        row_count = HABIT_MAX;
    }
    if (row_count < 0n) {
        row_count = 0n;
    }
    for (let index: s32 = s32(0n); index < HABIT_MAX; index += 1n) {
        if (index >= row_count) {
            VecFree(nativeAt(row_text, index).name.bytes);
            VecFree(nativeAt(row_text, index).description.bytes);
        }
    }
    let index_last: s32 = row_count - 1n;
    for (let index: s32 = s32(0n); index <= index_last; index += 1n) {
        ReadListRow(index);
    }
}
export function Day(index: s32, day: s32): HabitsListDay {
    if (day === list.today) {
        return nativeAt(today_days, index);
    }
    return ViewData.ReadListDay(index, day);
}
export function ActiveIndices(out: NativeSlice<s32>): s32 {
    let count: s32 = 0n;
    let index_last: s32 = row_count - 1n;
    for (let index: s32 = s32(0n); index <= index_last; index += 1n) {
        if (!nativeAt(rows, index).deactivated && count < s32(out.count)) {
            nativeSet(out, count, index);
            count += 1n;
        }
    }
    return count;
}
export function Ask(action: s32, habit: s32, day: s32): void {
    if (list.action !== HABITS_LIST_NONE) {
        return;
    }
    list.action = action;
    list.action_habit = habit;
    list.action_day = day;
}
export function FirstLetter(name: string): string {
    if (name.count === 0n) {
        return "";
    }
    let end: s64 = 1n;
    while (end < name.count && (nativeAt(name, end) & u8(192n)) === u8(128n)) {
        end += 1n;
    }
    return nativeSlice(name, 0n, end);
}
export function RowTouch(bounds_input: NativeInput<Rectangle>): Rectangle {
    let bounds = nativeInit<Rectangle>(bounds_input);
    let x: float32 = float32(Scale(4n));
    let y: float32 = float32(Scale(2n));
    return { x: bounds.x + x, y: bounds.y + y, width: bounds.width - x * 2.0, height: bounds.height - y * 2.0 };
}
export function BeginDrag(index: s32, bounds_input: NativeInput<Rectangle>, press_input: NativeInput<Press.PressResult>): void {
    let bounds = nativeInit<Rectangle>(bounds_input);
    let press = nativeInit<Press.PressResult>(press_input);
    list.dragging = true;
    list.drag_habit = index;
    list.drag_lifted = !list.touch;
    list.drag_moving = false;
    list.drag_at_edge = false;
    list.drag_scroll_carry = 0.0;
    list.drag_bounds = bounds;
    list.drag_origin = { x: press.x, y: press.y };
    list.drag_pointer = list.drag_origin;
    list.drag_grab = { x: press.x - bounds.x, y: press.y - bounds.y };
}
export function EndDrag(): void {
    list.dragging = false;
    list.drag_habit = -1n;
    list.drag_lifted = false;
    list.drag_moving = false;
    list.drag_at_edge = false;
    list.drag_scroll_carry = 0.0;
}
export function Moved(point_input: NativeInput<Vector2>): boolean {
    let point = nativeInit<Vector2>(point_input);
    let dx: float32 = point.x - list.drag_origin.x;
    let dy: float32 = point.y - list.drag_origin.y;
    let threshold: float32 = float32(Scale(6n));
    return dx * dx + dy * dy >= threshold * threshold;
}
export function RowDrag(index: s32, bounds_input: NativeInput<Rectangle>, press_input: NativeInput<Press.PressResult>): boolean {
    let bounds = nativeInit<Rectangle>(bounds_input);
    let press = nativeInit<Press.PressResult>(press_input);
    if (press.down && !list.dragging && !list.modal_active && !list.name_resizing) {
        BeginDrag(index, bounds, press);
    }
    if (!list.dragging || list.drag_habit !== index) {
        return press.clicked;
    }
    if (press.down && !list.drag_lifted) {
        if (Moved({ x: press.x, y: press.y })) {
            EndDrag();
            return false;
        }
        if (press.held) {
            list.drag_lifted = true;
            list.drag_moving = true;
        }
        return false;
    }
    if (press.released && !list.drag_lifted) {
        EndDrag();
        return press.clicked;
    }
    if (press.released && !list.drag_moving) {
        EndDrag();
        return press.clicked;
    }
    return false;
}
export function RowDetailHeight(index: s32): s32 {
    let height: s32 = Scale(4n) + Scale(LIST_DETAIL_PADDING) * 2n + Scale(LIST_DETAIL_ACTION_SIZE) + Scale(12n) + Scale(LIST_FIGURE_CARD_HEIGHT) + Scale(12n);
    height += Scale(LIST_DETAIL_TITLE_HEIGHT + LIST_DETAIL_TITLE_GAP);
    if (nativeAt(row_text, index).description.bytes.count > 0n) {
        height += Scale(30n);
    }
    return height;
}
export function DayCountText(count: s32): string {
    let key: string = count === 1n ? "stats_day_singular" : "stats_day_plural";
    return Filled(Locale(key), count, 0n);
}
export function OpenHeight(active: NativeSlice<s32>, active_count: s32, deactivated_count: s32): s32 {
    let height: s32 = Scale(80n);
    if (active_count > 0n) {
        let tallest: s32 = 0n;
        for (let position: s32 = s32(0n); position < active_count; position += 1n) {
            let detail: s32 = RowDetailHeight(nativeAt(active, position));
            if (detail > tallest) {
                tallest = detail;
            }
        }
        height = active_count * Scale(LIST_ROW_HEIGHT) + tallest;
    }
    if (row_count > 0n) {
        height += Scale(LIST_INACTIVE_HEADER_HEIGHT) + Scale(LIST_DEACTIVATED_HINT_HEIGHT) + deactivated_count * Scale(LIST_DEACTIVATED_ROW_HEIGHT);
    }
    return height;
}
export function EdgeScroll(viewport_input: NativeInput<Rectangle>, max_scroll: s32, point_input: NativeInput<Vector2>): void {
    let viewport = nativeInit<Rectangle>(viewport_input);
    let point = nativeInit<Vector2>(point_input);
    let elapsed: float32 = float32(list.now - list.drag_scroll_at);
    list.drag_scroll_at = list.now;
    if (elapsed > 0.1) {
        elapsed = 0.1;
    }
    if (elapsed < 0.0) {
        elapsed = 0.0;
    }
    let margin: float32 = float32(Scale(LIST_DRAG_EDGE_MARGIN));
    let top: float32 = viewport.y + margin;
    let bottom: float32 = viewport.y + viewport.height - margin;
    let depth: float32 = 0.0;
    if (point.y < top) {
        depth = (point.y - top) / margin;
    } else if (point.y > bottom) {
        depth = (point.y - bottom) / margin;
    }
    if (depth > 2.0) {
        depth = 2.0;
    }
    if (depth < -2.0) {
        depth = -2.0;
    }
    if (depth === 0.0) {
        list.drag_at_edge = false;
        list.drag_scroll_carry = 0.0;
        return;
    }
    if (!list.drag_at_edge) {
        list.drag_at_edge = true;
        list.drag_edge_since = list.now;
    }
    if (list.now - list.drag_edge_since < 0.15) {
        return;
    }
    let speed: float32 = float32(Scale(LIST_DRAG_EDGE_SPEED));
    list.drag_scroll_carry += speed * depth * elapsed;
    let step: s32 = s32(list.drag_scroll_carry);
    list.drag_scroll_carry -= float32(step);
    list.scroll += step;
    if (list.scroll > max_scroll) {
        list.scroll = max_scroll;
    }
    if (list.scroll < 0n) {
        list.scroll = 0n;
    }
}
export function FollowDrag(): boolean {
    if (!list.dragging) {
        return false;
    }
    if (!pointer.down && !pointer.released) {
        EndDrag();
        return false;
    }
    if (list.drag_lifted) {
        list.drag_pointer = { x: pointer.x, y: pointer.y };
        if (Moved(list.drag_pointer)) {
            list.drag_moving = true;
        }
    }
    return pointer.released && list.drag_lifted;
}
export function NewHeadingStrong(): NativeArray<Text.Range, 1n> {
    let result: NativeArray<Text.Range, 1n> = nativeZero<NativeArray<Text.Range, 1n>>();
    return result;
}
export function NewActive(): NativeArray<s32, 32n> {
    let result: NativeArray<s32, 32n> = nativeZero<NativeArray<s32, 32n>>();
    return result;
}
export function NewCards(): NativeArray<Rectangle, 32n> {
    let result: NativeArray<Rectangle, 32n> = nativeZero<NativeArray<Rectangle, 32n>>();
    return result;
}
export function WeeklyCountLabel(label: string, count: s32, target: s32): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), label);
    Append(nativeRef(out), "  ");
    Append(nativeRef(out), s64(count));
    Append(nativeRef(out), "/");
    Append(nativeRef(out), s64(target));
    return BuilderFinish(out);
}
export function CurrentList(): NativeRef<HabitsListFrame> {
    return nativeRef(list);
}
export function SetList(value_input: NativeInput<HabitsListFrame>): void {
    let value = nativeInit<HabitsListFrame>(value_input);
    list = value;
}
export function Row(index: s32): HabitsListRow {
    let row: HabitsListRow = nativeAt(rows, index);
    row.name = TextView(nativeAt(row_text, index).name);
    row.description = TextView(nativeAt(row_text, index).description);
    return row;
}
export function CurrentPointerFrame(): NativeRef<PointerFrame> {
    return nativeRef(pointer);
}
export function SetPointerFrame(value_input: NativeInput<PointerFrame>): void {
    let value = nativeInit<PointerFrame>(value_input);
    pointer = value;
}
export function TodayDays(): NativeSlice<HabitsListDay> {
    return nativeSlice(today_days);
}
export function SurfaceStyle(): Surface {
    return { session: list.session, scale: list.scale, font: list.font, small_font: list.small_font, muted_class: list.muted_class, fill: list.card_fill, border: list.card_border, coin: HabitsCoinColor(list.highlight_color, list.text_color), radius: Scale(LIST_CARD_RADIUS), padding: Scale(LIST_CARD_PADDING), modal_active: list.modal_active, empty_width_fits: true };
}
export function Locale(key: string): string {
    return ViewData.Locale(key);
}
