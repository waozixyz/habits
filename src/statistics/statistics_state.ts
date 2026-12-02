import { nativeZero } from "ziran:contracts";
import * as ViewData from "frames";
import { Number, Bounds, Surface } from "surface";
import { Vec } from "std/vec";
import { ScalePixels } from "kryon/DPI";
import * as Text from "kryon/text";
import { Color } from "kryon/drawing_props";
import { SemanticKind } from "kryon/Semantic";
import { TextAlign } from "kryon/text_align";
import { TextWidth, TextHeight } from "kryon/text_measure";
import { BandChartPoint, BandChartBand } from "plot/band_chart_props";
import { HabitsStatsFrame, HABITS_METRIC_SECONDS, HabitsStatsChart, HabitsStatsPoint } from "habits_ui_types";
import { HABIT_ANSWER_TIME, HABIT_ANSWER_SPAN, HABIT_ANSWER_NUMBER, HABIT_ANSWER_TEXT, HABIT_GOAL_ABOVE_AVERAGE, HABIT_GOAL_BELOW_AVERAGE, HABIT_GOAL_AT_LEAST, HABIT_GOAL_BETWEEN, HABIT_GOAL_AT_MOST } from "habit_model_types";
import * as HourStats from "hourly_activity";
import { Append } from "std/format";

export const STATS_CONTENT_MAX_WIDTH = 440n;
export const STATS_CARD_RADIUS = 12n;
export const STATS_CARD_PADDING = 16n;
export const STATS_FIGURE_HEIGHT = 74n;
export const STATS_CARD_GAP = 10n;
export const STATS_SECTION_GAP = 28n;
export const STATS_CHART_HEIGHT = 128n;
export const STATS_HOURLY_HEIGHT = 164n;
export const STATS_ANSWER_ROW = 40n;
export const STATS_MOOD_BARS_HEIGHT = 64n;
export const STATS_HOLD_GRAPH_HEIGHT = 170n;
export const STATS_DAYS = 30n;
export const STATS_POINT_MAX = 128n;
export const STATS_HOLD_MAX = 256n;
export const STATS_HOLD_DAYS_MAX = 31n;
export const STATS_BACK_SHAPE = "S1.8rr:M15 5L8 12L15 19";
export const STATS_MINUTES_PER_DAY = 1440n;
export const STATS_TREND_HEIGHT = 200n;
export const STATS_MEASUREMENTS_HEIGHT = 172n;
export interface HoldPoint extends NativeZeroInitialized {
    time_key: s64;
    round: s32;
    slot: s32;
    seconds: s32;
    x: s32;
    y: s32;
}
export let stats: HabitsStatsFrame = nativeZero<HabitsStatsFrame>();
export let trend_selected_habit: s32 = -1n;
export let trend_selected_chart: s32 = -1n;
export let trend_selected_slot: s32 = 29n;
export let hourly_points: NativeArray<BandChartPoint, 24n> = nativeZero<NativeArray<BandChartPoint, 24n>>();
export let hold_points: NativeArray<HoldPoint, 256n> = nativeZero<NativeArray<HoldPoint, 256n>>();
export let chart_points: NativeArray<BandChartPoint, 128n> = nativeZero<NativeArray<BandChartPoint, 128n>>();
export let chart_bands: NativeArray<BandChartBand, 128n> = nativeZero<NativeArray<BandChartBand, 128n>>();
export function Scale(pixels: s32): s32 {
    return ScalePixels(pixels, stats.scale);
}
export function Width(text: string, font: s32): s32 {
    return TextWidth(stats.session, { key: 0n, bounds: { x: 0.0, y: 0.0, width: 0.0, height: 0.0 }, text: text, size: font, fallback_font: 0n, style_kind: 0n, id: 0n, semantic_kind: SemanticKind.SemanticNone, heading_level: 0n, class_name: 0n, wrap: Text.Wrap.TextWrapAuto, align: TextAlign.TextAlignStart, vertical_align: TextAlign.TextAlignStart, disabled: false, selectable: false, strikethrough: false, strong: nativeZero<NativeSlice<Text.Range>>(), typing: false, typed: 0n, links: nativeZero<NativeSlice<Text.Range>>(), typeface: "", line_gap: 0n, rotation: 0.0, origin: { x: 0.0, y: 0.0 } });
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
export function Padded(out: NativeRef<Vec<u8>>, value: s32): void {
    if (value < 10n) {
        Append(out, "0");
    }
    Append(out, s64(value));
}
export function TimeText(minutes: s32): string {
    if (minutes < 0n) {
        return "";
    }
    minutes = minutes % STATS_MINUTES_PER_DAY;
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Padded(nativeRef(out), minutes / 60n);
    Append(nativeRef(out), ":");
    Padded(nativeRef(out), minutes % 60n);
    return BuilderFinish(out);
}
export function SpanText(minutes: s32): string {
    if (minutes < 0n) {
        return "";
    }
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    if (minutes >= 60n) {
        Append(nativeRef(out), s64(minutes / 60n));
        Append(nativeRef(out), "h ");
        Padded(nativeRef(out), minutes % 60n);
    } else {
        Append(nativeRef(out), s64(minutes));
    }
    Append(nativeRef(out), "m");
    return BuilderFinish(out);
}
export function DecimalText(value: s64): string {
    let tenths: s64 = (value + 5n) / 10n;
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), tenths / 10n);
    if (tenths % 10n !== 0n) {
        Append(nativeRef(out), ".");
        Append(nativeRef(out), tenths % 10n);
    }
    return BuilderFinish(out);
}
export function ValueText(answer_type: s32, value: s32): string {
    if (answer_type === HABIT_ANSWER_TIME) {
        return TimeText(value);
    }
    if (answer_type === HABIT_ANSWER_SPAN) {
        return SpanText(value);
    }
    return Number(s64(value));
}
export function DateText(day: s32): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), s64(day / 10000n));
    Append(nativeRef(out), "-");
    Padded(nativeRef(out), day / 100n % 100n);
    Append(nativeRef(out), "-");
    Padded(nativeRef(out), day % 100n);
    return BuilderFinish(out);
}
export function DayCountText(count: s32): string {
    return Filled(Locale(count === 1n ? "stats_day_singular" : "stats_day_plural"), count, 0n);
}
export function TrendDate(label: string): string {
    if (label.count < 8n) {
        return label;
    }
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), nativeSlice(label, 0n, 4n));
    Append(nativeRef(out), "-");
    Append(nativeRef(out), nativeSlice(label, 4n, 6n));
    Append(nativeRef(out), "-");
    Append(nativeRef(out), nativeSlice(label, 6n, 8n));
    return BuilderFinish(out);
}
export function HabitTrendLegendColumns(width: s32): s32 {
    let columns: s32 = (width - Scale(20n)) / Scale(180n);
    return columns > 1n ? columns : 1n;
}
export function HabitTrendLegendRowHeight(): s32 {
    let height: s32 = Scale(48n);
    return height < 44n ? 44n : height;
}
export function HabitTrendLegendInset(): s32 {
    let inset: s32 = Scale(8n);
    return inset < 8n ? 8n : inset;
}
export function HabitTrendLegendTop(): s32 {
    let detail_height: s32 = trend_selected_habit >= 0n ? 24n : 0n;
    return Scale(STATS_MEASUREMENTS_HEIGHT + 32n + detail_height);
}
export function HabitsTrendsHeight(width: s32): s32 {
    let columns: s32 = HabitTrendLegendColumns(width);
    let rows: s32 = (stats.trend_count + columns - 1n) / columns;
    return HabitTrendLegendTop() + rows * HabitTrendLegendRowHeight() + Scale(8n);
}
export function MetricValueText(answer_type: s32, value: s32): string {
    if (answer_type === HABITS_METRIC_SECONDS) {
        return Filled(Locale("results_metric_seconds"), value, 0n);
    }
    return ValueText(answer_type, value);
}
export function TrendDistance(px: float32, py: float32, x1: s32, y1: s32, x2: s32, y2: s32): float32 {
    let dx: float32 = float32(x2 - x1);
    let dy: float32 = float32(y2 - y1);
    let length: float32 = dx * dx + dy * dy;
    let amount: float32 = 0.0;
    if (length > 0.0) {
        amount = ((px - float32(x1)) * dx + (py - float32(y1)) * dy) / length;
    }
    if (amount < 0.0) {
        amount = 0.0;
    }
    if (amount > 1.0) {
        amount = 1.0;
    }
    let near_x: float32 = float32(x1) + amount * dx;
    let near_y: float32 = float32(y1) + amount * dy;
    return (px - near_x) * (px - near_x) + (py - near_y) * (py - near_y);
}
export function SectionFont(): s32 {
    return stats.font + Scale(2n);
}
export function SectionTitleHeight(title: string, width: s32): s32 {
    return TextHeight(stats.session, { key: 0n, bounds: Bounds(0n, 0n, width, 0n), text: title, size: SectionFont(), fallback_font: 0n, style_kind: 0n, id: 0n, semantic_kind: SemanticKind.SemanticNone, heading_level: 0n, class_name: 0n, wrap: Text.Wrap.TextWrapAuto, align: TextAlign.TextAlignStart, vertical_align: TextAlign.TextAlignStart, disabled: false, selectable: false, strikethrough: false, strong: nativeZero<NativeSlice<Text.Range>>(), typing: false, typed: 0n, links: nativeZero<NativeSlice<Text.Range>>(), typeface: "", line_gap: Scale(3n), rotation: 0.0, origin: { x: 0.0, y: 0.0 } });
}
export function MoodColor(mood: s32): Color {
    if (mood <= 1n) {
        return { r: 226n, g: 83n, b: 78n, a: 255n };
    } else if (mood === 2n) {
        return { r: 238n, g: 139n, b: 70n, a: 255n };
    } else if (mood === 3n) {
        return { r: 235n, g: 202n, b: 77n, a: 255n };
    } else if (mood === 4n) {
        return { r: 108n, g: 199n, b: 104n, a: 255n };
    }
    return { r: 73n, g: 194n, b: 192n, a: 255n };
}
export function MoodPanelHeight(width: s32): s32 {
    return SectionTitleHeight(Locale("stats_mood_title"), width) + Scale(10n) + Scale(STATS_FIGURE_HEIGHT) + Scale(STATS_CARD_GAP) + Scale(STATS_MOOD_BARS_HEIGHT);
}
export function AnswerHeight(chart_input: NativeInput<HabitsStatsChart>, width: s32): s32 {
    let chart = nativeInit<HabitsStatsChart>(chart_input);
    let height: s32 = SectionTitleHeight(chart.title, width) + Scale(10n) + Scale(STATS_FIGURE_HEIGHT);
    if (chart.answer_type === HABIT_ANSWER_TIME || chart.answer_type === HABIT_ANSWER_NUMBER) {
        height += Scale(STATS_CARD_GAP) + Scale(STATS_CHART_HEIGHT);
    } else if (chart.answer_type === HABIT_ANSWER_TEXT) {
        height += chart.recent_count * Scale(STATS_ANSWER_ROW);
    }
    return height + Scale(STATS_SECTION_GAP);
}
export function SpanHeight(width: s32): s32 {
    return SectionTitleHeight(Locale("stats_spans_title"), width) + Scale(10n) + Scale(STATS_FIGURE_HEIGHT) * 2n + Scale(STATS_CHART_HEIGHT) + Scale(STATS_CARD_GAP) * 2n + Scale(STATS_SECTION_GAP);
}
export function ShownAnswers(): s32 {
    let shown: s32 = 0n;
    let chart_last: s32 = stats.question_count;
    for (let chart: s32 = s32(1n); chart <= chart_last; chart += 1n) {
        if (ViewData.ReadStatsChart(chart).shown) {
            shown += 1n;
        }
    }
    return shown;
}
export function AnswersHeight(width: s32): s32 {
    if (stats.question_count <= 0n) {
        return 0n;
    }
    let height: s32 = 0n;
    if (ShownAnswers() > 0n) {
        height += SectionTitleHeight(Locale("stats_answers_title"), width) + Scale(10n);
    }
    let chart_last: s32 = stats.question_count;
    for (let chart: s32 = s32(1n); chart <= chart_last; chart += 1n) {
        let answer: HabitsStatsChart = ViewData.ReadStatsChart(chart);
        if (answer.shown) {
            height += AnswerHeight(answer, width);
        }
    }
    return height;
}
export function OnTargetText(chart_input: NativeInput<HabitsStatsChart>): string {
    let chart = nativeInit<HabitsStatsChart>(chart_input);
    return Filled("%d/%d", chart.good, chart.judged);
}
export function ChartBound(chart_input: NativeInput<HabitsStatsChart>, bound: s32): float32 {
    let chart = nativeInit<HabitsStatsChart>(chart_input);
    if (chart.answer_type !== HABIT_ANSWER_TIME) {
        return float32(bound);
    }
    let middle: s32 = (chart.lowest + chart.highest) / 2n;
    let later: s32 = bound + STATS_MINUTES_PER_DAY;
    if (later - middle < middle - bound) {
        return float32(later);
    }
    return float32(bound);
}
export function PointBand(chart_input: NativeInput<HabitsStatsChart>, point_input: NativeInput<HabitsStatsPoint>): BandChartBand {
    let chart = nativeInit<HabitsStatsChart>(chart_input);
    let point = nativeInit<HabitsStatsPoint>(point_input);
    let band: BandChartBand = { from: point.slot, low: 0.0, high: 0.0, has_low: false, has_high: false, wraps: false };
    if (point.goal_kind === HABIT_GOAL_ABOVE_AVERAGE || point.goal_kind === HABIT_GOAL_BELOW_AVERAGE) {
        if (point.benchmark >= 0n) {
            let average: float32 = float32(point.benchmark) / 100.0;
            band.has_low = point.goal_kind === HABIT_GOAL_ABOVE_AVERAGE;
            band.has_high = point.goal_kind === HABIT_GOAL_BELOW_AVERAGE;
            band.low = average;
            band.high = average;
        }
        return band;
    }
    if (point.goal_kind === HABIT_GOAL_AT_LEAST || point.goal_kind === HABIT_GOAL_BETWEEN) {
        band.has_low = true;
        band.low = ChartBound(chart, point.goal_low);
    }
    if (point.goal_kind === HABIT_GOAL_AT_MOST || point.goal_kind === HABIT_GOAL_BETWEEN) {
        band.has_high = true;
        band.high = ChartBound(chart, point.goal_high);
    }
    band.wraps = point.goal_kind === HABIT_GOAL_BETWEEN && band.low > band.high;
    return band;
}
export function SameBand(first_input: NativeInput<BandChartBand>, second_input: NativeInput<BandChartBand>): boolean {
    let first = nativeInit<BandChartBand>(first_input);
    let second = nativeInit<BandChartBand>(second_input);
    return first.has_low === second.has_low && first.has_high === second.has_high && first.wraps === second.wraps && (!first.has_low || first.low === second.low) && (!first.has_high || first.high === second.high);
}
export function ChangeRowHeight(line: string, width: s32): s32 {
    return Scale(30n) + TextHeight(stats.session, { key: 0n, bounds: Bounds(0n, 0n, width, 0n), text: line, size: stats.font, fallback_font: 0n, style_kind: 0n, id: 0n, semantic_kind: SemanticKind.SemanticNone, heading_level: 0n, class_name: 0n, wrap: Text.Wrap.TextWrapAuto, align: TextAlign.TextAlignStart, vertical_align: TextAlign.TextAlignStart, disabled: false, selectable: false, strikethrough: false, strong: nativeZero<NativeSlice<Text.Range>>(), typing: false, typed: 0n, links: nativeZero<NativeSlice<Text.Range>>(), typeface: "", line_gap: Scale(6n), rotation: 0.0, origin: { x: 0.0, y: 0.0 } }) + Scale(12n);
}
export function ChangeRowsHeight(width: s32): s32 {
    let row_width: s32 = width - Scale(STATS_CARD_PADDING) * 2n;
    let height: s32 = 0n;
    let index_last: s32 = stats.change_count - 1n;
    for (let index: s32 = s32(0n); index <= index_last; index += 1n) {
        height += ChangeRowHeight(ViewData.ReadStatsChange(index).line, row_width);
    }
    return height;
}
export function ChangesHeight(width: s32): s32 {
    if (stats.change_count <= 0n) {
        return 0n;
    }
    return SectionTitleHeight(Locale("changes_title"), width) + Scale(10n) + ChangeRowsHeight(width) + Scale(STATS_CARD_PADDING) * 2n + Scale(STATS_SECTION_GAP);
}
export function HourlyPoints(): NativeSlice<BandChartPoint> {
    for (let hour: s32 = s32(0n); hour < HourStats.HABIT_HOURS; hour += 1n) {
        let count: s32 = nativeAt(stats.hourly_activity.counts, hour);
        let label: Vec<u8> = nativeZero<Vec<u8>>();
        Append(nativeRef(label), TimeText(hour * 60n));
        Append(nativeRef(label), " · ");
        Append(nativeRef(label), s64(count));
        nativeSet(hourly_points, hour, { slot: hour, value: float32(count), good: count > 0n ? 1n : 0n, label: BuilderFinish(label) });
    }
    return nativeSlice(hourly_points);
}
export function HourlyHeight(width: s32): s32 {
    let chart_height: s32 = stats.hourly_activity.total === 0n ? 74n : STATS_HOURLY_HEIGHT;
    return SectionTitleHeight(Locale("stats_hourly_title"), width) + Scale(10n) + Scale(chart_height) + Scale(STATS_SECTION_GAP);
}
export function ContentHeight(width: s32): s32 {
    let gap: s32 = Scale(STATS_SECTION_GAP);
    let height: s32 = Scale(8n) + Scale(STATS_FIGURE_HEIGHT) + gap;
    let trend_height: s32 = stats.overview && stats.trend_count > 0n ? HabitsTrendsHeight(width) : Scale(STATS_TREND_HEIGHT);
    height += SectionTitleHeight(Locale(stats.overview ? "stats_metric_trends" : "stats_daily_completions"), width) + Scale(10n) + trend_height + gap;
    height += HourlyHeight(width);
    if (stats.overview) {
        return height;
    }
    if (stats.span) {
        height += SpanHeight(width);
    }
    if (stats.mood_total > 0n) {
        height += MoodPanelHeight(width) + gap;
    }
    if (stats.hold_days > 0n) {
        height += SectionTitleHeight(Locale("stats_wim_hof_hold_rounds"), width) + Scale(10n) + Scale(42n) + Scale(STATS_HOLD_GRAPH_HEIGHT) + gap;
    }
    height += SectionTitleHeight(Locale("stats_weekday_pattern"), width) + Scale(10n) + Scale(STATS_CHART_HEIGHT) + gap;
    if (stats.linked) {
        height += SectionTitleHeight(Locale("stats_practice_time"), width) + Scale(10n);
    }
    height += Scale(STATS_FIGURE_HEIGHT) + gap;
    return height + AnswersHeight(width) + ChangesHeight(width);
}
export function NewDayPoints(): NativeArray<s32, 31n> {
    let result: NativeArray<s32, 31n> = nativeZero<NativeArray<s32, 31n>>();
    return result;
}
export function NewDayTotals(): NativeArray<s32, 31n> {
    let result: NativeArray<s32, 31n> = nativeZero<NativeArray<s32, 31n>>();
    return result;
}
export function NewSeen(): NativeArray<s32, 31n> {
    let result: NativeArray<s32, 31n> = nativeZero<NativeArray<s32, 31n>>();
    return result;
}
export function NewFirstX(): NativeArray<s32, 31n> {
    let result: NativeArray<s32, 31n> = nativeZero<NativeArray<s32, 31n>>();
    return result;
}
export function NewLastX(): NativeArray<s32, 31n> {
    let result: NativeArray<s32, 31n> = nativeZero<NativeArray<s32, 31n>>();
    return result;
}
export function TrendDetail(title: string, label: string): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), title);
    Append(nativeRef(out), " · ");
    Append(nativeRef(out), label);
    return BuilderFinish(out);
}
export function MoodAverageLabel(hundredths: s32): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), s64(hundredths / 100n));
    Append(nativeRef(out), ".");
    Padded(nativeRef(out), hundredths % 100n);
    Append(nativeRef(out), "/5");
    return BuilderFinish(out);
}
export function PercentLabel(percent: s64): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), percent);
    Append(nativeRef(out), "%");
    return BuilderFinish(out);
}
export function TimeRangeLabel(lowest: s32, highest: s32): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), TimeText(lowest));
    Append(nativeRef(out), " - ");
    Append(nativeRef(out), TimeText(highest));
    return BuilderFinish(out);
}
export function CurrentStatistics(): NativeRef<HabitsStatsFrame> {
    return nativeRef(stats);
}
export function SetStatistics(value_input: NativeInput<HabitsStatsFrame>): void {
    let value = nativeInit<HabitsStatsFrame>(value_input);
    if (((stats.session.slot !== value.session.slot || stats.session.epoch !== value.session.epoch) || stats.overview !== value.overview) || stats.trend_count !== value.trend_count) {
        trend_selected_habit = -1n;
    }
    stats = value;
}
export function SelectChartSlot(chart: s32, slot: s32): void {
    trend_selected_chart = chart;
    trend_selected_slot = slot;
}
export function SelectTrendPoint(habit: s32, slot: s32): void {
    trend_selected_habit = habit;
    trend_selected_slot = slot;
}
export function DeselectTrendHabit(): void {
    trend_selected_habit = -1n;
}
export function TrendMinimum(chart_input: NativeInput<HabitsStatsChart>): s32 {
    let chart = nativeInit<HabitsStatsChart>(chart_input);
    if (chart.answer_type === HABIT_ANSWER_TIME || chart.lowest < 0n) {
        return chart.lowest;
    }
    return 0n;
}
export function TrendTopLabel(chart_input: NativeInput<HabitsStatsChart>): string {
    let chart = nativeInit<HabitsStatsChart>(chart_input);
    let highest: s64 = TrendMaximum(chart);
    if (highest > 2147483647n) {
        return Number(highest);
    }
    return MetricValueText(chart.answer_type, s32(highest));
}
export function TrendMaximum(chart_input: NativeInput<HabitsStatsChart>): s64 {
    let chart = nativeInit<HabitsStatsChart>(chart_input);
    if (s64(chart.highest) === s64(TrendMinimum(chart))) {
        return s64(chart.highest) + 1n;
    }
    return s64(chart.highest);
}
export function TrendPointY(value: s32, lowest: s32, highest: s64, top: s32, bottom: s32): s32 {
    let range: s64 = highest - s64(lowest);
    return bottom - s32(s64(bottom - top) * (s64(value) - s64(lowest)) / range);
}
export function HoldPoints(): NativeSlice<HoldPoint> {
    return nativeSlice(hold_points);
}
export function ChartPoints(): NativeSlice<BandChartPoint> {
    return nativeSlice(chart_points);
}
export function ChartBands(): NativeSlice<BandChartBand> {
    return nativeSlice(chart_bands);
}
export function SurfaceStyle(): Surface {
    return { session: stats.session, scale: stats.scale, font: stats.font, small_font: stats.small_font, muted_class: stats.muted_class, fill: stats.card_fill, border: stats.card_border, coin: { r: 0n, g: 0n, b: 0n, a: 0n }, radius: Scale(STATS_CARD_RADIUS), padding: Scale(STATS_CARD_PADDING), modal_active: stats.modal_active, empty_width_fits: false };
}
export function Locale(key: string): string {
    return ViewData.Locale(key);
}
