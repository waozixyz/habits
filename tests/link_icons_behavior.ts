import type { ProgramExport } from "ziran:contracts";
import { nativeZero } from "ziran:contracts";
import * as Frames from "frames";
import * as Icons from "habit_icons";
import * as Records from "habits_records";

export let rows: NativeArray<Records.HabitsHabitRecord, 7n> = [{ id: "meditation", name: "Meditation", description: "", color_r: 0n, color_g: 0n, color_b: 0n, sort_order: 0n, sync_mode: 0n, sync_activity: 11n, counter_enabled: false, counter_target: 0n, weekdays: 0n, reminder_hour: 0n, deactivated: false, icon: 0n, difficulty: 0n, custom_coins: false, coin_halves: 0n, coins_from: 0n, schedules: nativeZero<NativeSlice<Records.HabitsScheduleRecord>>(), questions: nativeZero<NativeSlice<Records.HabitsQuestionRecord>>(), span: false, span_goal: { kind: 0n, low: 0n, high: 0n }, updated_at: 0n, deleted_at: 0n }, { id: "breathing", name: "Breathing", description: "", color_r: 0n, color_g: 0n, color_b: 0n, sort_order: 0n, sync_mode: 0n, sync_activity: 1n, counter_enabled: false, counter_target: 0n, weekdays: 0n, reminder_hour: 0n, deactivated: false, icon: 0n, difficulty: 0n, custom_coins: false, coin_halves: 0n, coins_from: 0n, schedules: nativeZero<NativeSlice<Records.HabitsScheduleRecord>>(), questions: nativeZero<NativeSlice<Records.HabitsQuestionRecord>>(), span: false, span_goal: { kind: 0n, low: 0n, high: 0n }, updated_at: 0n, deleted_at: 0n }, { id: "yoga", name: "Yoga", description: "", color_r: 0n, color_g: 0n, color_b: 0n, sort_order: 0n, sync_mode: 0n, sync_activity: 16777237n, counter_enabled: false, counter_target: 0n, weekdays: 0n, reminder_hour: 0n, deactivated: false, icon: 0n, difficulty: 0n, custom_coins: false, coin_halves: 0n, coins_from: 0n, schedules: nativeZero<NativeSlice<Records.HabitsScheduleRecord>>(), questions: nativeZero<NativeSlice<Records.HabitsQuestionRecord>>(), span: false, span_goal: { kind: 0n, low: 0n, high: 0n }, updated_at: 0n, deleted_at: 0n }, { id: "tai_chi", name: "Tai Chi", description: "", color_r: 0n, color_g: 0n, color_b: 0n, sort_order: 0n, sync_mode: 0n, sync_activity: 16777233n, counter_enabled: false, counter_target: 0n, weekdays: 0n, reminder_hour: 0n, deactivated: false, icon: 0n, difficulty: 0n, custom_coins: false, coin_halves: 0n, coins_from: 0n, schedules: nativeZero<NativeSlice<Records.HabitsScheduleRecord>>(), questions: nativeZero<NativeSlice<Records.HabitsQuestionRecord>>(), span: false, span_goal: { kind: 0n, low: 0n, high: 0n }, updated_at: 0n, deleted_at: 0n }, { id: "diary", name: "Diary", description: "", color_r: 0n, color_g: 0n, color_b: 0n, sort_order: 0n, sync_mode: 0n, sync_activity: 16777216n, counter_enabled: false, counter_target: 0n, weekdays: 0n, reminder_hour: 0n, deactivated: false, icon: 0n, difficulty: 0n, custom_coins: false, coin_halves: 0n, coins_from: 0n, schedules: nativeZero<NativeSlice<Records.HabitsScheduleRecord>>(), questions: nativeZero<NativeSlice<Records.HabitsQuestionRecord>>(), span: false, span_goal: { kind: 0n, low: 0n, high: 0n }, updated_at: 0n, deleted_at: 0n }, { id: "letter", name: "Letter", description: "", color_r: 0n, color_g: 0n, color_b: 0n, sort_order: 0n, sync_mode: 0n, sync_activity: 11n, counter_enabled: false, counter_target: 0n, weekdays: 0n, reminder_hour: 0n, deactivated: false, icon: Icons.HABIT_ICON_LETTER, difficulty: 0n, custom_coins: false, coin_halves: 0n, coins_from: 0n, schedules: nativeZero<NativeSlice<Records.HabitsScheduleRecord>>(), questions: nativeZero<NativeSlice<Records.HabitsQuestionRecord>>(), span: false, span_goal: { kind: 0n, low: 0n, high: 0n }, updated_at: 0n, deleted_at: 0n }, { id: "custom", name: "Custom", description: "", color_r: 0n, color_g: 0n, color_b: 0n, sort_order: 0n, sync_mode: 0n, sync_activity: 11n, counter_enabled: false, counter_target: 0n, weekdays: 0n, reminder_hour: 0n, deactivated: false, icon: Icons.HABIT_ICON_QUILL_PEN, difficulty: 0n, custom_coins: false, coin_halves: 0n, coins_from: 0n, schedules: nativeZero<NativeSlice<Records.HabitsScheduleRecord>>(), questions: nativeZero<NativeSlice<Records.HabitsQuestionRecord>>(), span: false, span_goal: { kind: 0n, low: 0n, high: 0n }, updated_at: 0n, deleted_at: 0n }];
export function ReadRecords(context: NativePtr<void>, output: NativeRef<Records.HabitsRecords>): Records.HabitsStatus {
    void context;
    nativeSet(output, { revision: "", initialized: true, habits: nativeSlice(rows), days: nativeZero<NativeSlice<Records.HabitsDayRecord>>(), entries: nativeZero<NativeSlice<Records.HabitsEntryRecord>>(), changes: nativeZero<NativeSlice<Records.HabitsChangeRecord>>(), rewards: nativeZero<NativeSlice<Records.HabitsRewardRecord>>(), wallet: nativeZero<NativeSlice<Records.HabitsWalletRecord>>(), settings: nativeZero<NativeSlice<Records.HabitsSettingRecord>>() });
    return Records.HabitsStatus.Ok;
}
export function Answer(): s32 {
    Frames.SetHost({ records: { context: null, read: ReadRecords, commit: null }, links: nativeZero<Records.HabitsLinkStore>(), context: null, account: null, entity: null, sync: null });
    Frames.Load();
    if (s64(Frames.habit_count) !== rows.count) {
        return 1n;
    }
    if (Frames.ReadListRow(0n).icon !== Icons.HABIT_ICON_LOTUS) {
        return 2n;
    }
    if (Frames.ReadListRow(1n).icon !== Icons.HABIT_ICON_LUNGS) {
        return 3n;
    }
    if (Frames.ReadListRow(2n).icon !== Icons.HABIT_ICON_YOGA) {
        return 4n;
    }
    if (Frames.ReadListRow(3n).icon !== Icons.HABIT_ICON_YIN_YANG) {
        return 5n;
    }
    if (Frames.ReadListRow(4n).icon !== Icons.HABIT_ICON_QUILL_PEN) {
        return 6n;
    }
    if (Frames.ReadListRow(5n).icon !== Icons.HABIT_ICON_LETTER) {
        return 7n;
    }
    if (Frames.ReadListRow(6n).icon !== Icons.HABIT_ICON_QUILL_PEN) {
        return 8n;
    }
    return 42n;
}
export declare const AnswerExport: ProgramExport<typeof Answer, "Answer">;
