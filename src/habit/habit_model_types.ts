import { Color } from "kryon/drawing_props";

export const HABIT_MAX = 32n;
export const HABIT_ID_SIZE = 40n;
export const HABIT_ENTRY_ID_SIZE = 64n;
export const HABIT_NAME_SIZE = 40n;
export const HABIT_DESCRIPTION_SIZE = 256n;
export const HABIT_VIEW_CALENDAR = 0n;
export const HABIT_VIEW_WEEKLY = 1n;
export const HABITS_SCREEN_OVERVIEW = 0n;
export const HABITS_SCREEN_HISTORY = 1n;
export const HABITS_SCREEN_STATISTICS = 2n;
export const HABITS_SCREEN_SHOP = 3n;
export const HABIT_TAB_WEEKLY = 0n;
export const HABIT_TAB_MONTHLY = 1n;
export const HABIT_TAB_STATISTICS = 2n;
export const HABIT_TAB_EDIT = 3n;
export const HABIT_TAB_COUNT = 4n;
export const HABIT_SCHEDULE_OFF = 128n;
export const HABIT_REPEAT_DAILY = 1n;
export const HABIT_REPEAT_WEEKLY = 2n;
export const HABIT_REPEAT_MONTHLY = 3n;
export const HABIT_REPEAT_YEARLY = 4n;
export const HABIT_REPEAT_FORMULA = 5n;
export const HABIT_REPEAT_NONE = 6n;
export const HABIT_SCHEDULE_MAX = 16n;
export const HABIT_SCHEDULE_EVERY_MAX = 999n;
export const HABIT_FORMULA_SIZE = 120n;
export const HABIT_SCHEDULE_TEXT_SIZE = 4096n;
export const HABIT_WEEKLY_MONTH_DAYS = 31n;
export const HABIT_WEEKLY_INITIAL_DAYS = 31n;
export const HABIT_WEEKLY_LOAD_DAYS = 31n;
export const HABIT_WEEKLY_MAX_DAYS = 36500n;
export const HABIT_COUNTER_LONG_PRESS_FRAMES = 30n;
export const HABIT_COUNTER_TARGET_MAX = 9999n;
export const HABIT_QUESTION_MAX = 8n;
export const HABIT_QUESTION_TEXT_SIZE = 96n;
export const HABIT_ANSWER_SIZE = 256n;
export const HABIT_ANSWER_TEXT = 1n;
export const HABIT_ANSWER_NUMBER = 2n;
export const HABIT_ANSWER_TIME = 3n;
export const HABIT_ANSWER_YES_NO = 4n;
export const HABIT_ANSWER_TYPE_COUNT = 4n;
export const HABIT_ANSWER_SPAN = 5n;
export const HABIT_DAY_ANSWER_MAX = 16n;
export const HABIT_GOAL_NONE = 0n;
export const HABIT_GOAL_AT_LEAST = 1n;
export const HABIT_GOAL_AT_MOST = 2n;
export const HABIT_GOAL_BETWEEN = 3n;
export const HABIT_GOAL_YES = 4n;
export const HABIT_GOAL_NO = 5n;
export const HABIT_GOAL_ABOVE_AVERAGE = 6n;
export const HABIT_GOAL_BELOW_AVERAGE = 7n;
export const HABIT_DIFFICULTY_MEDIUM = 0n;
export const HABIT_DIFFICULTY_HARD = 1n;
export const HABIT_DIFFICULTY_VERY_HARD = 2n;
export const HABIT_DIFFICULTY_EASY = 3n;
export const HABIT_DIFFICULTY_COUNT = 4n;
export const HABIT_REWARD_MAX = 64n;
export const HABIT_REWARD_ID_SIZE = 64n;
export const HABIT_REWARD_NAME_SIZE = 64n;
export const HABIT_REWARD_PRICE_MAX = 9999n;
export const HABIT_COINS_SPENT = 1n;
export const HABIT_COINS_KEPT = 2n;
export const HABIT_ACTIVITY_MAX = 10n;
export const HABIT_LINKED_ENTRY_MAX = 128n;
export const HABIT_DAY_ENTRY_MAX = 32n;
export const HabitSyncMode = {
    HABIT_SYNC_NONE: 0n,
    HABIT_SYNC_ACTIVITIES: 1n,
} as const;
export type HabitSyncMode = (typeof HabitSyncMode)[keyof typeof HabitSyncMode];
export interface HabitSchedule extends NativeZeroInitialized {
    from: s32;
    repeat: s32;
    every: s32;
    start: s32;
    weekdays: s32;
    month_days: s32;
    last_day: s32;
    week_of_month: s32;
    formula: NativeArray<u8, 120n>;
}
export interface HabitGoal extends NativeZeroInitialized {
    kind: s32;
    low: s32;
    high: s32;
}
export interface HabitQuestion extends NativeZeroInitialized {
    id: s64;
    answer_type: s32;
    text: NativeArray<u8, 96n>;
    goal: HabitGoal;
}
export interface HabitAnswer extends NativeZeroInitialized {
    id: s64;
    answer_type: s32;
    question: NativeArray<u8, 96n>;
    value: NativeArray<u8, 256n>;
}
export interface HabitPurchaseStatistics extends NativeZeroInitialized {
    purchase_count: s64;
    spent_coins: s64;
    week_count: s64;
    month_count: s64;
    last_date: s32;
    next_at: s64;
}
export interface HabitReward extends NativeZeroInitialized {
    id: NativeArray<u8, 64n>;
    name: NativeArray<u8, 64n>;
    price: s32;
    icon: s32;
    statistics: HabitPurchaseStatistics;
}
export interface HabitCoinActivity extends NativeZeroInitialized {
    name: NativeArray<u8, 64n>;
    icon: s32;
    halves: s64;
    local_date: s32;
    at: s64;
    kind: s32;
}
export interface HabitDay extends NativeZeroInitialized {
    day_index: s32;
    completed: s32;
    count: s32;
    session_count: s32;
}
export interface Habit extends NativeZeroInitialized {
    id: NativeArray<u8, 40n>;
    name: NativeArray<u8, 40n>;
    description: NativeArray<u8, 256n>;
    color: Color;
    sync_mode: s32;
    sync_activity: s32;
    counter_enabled: s32;
    counter_target: s32;
    weekdays: s32;
    reminder_hour: s32;
    deactivated: s32;
    icon: s32;
    difficulty: s32;
    custom_coins: boolean;
    coin_halves: s32;
    coins_from: s32;
    schedules: NativeArray<HabitSchedule, 16n>;
    schedule_count: s32;
    questions: NativeArray<HabitQuestion, 8n>;
    question_count: s32;
    span: s32;
    span_goal: HabitGoal;
    running_entry: NativeArray<u8, 64n>;
    running_day: s32;
    running_since: s64;
    days: NativePtr<HabitDay>;
    day_count: s32;
    day_capacity: s32;
}
