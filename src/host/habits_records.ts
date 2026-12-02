export const HABITS_WALLET_SPENT = 1n;
export const HABITS_WALLET_KEPT = 2n;
export const HABITS_WALLET_DAILY = 3n;
export const HABITS_ENTITY_COINS = 1n;
export const HABITS_ENTITY_REWARD = 2n;
export const HABITS_LINK_PRACTICE = 1n;
export const HABITS_LINK_DIARY = 2n;
export const HABITS_SYNC_STATUS = 0n;
export const HABITS_SYNC_REQUEST = 1n;
export enum HabitsStatus {
    Failed,
    Ok,
    Missing,
    Unavailable,
    Conflict,
    Invalid
}
export interface HabitsGoalRecord extends NativeZeroInitialized {
    kind: s32;
    low: s32;
    high: s32;
}
export interface HabitsScheduleRecord extends NativeZeroInitialized {
    from: s32;
    repeat: s32;
    every: s32;
    start: s32;
    weekdays: s32;
    month_days: s32;
    last_day: s32;
    week_of_month: s32;
    formula: string;
}
export interface HabitsQuestionRecord extends NativeZeroInitialized {
    id: s64;
    answer_type: s32;
    text: string;
    goal: HabitsGoalRecord;
}
export interface HabitsAnswerRecord extends NativeZeroInitialized {
    id: s64;
    answer_type: s32;
    question: string;
    value: string;
}
export interface HabitsHabitRecord extends NativeZeroInitialized {
    id: string;
    name: string;
    description: string;
    color_r: s32;
    color_g: s32;
    color_b: s32;
    sort_order: s32;
    sync_mode: s32;
    sync_activity: s32;
    counter_enabled: boolean;
    counter_target: s32;
    weekdays: s32;
    reminder_hour: s32;
    deactivated: boolean;
    icon: s32;
    difficulty: s32;
    custom_coins: boolean;
    coin_halves: s32;
    coins_from: s32;
    schedules: NativeSlice<HabitsScheduleRecord>;
    questions: NativeSlice<HabitsQuestionRecord>;
    span: boolean;
    span_goal: HabitsGoalRecord;
    updated_at: s64;
    deleted_at: s64;
}
export interface HabitsDayRecord extends NativeZeroInitialized {
    habit_id: string;
    local_date: s32;
    completed: boolean;
    count: s32;
    session_count: s32;
    updated_at: s64;
    completion_minute: s32;
}
export interface HabitsEntryRecord extends NativeZeroInitialized {
    id: string;
    habit_id: string;
    local_date: s32;
    started_at: s64;
    ended_at: s64;
    start_minute: s32;
    answers: NativeSlice<HabitsAnswerRecord>;
    updated_at: s64;
    deleted_at: s64;
}
export interface HabitsChangeRecord extends NativeZeroInitialized {
    id: string;
    habit_id: string;
    changed_at: s64;
    kind: s32;
    question: s64;
    question_text: string;
    old_value: string;
    new_value: string;
    updated_at: s64;
    deleted_at: s64;
}
export interface HabitsRewardRecord extends NativeZeroInitialized {
    id: string;
    name: string;
    price: s32;
    icon: s32;
    updated_at: s64;
    deleted_at: s64;
}
export interface HabitsWalletRecord extends NativeZeroInitialized {
    id: string;
    kind: s32;
    reward_id: string;
    name: string;
    coins: s64;
    at: s64;
    local_date: s32;
    updated_at: s64;
    deleted_at: s64;
}
export interface HabitsSettingRecord extends NativeZeroInitialized {
    key: string;
    value: string;
    updated_at: s64;
}
export interface HabitsRecords extends NativeZeroInitialized {
    revision: string;
    initialized: boolean;
    habits: NativeSlice<HabitsHabitRecord>;
    days: NativeSlice<HabitsDayRecord>;
    entries: NativeSlice<HabitsEntryRecord>;
    changes: NativeSlice<HabitsChangeRecord>;
    rewards: NativeSlice<HabitsRewardRecord>;
    wallet: NativeSlice<HabitsWalletRecord>;
    settings: NativeSlice<HabitsSettingRecord>;
}
export interface HabitsCommit extends NativeZeroInitialized {
    base: string;
    id: string;
    records: HabitsRecords;
}
export type HabitsRecordsRead = (context: NativePtr<void>, output: NativeRef<HabitsRecords>) => HabitsStatus;
export type HabitsRecordsCommit = (context: NativePtr<void>, change: HabitsCommit, output: NativeRef<string>) => HabitsStatus;
export interface HabitsRecordStore extends NativeZeroInitialized {
    context: NativePtr<void>;
    read: NativeNullableProcedure<HabitsRecordsRead>;
    commit: NativeNullableProcedure<HabitsRecordsCommit>;
}
export interface HabitsAccount extends NativeZeroInitialized {
    id: string;
    name: string;
}
export interface HabitsEntityEvent extends NativeZeroInitialized {
    id: string;
    kind: s32;
    habit_id: string;
    reward_id: string;
    halves: s64;
    local_date: s32;
    at: s64;
}
export interface HabitsLinkTarget extends NativeZeroInitialized {
    source: s32;
    id: string;
    activity: s32;
    mask: s32;
    name: string;
    name_key: string;
    icon: s32;
}
export interface HabitsLinkDetails extends NativeZeroInitialized {
    version: s32;
    duration_seconds: s32;
    repetitions: s32;
    start_seconds: s32;
    end_seconds: s32;
    cycles: s32;
    item: string;
    title: string;
}
export interface HabitsLinkDay extends NativeZeroInitialized {
    source: s32;
    id: string;
    activity: s32;
    local_date: s32;
    started_at: s64;
    updated_at: s64;
    mood: s32;
    rounds: NativeSlice<s32>;
    details: HabitsLinkDetails;
}
export interface HabitsLinks extends NativeZeroInitialized {
    revision: string;
    targets: NativeSlice<HabitsLinkTarget>;
    days: NativeSlice<HabitsLinkDay>;
}
export interface HabitsLinkEdit extends NativeZeroInitialized {
    base: string;
    id: string;
    session_id: string;
    rounds: NativeSlice<s32>;
    deleted: boolean;
}
export interface HabitsLinkOpen extends NativeZeroInitialized {
    source: s32;
    id: string;
    local_date: s32;
}
export type HabitsLinksOpen = (context: NativePtr<void>, link: HabitsLinkOpen) => HabitsStatus;
export type HabitsLinksRead = (context: NativePtr<void>, output: NativeRef<HabitsLinks>) => HabitsStatus;
export type HabitsLinksEdit = (context: NativePtr<void>, change: HabitsLinkEdit, output: NativeRef<string>) => HabitsStatus;
export interface HabitsLinkStore extends NativeZeroInitialized {
    context: NativePtr<void>;
    read: NativeNullableProcedure<HabitsLinksRead>;
    edit: NativeNullableProcedure<HabitsLinksEdit>;
    open: NativeNullableProcedure<HabitsLinksOpen>;
}
export interface HabitsSyncState extends NativeZeroInitialized {
    pending: boolean;
    revision: string;
}
export type HabitsAccountRead = (context: NativePtr<void>, output: NativeRef<HabitsAccount>) => HabitsStatus;
export type HabitsEntityPublish = (context: NativePtr<void>, events: NativeSlice<HabitsEntityEvent>) => HabitsStatus;
export type HabitsSync = (context: NativePtr<void>, operation: s32, output: NativeRef<HabitsSyncState>) => HabitsStatus;
export interface HabitsHost extends NativeZeroInitialized {
    records: HabitsRecordStore;
    links: HabitsLinkStore;
    context: NativePtr<void>;
    account: NativeNullableProcedure<HabitsAccountRead>;
    entity: NativeNullableProcedure<HabitsEntityPublish>;
    sync: NativeNullableProcedure<HabitsSync>;
}
