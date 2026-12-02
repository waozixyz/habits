import type { ProgramExport } from "ziran:contracts";
import { nativeZero } from "ziran:contracts";
import * as Records from "habits_records";
import * as Wire from "habits_endpoints";
import * as Hours from "hourly_activity";
import { Vec } from "std/vec";

export function Answer(): s32 {
    let days: NativeArray<Records.HabitsDayRecord, 4n> = [{ habit_id: "a", local_date: 20261101n, completed: true, count: 0n, session_count: 0n, updated_at: 0n, completion_minute: 1n }, { habit_id: "a", local_date: 20261102n, completed: true, count: 0n, session_count: 0n, updated_at: 0n, completion_minute: 0n }, { habit_id: "a", local_date: 20261103n, completed: false, count: 0n, session_count: 0n, updated_at: 0n, completion_minute: 61n }, { habit_id: "a", local_date: 20261031n, completed: true, count: 0n, session_count: 0n, updated_at: 0n, completion_minute: 61n }];
    let entries: NativeArray<Records.HabitsEntryRecord, 5n> = [{ id: "first", habit_id: "a", local_date: 20261130n, started_at: 0n, ended_at: 1n, start_minute: 1440n, answers: nativeZero<NativeSlice<Records.HabitsAnswerRecord>>(), updated_at: 0n, deleted_at: 0n }, { id: "second", habit_id: "a", local_date: 20261130n, started_at: 0n, ended_at: 1n, start_minute: 1381n, answers: nativeZero<NativeSlice<Records.HabitsAnswerRecord>>(), updated_at: 0n, deleted_at: 0n }, { id: "open", habit_id: "a", local_date: 20261130n, started_at: 0n, ended_at: 0n, start_minute: 61n, answers: nativeZero<NativeSlice<Records.HabitsAnswerRecord>>(), updated_at: 0n, deleted_at: 0n }, { id: "deleted", habit_id: "a", local_date: 20261130n, started_at: 0n, ended_at: 1n, start_minute: 61n, answers: nativeZero<NativeSlice<Records.HabitsAnswerRecord>>(), updated_at: 0n, deleted_at: 2n }, { id: "other", habit_id: "b", local_date: 20261130n, started_at: 0n, ended_at: 1n, start_minute: 61n, answers: nativeZero<NativeSlice<Records.HabitsAnswerRecord>>(), updated_at: 0n, deleted_at: 0n }];
    let json: Vec<u8> = nativeZero<Vec<u8>>();
    let records: Records.HabitsRecords = { revision: "r", initialized: false, habits: nativeZero<NativeSlice<Records.HabitsHabitRecord>>(), days: nativeSlice(days), entries: nativeSlice(entries), changes: nativeZero<NativeSlice<Records.HabitsChangeRecord>>(), rewards: nativeZero<NativeSlice<Records.HabitsRewardRecord>>(), wallet: nativeZero<NativeSlice<Records.HabitsWalletRecord>>(), settings: nativeZero<NativeSlice<Records.HabitsSettingRecord>>() };
    if (!Wire.HabitsEncodeRecords(records, nativeRef(json))) {
        let cleanup_return_0: s32 = 1n;
        VecFree(json);
        return cleanup_return_0;
    }
    let storage: Wire.HabitsWireStorage = nativeZero<Wire.HabitsWireStorage>();
    let decoded: Records.HabitsRecords = nativeZero<Records.HabitsRecords>();
    if (!Wire.HabitsDecodeRecords(TextView(VecSlice(json, 0n, json.count)), nativeRef(storage), nativeRef(decoded))) {
        let cleanup_return_1: s32 = 2n;
        Wire.HabitsResetWireStorage(nativeRef(storage));
        VecFree(json);
        return cleanup_return_1;
    }
    if (nativeAt(decoded.days, 1n).completion_minute !== 0n || nativeAt(decoded.entries, 0n).start_minute !== 1440n) {
        let cleanup_return_2: s32 = 3n;
        Wire.HabitsResetWireStorage(nativeRef(storage));
        VecFree(json);
        return cleanup_return_2;
    }
    let activity: Hours.HabitHourlyActivity = nativeZero<Hours.HabitHourlyActivity>();
    Hours.CollectHabitHours(nativeRef(activity), decoded, "a", 20261101n, 20261130n);
    if (activity.total !== 3n || activity.highest !== 2n) {
        let cleanup_return_3: s32 = 4n;
        Wire.HabitsResetWireStorage(nativeRef(storage));
        VecFree(json);
        return cleanup_return_3;
    }
    if ((nativeAt(activity.counts, 0n) !== 1n || nativeAt(activity.counts, 1n) !== 0n) || nativeAt(activity.counts, 23n) !== 2n) {
        let cleanup_return_4: s32 = 5n;
        Wire.HabitsResetWireStorage(nativeRef(storage));
        VecFree(json);
        return cleanup_return_4;
    }
    Hours.CollectHabitHours(nativeRef(activity), decoded, "b", 20261101n, 20261130n);
    if ((s32(activity.total) !== 4n || s32(activity.highest) !== 2n) || nativeAt(activity.counts, 1n) !== 1n) {
        let cleanup_return_5: s32 = 6n;
        Wire.HabitsResetWireStorage(nativeRef(storage));
        VecFree(json);
        return cleanup_return_5;
    }
    let cleanup_return_6: s32 = 42n;
    Wire.HabitsResetWireStorage(nativeRef(storage));
    VecFree(json);
    return cleanup_return_6;
}
export declare const AnswerExport: ProgramExport<typeof Answer, "Answer">;
