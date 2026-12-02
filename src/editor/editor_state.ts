import { nativeZero } from "ziran:contracts";
import * as ViewData from "frames";
import { Bounds, Number } from "surface";
import * as Dropdown from "kryon/dropdown";
import * as Text from "kryon/text";
import * as TextField from "kryon/text_field";
import { Rectangle } from "kryon/geometry";
import { Vec } from "std/vec";
import { ScalePixels } from "kryon/DPI";
import { Color } from "kryon/drawing_props";
import { SemanticKind } from "kryon/Semantic";
import { TextAlign } from "kryon/text_align";
import { TextWidth, TextHeight } from "kryon/text_measure";
import { HabitsEditFrame, HabitsEditQuestion } from "habits_ui_types";
import { HABITS_EDIT_NONE } from "habits_types";
import { HabitSchedule, HABIT_REPEAT_WEEKLY, HABIT_REPEAT_MONTHLY, HABIT_REPEAT_YEARLY, HABIT_REPEAT_FORMULA, HABIT_REPEAT_NONE, HABIT_REPEAT_DAILY, HABIT_DIFFICULTY_EASY, HABIT_DIFFICULTY_HARD, HABIT_DIFFICULTY_VERY_HARD, HABIT_ANSWER_NUMBER, HABIT_ANSWER_TEXT, HABIT_GOAL_NONE, HABIT_ANSWER_YES_NO, HABIT_GOAL_YES, HABIT_GOAL_NO, HABIT_ANSWER_TIME, HABIT_GOAL_ABOVE_AVERAGE, HABIT_GOAL_BELOW_AVERAGE, HABIT_GOAL_AT_LEAST, HABIT_GOAL_AT_MOST, HABIT_GOAL_BETWEEN, HABIT_QUESTION_MAX } from "habit_model_types";
import { HABIT_ICON_COUNT } from "habit_icons";
import { HabitDifficultyHalfCoins } from "habit_coins";
import { HabitScheduleSetFormula, HabitScheduleNormalize, HabitFormulaValid } from "habit_schedule";
import { Append } from "std/format";

export const EDIT_CONTENT_MAX_WIDTH = 440n;
export const EDIT_QUESTION_PADDING = 12n;
export const EDIT_QUESTION_GAP = 10n;
export const EDIT_GOAL_OPTIONS = 6n;
export const EDIT_ICON_BUTTON_BASE = 90000n;
export const EDIT_SPAN_FIELD_CODE = 16n;
export let edit: HabitsEditFrame = nativeZero<HabitsEditFrame>();
export let question_types: NativeArray<s32, 8n> = nativeZero<NativeArray<s32, 8n>>();
export let question_goals: NativeArray<s32, 8n> = nativeZero<NativeArray<s32, 8n>>();
export let question_roles: NativeArray<s32, 8n> = nativeZero<NativeArray<s32, 8n>>();
export let form_top: s32 = 0n;
export let form_height: s32 = 0n;
export let form_content: s32 = 0n;
export let practice_scroll: s32 = 0n;
export function EditColor(index: s32): Color {
    let colors: NativeArray<Color, 12n> = [{ r: 99n, g: 196n, b: 165n, a: 255n }, { r: 94n, g: 166n, b: 232n, a: 255n }, { r: 180n, g: 132n, b: 220n, a: 255n }, { r: 216n, g: 116n, b: 164n, a: 255n }, { r: 232n, g: 150n, b: 74n, a: 255n }, { r: 160n, g: 196n, b: 82n, a: 255n }, { r: 224n, g: 92n, b: 92n, a: 255n }, { r: 224n, g: 124n, b: 104n, a: 255n }, { r: 210n, g: 180n, b: 72n, a: 255n }, { r: 74n, g: 186n, b: 198n, a: 255n }, { r: 116n, g: 132n, b: 224n, a: 255n }, { r: 198n, g: 96n, b: 118n, a: 255n }];
    return nativeAt(colors, index);
}
export function Scale(pixels: s32): s32 {
    return ScalePixels(pixels, edit.scale);
}
export function Width(text: string, font: s32): s32 {
    return TextWidth(edit.session, { key: 0n, bounds: { x: 0.0, y: 0.0, width: 0.0, height: 0.0 }, text: text, size: font, fallback_font: 0n, style_kind: 0n, id: 0n, semantic_kind: SemanticKind.SemanticNone, heading_level: 0n, class_name: 0n, wrap: Text.Wrap.TextWrapAuto, align: TextAlign.TextAlignStart, vertical_align: TextAlign.TextAlignStart, disabled: false, selectable: false, strikethrough: false, strong: nativeZero<NativeSlice<Text.Range>>(), typing: false, typed: 0n, links: nativeZero<NativeSlice<Text.Range>>(), typeface: "", line_gap: 0n, rotation: 0.0, origin: { x: 0.0, y: 0.0 } });
}
export function Filled(template: string, value: s32, text: string): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    let number_used: boolean = false;
    let text_used: boolean = false;
    let at: s64 = 0n;
    while (at < template.count) {
        if (at + 1n < template.count && nativeAt(template, at) === u8(37n) && nativeAt(template, at + 1n) === u8(100n) && !number_used) {
            Append(nativeRef(out), s64(value));
            number_used = true;
            at += 2n;
        } else if (at + 1n < template.count && nativeAt(template, at) === u8(37n) && nativeAt(template, at + 1n) === u8(115n) && !text_used) {
            Append(nativeRef(out), text);
            text_used = true;
            at += 2n;
        } else {
            Append(nativeRef(out), nativeSlice(template, at, at + 1n));
            at += 1n;
        }
    }
    return BuilderFinish(out);
}
export function Copied(value: string): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), value);
    return BuilderFinish(out);
}
export function FitFont(text: string, max_width: s32, preferred: s32, minimum: s32): s32 {
    let font: s32 = preferred;
    while (font > minimum && Width(text, font) > max_width) {
        font -= 1n;
    }
    return font;
}
export function Ask(action: s32, index: s32): void {
    if (edit.action === HABITS_EDIT_NONE) {
        edit.action = action;
        edit.action_index = index;
    }
}
export function Clipboard(result_input: NativeInput<TextField.Result>): void {
    let result = nativeInit<TextField.Result>(result_input);
    if (result.clipboard_write) {
        edit.clipboard_write = true;
        edit.clipboard_text = result.clipboard_text;
    }
}
export function FocusOnly(field: s32): void {
    edit.name_focused = field === 1n;
    edit.description_focused = field === 2n;
    edit.counter_focused = field === 3n;
    edit.formula_focused = field === 4n;
    edit.coin_focused = field === 7n;
    if (field !== 5n) {
        edit.question_focused = 0n;
    }
    if (field !== 6n) {
        edit.goal_focused = 0n;
    }
}
export function EnsureVisible(rect_input: NativeInput<Rectangle>): void {
    let rect = nativeInit<Rectangle>(rect_input);
    let maximum: s32 = form_content - form_height;
    if (maximum < 0n) {
        maximum = 0n;
    }
    let margin: s32 = Scale(12n);
    let next: s32 = edit.scroll;
    if (s32(rect.y) + s32(rect.height) > form_top + form_height - margin) {
        next += s32(rect.y) + s32(rect.height) - (form_top + form_height - margin);
    }
    if (s32(rect.y) < form_top + margin) {
        next -= form_top + margin - s32(rect.y);
    }
    if (next < 0n) {
        next = 0n;
    }
    if (next > maximum) {
        next = maximum;
    }
    edit.scroll = next;
}
export function Schedule(): HabitSchedule {
    let rule: HabitSchedule = { from: 0n, repeat: edit.repeat, every: edit.every, start: edit.start, weekdays: edit.weekdays, month_days: edit.month_days, last_day: edit.last_day ? 1n : 0n, week_of_month: edit.week_of_month, formula: nativeZero<NativeArray<u8, 120n>>() };
    HabitScheduleSetFormula(nativeRef(rule), edit.formula);
    return rule;
}
export function KeepSchedule(rule: NativeRef<HabitSchedule>): void {
    edit.repeat = rule.repeat;
    edit.every = rule.every;
    edit.start = rule.start;
    edit.weekdays = rule.weekdays;
    edit.month_days = rule.month_days;
    edit.last_day = rule.last_day !== 0n;
    edit.week_of_month = rule.week_of_month;
}
export function Normalize(): void {
    let rule: HabitSchedule = Schedule();
    HabitScheduleNormalize(nativeRef(rule), edit.today);
    KeepSchedule(nativeRef(rule));
}
export function FormulaValid(): boolean {
    return HabitFormulaValid(edit.formula);
}
export function Columns(width: s32): s32 {
    let columns: s32 = width / Scale(48n);
    if (columns < 1n) {
        columns = 1n;
    }
    return columns;
}
export function GridHeight(count: s32, width: s32): s32 {
    let columns: s32 = Columns(width);
    return (count + columns - 1n) / columns * Scale(44n) + Scale(8n);
}
export function GridBounds(x: s32, y: s32, width: s32, index: s32): Rectangle {
    let columns: s32 = Columns(width);
    return Bounds(x + index % columns * Scale(48n) + Scale(4n), y + index / columns * Scale(44n) + Scale(4n), Scale(40n), Scale(40n));
}
export function SpreadBounds(x: s32, y: s32, width: s32, count: s32, index: s32): Rectangle {
    if (count < 2n || Columns(width) < count) {
        return GridBounds(x, y, width, index);
    }
    let step: s32 = (width - Scale(48n)) / (count - 1n);
    return Bounds(x + index * step + Scale(4n), y + Scale(4n), Scale(40n), Scale(40n));
}
export function HintHeight(width: s32): s32 {
    return TextHeight(edit.session, { key: 0n, bounds: Bounds(0n, 0n, width, 0n), text: Locale("formula_hint"), size: edit.small_font, fallback_font: 0n, style_kind: 0n, id: 0n, semantic_kind: SemanticKind.SemanticNone, heading_level: 0n, class_name: 0n, wrap: Text.Wrap.TextWrapAuto, align: TextAlign.TextAlignStart, vertical_align: TextAlign.TextAlignStart, disabled: false, selectable: false, strikethrough: false, strong: nativeZero<NativeSlice<Text.Range>>(), typing: false, typed: 0n, links: nativeZero<NativeSlice<Text.Range>>(), typeface: "", line_gap: 0n, rotation: 0.0, origin: { x: 0.0, y: 0.0 } });
}
export function ScheduleHeight(width: s32): s32 {
    let row: s32 = Scale(52n);
    let height: s32 = row;
    if (edit.repeat === HABIT_REPEAT_WEEKLY) {
        height += GridHeight(7n, width);
    } else if (edit.repeat === HABIT_REPEAT_MONTHLY) {
        height += row;
        if (edit.week_of_month !== 0n) {
            height += row + GridHeight(7n, width);
        } else {
            height += GridHeight(31n, width) + Scale(48n);
        }
    } else if (edit.repeat === HABIT_REPEAT_YEARLY) {
        height += row;
    } else if (edit.repeat === HABIT_REPEAT_FORMULA) {
        height += row + HintHeight(width) + Scale(8n);
        if (!FormulaValid()) {
            height += Scale(28n);
        }
    }
    if (edit.repeat !== HABIT_REPEAT_NONE) {
        height += row;
    }
    return height;
}
export function SetRepeat(repeat: s32): void {
    let rule: HabitSchedule = Schedule();
    if (repeat === HABIT_REPEAT_WEEKLY && rule.repeat !== HABIT_REPEAT_WEEKLY) {
        rule.weekdays = 127n;
    }
    if (repeat === HABIT_REPEAT_MONTHLY && rule.repeat !== HABIT_REPEAT_MONTHLY) {
        rule.week_of_month = 0n;
        rule.weekdays = 0n;
    }
    rule.repeat = repeat;
    if (repeat === HABIT_REPEAT_FORMULA && edit.formula.count === 0n) {
        edit.formula = "days % 2 = 0";
        HabitScheduleSetFormula(nativeRef(rule), edit.formula);
    }
    HabitScheduleNormalize(nativeRef(rule), edit.today);
    KeepSchedule(nativeRef(rule));
}
export function RepeatPhrase(repeat: s32, every: s32): string {
    if (repeat === HABIT_REPEAT_FORMULA) {
        return Locale("repeat_formula");
    }
    if (repeat === HABIT_REPEAT_NONE) {
        return Locale("repeat_none");
    }
    let one: NativeArray<string, 4n> = ["every_day", "every_week", "every_month", "every_year"];
    let other: NativeArray<string, 4n> = ["every_n_days", "every_n_weeks", "every_n_months", "every_n_years"];
    let index: s32 = repeat - HABIT_REPEAT_DAILY;
    if (every <= 1n) {
        return Locale(nativeAt(one, index));
    }
    return Filled(Locale(nativeAt(other, index)), every, "");
}
export function IconSlots(width: s32): s32 {
    if (edit.more_icons) {
        return HABIT_ICON_COUNT + 1n;
    }
    return Columns(width);
}
export function DifficultyHeight(): s32 {
    return 164n + (edit.custom_coins ? 52n : 0n);
}
export function DifficultyLabel(difficulty: s32): string {
    if (difficulty === HABIT_DIFFICULTY_EASY) {
        return Locale("difficulty_easy");
    }
    if (difficulty === HABIT_DIFFICULTY_HARD) {
        return Locale("difficulty_hard");
    }
    if (difficulty === HABIT_DIFFICULTY_VERY_HARD) {
        return Locale("difficulty_very_hard");
    }
    return Locale("difficulty_medium");
}
export function DifficultyEarns(difficulty: s32, counting: boolean): string {
    if (counting) {
        let out: Vec<u8> = nativeZero<Vec<u8>>();
        Append(nativeRef(out), Locale("coins_per_occurrence"));
        Append(nativeRef(out), ": ");
        Append(nativeRef(out), CoinText(HabitDifficultyHalfCoins(difficulty)));
        return BuilderFinish(out);
    }
    if (difficulty === HABIT_DIFFICULTY_EASY) {
        return Locale("difficulty_earns_easy");
    }
    if (difficulty === HABIT_DIFFICULTY_HARD) {
        return Locale("difficulty_earns_hard");
    }
    if (difficulty === HABIT_DIFFICULTY_VERY_HARD) {
        return Locale("difficulty_earns_very_hard");
    }
    return Locale("difficulty_earns_medium");
}
export function CoinText(halves: s32): string {
    let absolute: s32 = halves < 0n ? -halves : halves;
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    if (halves < 0n) {
        Append(nativeRef(out), "-");
    }
    Append(nativeRef(out), s64(absolute / 2n));
    if (absolute % 2n !== 0n) {
        Append(nativeRef(out), ".5");
    }
    return BuilderFinish(out);
}
export function CounterText(): void {
    edit.counter_text = Number(s64(edit.counter_target));
    edit.counter_cursor = s32(edit.counter_text.count);
    edit.counter_anchor = edit.counter_cursor;
}
export function GoalTexts(question: NativeRef<HabitsEditQuestion>): void {
    question.low_text = "";
    question.high_text = "";
    if (question.answer_type !== HABIT_ANSWER_NUMBER) {
        return;
    }
    if (question.goal_low >= 0n) {
        question.low_text = Number(s64(question.goal_low));
    }
    if (question.goal_high >= 0n) {
        question.high_text = Number(s64(question.goal_high));
    }
}
export function GoalOptions(answer_type: s32, options: NativeSlice<Dropdown.Option>, kinds: NativeSlice<s32>): s32 {
    if (answer_type === HABIT_ANSWER_TEXT) {
        return 0n;
    }
    nativeAt(options, 0n).label = Locale("goal_any");
    nativeSet(kinds, 0n, HABIT_GOAL_NONE);
    if (answer_type === HABIT_ANSWER_YES_NO) {
        nativeAt(options, 1n).label = Locale("answer_yes");
        nativeSet(kinds, 1n, HABIT_GOAL_YES);
        nativeAt(options, 2n).label = Locale("answer_no");
        nativeSet(kinds, 2n, HABIT_GOAL_NO);
        return 3n;
    }
    let time: boolean = answer_type === HABIT_ANSWER_TIME;
    nativeAt(options, 1n).label = Locale(time ? "goal_later_than_average" : "goal_above_average");
    nativeSet(kinds, 1n, HABIT_GOAL_ABOVE_AVERAGE);
    nativeAt(options, 2n).label = Locale(time ? "goal_earlier_than_average" : "goal_below_average");
    nativeSet(kinds, 2n, HABIT_GOAL_BELOW_AVERAGE);
    nativeAt(options, 3n).label = Locale(time ? "goal_after" : "goal_at_least");
    nativeSet(kinds, 3n, HABIT_GOAL_AT_LEAST);
    nativeAt(options, 4n).label = Locale(time ? "goal_before" : "goal_at_most");
    nativeSet(kinds, 4n, HABIT_GOAL_AT_MOST);
    nativeAt(options, 5n).label = Locale("goal_between");
    nativeSet(kinds, 5n, HABIT_GOAL_BETWEEN);
    return 6n;
}
export function GoalHasValues(kind: s32): boolean {
    return (kind === HABIT_GOAL_AT_LEAST || kind === HABIT_GOAL_AT_MOST) || kind === HABIT_GOAL_BETWEEN;
}
export function GoalHeight(answer_type: s32, kind: s32): s32 {
    if (answer_type === HABIT_ANSWER_TEXT) {
        return 0n;
    }
    let height: s32 = Scale(52n);
    if (GoalHasValues(kind)) {
        height += Scale(52n);
    }
    return height;
}
export function GoalMenuWidth(width: s32): s32 {
    let menu_width: s32 = Scale(220n);
    if (menu_width > width * 3n / 5n) {
        menu_width = width * 3n / 5n;
    }
    return menu_width;
}
export function SpanTexts(): void {
    let values: NativeArray<s32, 2n> = [edit.span_low, edit.span_high];
    let hours: NativeArray<string, 2n> = nativeZero<NativeArray<string, 2n>>();
    let minutes: NativeArray<string, 2n> = nativeZero<NativeArray<string, 2n>>();
    for (let bound: s32 = s32(0n); bound <= 1n; bound += 1n) {
        nativeSet(hours, bound, Number(s64(nativeAt(values, bound) / 60n)));
        let out: Vec<u8> = nativeZero<Vec<u8>>();
        if (nativeAt(values, bound) % 60n < 10n) {
            Append(nativeRef(out), "0");
        }
        Append(nativeRef(out), s64(nativeAt(values, bound) % 60n));
        nativeSet(minutes, bound, BuilderFinish(out));
    }
    edit.span_low_hours = nativeAt(hours, 0n);
    edit.span_low_minutes = nativeAt(minutes, 0n);
    edit.span_high_hours = nativeAt(hours, 1n);
    edit.span_high_minutes = nativeAt(minutes, 1n);
}
export function SpanGoalHeight(): s32 {
    let height: s32 = Scale(52n);
    if (edit.span_kind === HABIT_GOAL_AT_LEAST || edit.span_kind === HABIT_GOAL_AT_MOST) {
        height += Scale(52n);
    } else if (edit.span_kind === HABIT_GOAL_BETWEEN) {
        height += Scale(104n);
    }
    return height;
}
export function HasSpanStart(): boolean {
    let index_last: s32 = edit.question_count - 1n;
    for (let index: s32 = s32(0n); index <= index_last; index += 1n) {
        if (nativeAt(question_roles, index) === 1n) {
            return true;
        }
    }
    return false;
}
export function ReadQuestions(): void {
    let count: s32 = edit.question_count;
    if (count > HABIT_QUESTION_MAX) {
        count = HABIT_QUESTION_MAX;
    }
    edit.question_count = count;
    let seen: s32 = 0n;
    for (let index: s32 = s32(0n); index < count; index += 1n) {
        let question: HabitsEditQuestion = ViewData.ReadEditQuestion(index);
        nativeSet(question_types, index, question.answer_type);
        nativeSet(question_goals, index, question.goal_kind);
        nativeSet(question_roles, index, 0n);
        if (edit.span && question.answer_type === HABIT_ANSWER_TIME) {
            seen += 1n;
            if (seen <= 2n) {
                nativeSet(question_roles, index, seen);
            }
        }
    }
}
export function QuestionCardHeight(index: s32): s32 {
    let height: s32 = Scale(EDIT_QUESTION_PADDING) * 2n + Scale(96n);
    let goal: s32 = GoalHeight(nativeAt(question_types, index), nativeAt(question_goals, index));
    if (nativeAt(question_roles, index) === 1n) {
        goal = SpanGoalHeight();
    } else if (nativeAt(question_roles, index) === 2n) {
        goal = 0n;
    }
    if (goal > 0n) {
        height += Scale(8n) + goal - Scale(4n);
    }
    return height;
}
export function QuestionsHeight(): s32 {
    let height: s32 = Scale(48n) + Scale(44n);
    let index_last: s32 = edit.question_count - 1n;
    for (let index: s32 = s32(0n); index <= index_last; index += 1n) {
        height += QuestionCardHeight(index) + Scale(EDIT_QUESTION_GAP);
    }
    return height;
}
export function AnswerLabel(answer_type: s32): string {
    if (answer_type === HABIT_ANSWER_NUMBER) {
        return Locale("answer_number");
    }
    if (answer_type === HABIT_ANSWER_TIME) {
        return Locale("answer_time");
    }
    if (answer_type === HABIT_ANSWER_YES_NO) {
        return Locale("answer_yes_no");
    }
    return Locale("answer_text");
}
export function SectionBody(section: s32, width: s32): s32 {
    if (section === 0n) {
        let columns: s32 = Columns(width);
        let colors: s32 = edit.more_colors ? 12n : 7n;
        let icons: s32 = IconSlots(width);
        return Scale(266n) + (colors + columns - 1n) / columns * Scale(44n) + (icons + columns - 1n) / columns * Scale(44n);
    }
    if (section === 1n) {
        return ScheduleHeight(width);
    }
    if (section === 3n) {
        let rows: s32 = LinkedPracticeRows();
        return rows * Scale(44n) + (rows - 1n) * Scale(8n);
    }
    let height: s32 = Scale(DifficultyHeight() + 52n + 52n) + QuestionsHeight();
    if (edit.counter_enabled) {
        height += Scale(52n);
    }
    if (edit.span && !HasSpanStart()) {
        height += SpanGoalHeight();
    }
    return height;
}
export function SectionHeight(section: s32, width: s32): s32 {
    return Scale(30n) + Scale(24n) + SectionBody(section, width);
}
export function ContentHeight(width: s32): s32 {
    let height: s32 = Scale(16n);
    for (let section: s32 = s32(0n); section <= 3n; section += 1n) {
        height += SectionHeight(section, width - Scale(24n)) + Scale(12n);
    }
    return height;
}
export function NewWeeks(): NativeArray<Dropdown.Option, 6n> {
    let result: NativeArray<Dropdown.Option, 6n> = nativeZero<NativeArray<Dropdown.Option, 6n>>();
    return result;
}
export function NewMonths(): NativeArray<Dropdown.Option, 12n> {
    let result: NativeArray<Dropdown.Option, 12n> = nativeZero<NativeArray<Dropdown.Option, 12n>>();
    return result;
}
export function NewRepeats(): NativeArray<Dropdown.Option, 6n> {
    let result: NativeArray<Dropdown.Option, 6n> = nativeZero<NativeArray<Dropdown.Option, 6n>>();
    return result;
}
export function NewHours(): NativeArray<Dropdown.Option, 25n> {
    let result: NativeArray<Dropdown.Option, 25n> = nativeZero<NativeArray<Dropdown.Option, 25n>>();
    return result;
}
export function NewOptions(): NativeArray<Dropdown.Option, 6n> {
    let result: NativeArray<Dropdown.Option, 6n> = nativeZero<NativeArray<Dropdown.Option, 6n>>();
    return result;
}
export function NewKinds(): NativeArray<s32, 6n> {
    let result: NativeArray<s32, 6n> = nativeZero<NativeArray<s32, 6n>>();
    return result;
}
export function NewParts(): NativeArray<s32, 2n> {
    let result: NativeArray<s32, 2n> = nativeZero<NativeArray<s32, 2n>>();
    return result;
}
export function NewOptions6NativeDropdownOption(): NativeArray<Dropdown.Option, 6n> {
    let result: NativeArray<Dropdown.Option, 6n> = nativeZero<NativeArray<Dropdown.Option, 6n>>();
    return result;
}
export function NewTypes(): NativeArray<Dropdown.Option, 4n> {
    let result: NativeArray<Dropdown.Option, 4n> = nativeZero<NativeArray<Dropdown.Option, 4n>>();
    return result;
}
export function NewOptions1NativeDropdownOption(): NativeArray<Dropdown.Option, 1n> {
    let result: NativeArray<Dropdown.Option, 1n> = nativeZero<NativeArray<Dropdown.Option, 1n>>();
    return result;
}
export function DayMask(day: s32): s32 {
    return 1n << day;
}
export function DaySelected(mask: s32, day: s32): boolean {
    return (mask & DayMask(day)) !== 0n;
}
export function ToggleDayMask(mask: s32, day: s32): s32 {
    return mask ^ DayMask(day);
}
export function PracticeLinked(mask: s32): boolean {
    return (edit.sync_activity & mask) !== 0n;
}
export function LinkedPracticeRows(): s32 {
    let rows: s32 = 0n;
    let index_last: s32 = edit.practice_count - 1n;
    for (let index: s32 = s32(0n); index <= index_last; index += 1n) {
        if (PracticeLinked(ViewData.ReadEditPractice(index).mask)) {
            rows += 1n;
        }
    }
    return rows === 0n ? 1n : rows;
}
export function FirstLetterEnd(name: string): s64 {
    let first: s64 = 1n;
    while (first < name.count && (nativeAt(name, first) & u8(192n)) === u8(128n)) {
        first += 1n;
    }
    return first;
}
export function ReminderHourLabel(hour: s32): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    if (hour < 10n) {
        Append(nativeRef(out), "0");
    }
    Append(nativeRef(out), s64(hour));
    Append(nativeRef(out), ":00");
    return BuilderFinish(out);
}
export function CurrentEditor(): NativeRef<HabitsEditFrame> {
    return nativeRef(edit);
}
export function SetEditor(value_input: NativeInput<HabitsEditFrame>): void {
    let value = nativeInit<HabitsEditFrame>(value_input);
    edit = value;
}
export function SetFormViewport(top: s32, height: s32, content: s32): void {
    form_top = top;
    form_height = height;
    form_content = content;
}
export function SetPracticeScroll(offset: s32): void {
    practice_scroll = offset;
}
export function ClearEditorFrame(): void {
    edit = nativeZero<HabitsEditFrame>();
}
export function Locale(key: string): string {
    return ViewData.Locale(key);
}
