import { Session } from "kryon/session";
import { Color } from "kryon/drawing_props";
import { Rectangle, Vector2 } from "kryon/geometry";
import * as TextArea from "kryon/text_area";
import * as TextField from "kryon/text_field";
import * as HourStats from "hourly_activity";

export const HABITS_METRIC_SECONDS = 6n;
export const HABITS_STATS_TREND_MAX = 1024n;
export interface HabitsUiFrame extends NativeZeroInitialized {
    session: Session;
    scale: float32;
    small_font: s32;
    text_color: Color;
    name: string;
    day: s32;
    today: boolean;
    count: s32;
    target: s32;
    linked_count: s32;
    asks: boolean;
    action: s32;
}
export interface HabitsShopStatistics extends NativeZeroInitialized {
    purchase_count: s64;
    spent_coins: s64;
    week_count: s64;
    month_count: s64;
    last_date: s32;
}
export interface HabitsShopReward extends NativeZeroInitialized {
    id: string;
    name: string;
    price: s32;
    icon: s32;
    statistics: HabitsShopStatistics;
}
export interface HabitsShopActivity extends NativeZeroInitialized {
    name: string;
    icon: s32;
    halves: s64;
    day: string;
}
export interface HabitsShopFrame extends NativeZeroInitialized {
    session: Session;
    scale: float32;
    bounds: Rectangle;
    view_width: s32;
    font: s32;
    small_font: s32;
    text_color: Color;
    muted_class: s32;
    card_fill: Color;
    card_border: Color;
    card_radius: s32;
    modal_active: boolean;
    input: TextField.Input;
    halves: s64;
    borrow_limit: s32;
    daily_day: s32;
    daily_claimed: boolean;
    reward_count: s32;
    activity_count: s32;
    statistics: HabitsShopStatistics;
    scroll: s32;
    editing: string;
    name: string;
    name_cursor: s32;
    name_anchor: s32;
    name_scroll_x: s32;
    name_focused: boolean;
    price: s32;
    price_text: string;
    price_cursor: s32;
    price_anchor: s32;
    price_scroll_x: s32;
    price_focused: boolean;
    borrow_text: string;
    borrow_cursor: s32;
    borrow_anchor: s32;
    borrow_scroll_x: s32;
    borrow_focused: boolean;
    icon: s32;
    icon_open: boolean;
    clipboard_write: boolean;
    clipboard_text: string;
    action: s32;
    buying: HabitsShopReward;
    highlight_color: Color;
}
export interface HabitsListFrame extends NativeZeroInitialized {
    session: Session;
    scale: float32;
    bounds: Rectangle;
    font: s32;
    small_font: s32;
    text_color: Color;
    surface_color: Color;
    accent_color: Color;
    card_fill: Color;
    card_border: Color;
    muted_class: s32;
    ink_dark_class: s32;
    ink_light_class: s32;
    modal_active: boolean;
    touch: boolean;
    now: number;
    today: s32;
    habit_count: s32;
    habit_limit: s32;
    halves: s64;
    account_sync_unavailable: boolean;
    account_sync_pending: boolean;
    records_loading: boolean;
    screen_mode: s32;
    view_mode: s32;
    selected: s32;
    scroll: s32;
    name_width: s32;
    show_deactivated: boolean;
    reveal_selected: boolean;
    weekly_days: s32;
    month_offset: s32;
    dragging: boolean;
    drag_habit: s32;
    drag_lifted: boolean;
    drag_moving: boolean;
    drag_origin: Vector2;
    drag_at_edge: boolean;
    drag_edge_since: number;
    drag_scroll_at: number;
    drag_scroll_carry: float32;
    drag_pointer: Vector2;
    drag_grab: Vector2;
    drag_bounds: Rectangle;
    name_resizing: boolean;
    name_resize_origin: float32;
    name_resize_start: float32;
    action: s32;
    action_habit: s32;
    action_day: s32;
    action_target: s32;
    action_decrement: boolean;
    save: boolean;
    anchor_progress: Rectangle;
    anchor_coins: Rectangle;
    anchor_table: Rectangle;
    anchor_history: Rectangle;
    anchor_statistics: Rectangle;
    anchor_edit: Rectangle;
    anchor_day: Rectangle;
    first_day: Rectangle;
    highlight_color: Color;
}
export interface HabitsListRow extends NativeZeroInitialized {
    name: string;
    description: string;
    color: Color;
    icon: s32;
    deactivated: boolean;
    counting: boolean;
    target: s32;
    streak: s32;
    week_done: s32;
    week_planned: s32;
}
export interface HabitsListDay extends NativeZeroInitialized {
    day: s32;
    planned: boolean;
    complete: boolean;
    count: s32;
    running: boolean;
}
export interface HabitsDayFrame extends NativeZeroInitialized {
    session: Session;
    scale: float32;
    view_width: s32;
    view_height: s32;
    bottom: s32;
    font: s32;
    small_font: s32;
    text_color: Color;
    surface_color: Color;
    canvas_color: Color;
    card_fill: Color;
    card_border: Color;
    muted_class: s32;
    modal_active: boolean;
    title: string;
    keeps_entries: boolean;
    span: boolean;
    counting: boolean;
    count: s32;
    minimum_count: s32;
    entry_count: s32;
    session_count: s32;
    scroll: s32;
    editing: boolean;
    edit_session: s32;
    edit_round: s32;
    edit_text: string;
    edit_cursor: s32;
    keyboard: boolean;
    input: TextField.Input;
    action: s32;
    action_index: s32;
    action_round: s32;
    action_step: s32;
}
export interface HabitsDayEntry extends NativeZeroInitialized {
    id: string;
    when: string;
    summary: string;
    running: boolean;
}
export interface HabitsDaySession extends NativeZeroInitialized {
    activity: s32;
    title: string;
    time: string;
    summary: string;
    details: string;
    rounds: s32;
}
export interface HabitsEntryFrame extends NativeZeroInitialized {
    session: Session;
    scale: float32;
    view_height: s32;
    font: s32;
    small_font: s32;
    muted_class: s32;
    modal_active: boolean;
    name: string;
    day: s32;
    today: s32;
    existing: boolean;
    span: boolean;
    start: s32;
    end: s32;
    start_answer: s32;
    end_answer: s32;
    answer_count: s32;
    now: s32;
    focus: s32;
    cursor: s32;
    anchor: s32;
    scroll_x: s32;
    scroll: s32;
    input: TextField.Input;
    clipboard_write: boolean;
    clipboard_text: string;
    action: s32;
}
export interface HabitsAnswer extends NativeZeroInitialized {
    question: string;
    answer_type: s32;
    value: string;
    time: s32;
}
export interface HabitsEditFrame extends NativeZeroInitialized {
    session: Session;
    scale: float32;
    view_width: s32;
    view_height: s32;
    font: s32;
    small_font: s32;
    text_color: Color;
    canvas_color: Color;
    card_fill: Color;
    card_border: Color;
    muted_class: s32;
    ink_dark_class: s32;
    ink_light_class: s32;
    picking_practices: boolean;
    today: s32;
    now: s32;
    is_new: boolean;
    name: string;
    name_cursor: s32;
    name_anchor: s32;
    name_scroll_x: s32;
    name_focused: boolean;
    name_error: s32;
    description: string;
    description_cursor: s32;
    description_anchor: s32;
    description_scroll_y: s32;
    description_focused: boolean;
    color: Color;
    more_colors: boolean;
    icon: s32;
    more_icons: boolean;
    repeat: s32;
    every: s32;
    start: s32;
    weekdays: s32;
    month_days: s32;
    last_day: boolean;
    week_of_month: s32;
    formula: string;
    formula_cursor: s32;
    formula_anchor: s32;
    formula_scroll_x: s32;
    formula_focused: boolean;
    reminder_hour: s32;
    difficulty: s32;
    custom_coins: boolean;
    coin_halves: s32;
    coin_text: string;
    coin_cursor: s32;
    coin_anchor: s32;
    coin_scroll_x: s32;
    coin_focused: boolean;
    counter_enabled: boolean;
    counter_target: s32;
    counter_text: string;
    counter_cursor: s32;
    counter_anchor: s32;
    counter_scroll_x: s32;
    counter_focused: boolean;
    span: boolean;
    span_kind: s32;
    span_low: s32;
    span_high: s32;
    span_low_hours: string;
    span_low_minutes: string;
    span_high_hours: string;
    span_high_minutes: string;
    sync_activity: s32;
    practice_count: s32;
    question_count: s32;
    question_focused: s32;
    question_cursor: s32;
    question_anchor: s32;
    question_scroll_x: s32;
    goal_focused: s32;
    goal_cursor: s32;
    goal_anchor: s32;
    goal_scroll_x: s32;
    scroll: s32;
    input: TextField.Input;
    area_input: TextArea.Input;
    clipboard_write: boolean;
    clipboard_text: string;
    action: s32;
    action_index: s32;
    highlight_color: Color;
}
export interface HabitsEditQuestion extends NativeZeroInitialized {
    id: s64;
    answer_type: s32;
    text: string;
    goal_kind: s32;
    goal_low: s32;
    goal_high: s32;
    low_text: string;
    high_text: string;
}
export interface HabitsEditPractice extends NativeZeroInitialized {
    label: string;
    mask: s32;
}
export interface HabitsStatsFrame extends NativeZeroInitialized {
    session: Session;
    scale: float32;
    view_width: s32;
    view_height: s32;
    bottom: s32;
    font: s32;
    small_font: s32;
    text_color: Color;
    canvas_color: Color;
    card_fill: Color;
    card_border: Color;
    muted_class: s32;
    modal_active: boolean;
    name: string;
    color: Color;
    scroll: s32;
    overview: boolean;
    habit_count: s32;
    trend_count: s32;
    last_30_due: s32;
    hourly_activity: HourStats.HabitHourlyActivity;
    current_streak: s32;
    best_streak: s32;
    last_30_done: s32;
    sunday: s32;
    monday: s32;
    tuesday: s32;
    wednesday: s32;
    thursday: s32;
    friday: s32;
    saturday: s32;
    linked: boolean;
    best_time: string;
    total_time: string;
    mood_total: s32;
    mood_average: float32;
    mood_1: s32;
    mood_2: s32;
    mood_3: s32;
    mood_4: s32;
    mood_5: s32;
    hold_count: s32;
    hold_days: s32;
    span: boolean;
    span_start_average: s64;
    span_end_average: s64;
    question_count: s32;
    change_count: s32;
    action: s32;
}
export interface HabitsStatsChart extends NativeZeroInitialized {
    title: string;
    answer_type: s32;
    shown: boolean;
    point_count: s32;
    lowest: s32;
    highest: s32;
    sum: s64;
    average: s64;
    days: s32;
    answered: s32;
    yes: s32;
    judged: s32;
    good: s32;
    recent_count: s32;
    color: Color;
}
export interface HabitsStatsPoint extends NativeZeroInitialized {
    slot: s32;
    time: s32;
    value: s32;
    good: s32;
    label: string;
    goal_kind: s32;
    goal_low: s32;
    goal_high: s32;
    benchmark: s64;
}
export interface HabitsStatsRecent extends NativeZeroInitialized {
    day: s32;
    text: string;
}
export interface HabitsStatsHold extends NativeZeroInitialized {
    days_ago: s32;
    time: s32;
    round: s32;
    seconds: s32;
}
export interface HabitsStatsChange extends NativeZeroInitialized {
    when: string;
    line: string;
}
