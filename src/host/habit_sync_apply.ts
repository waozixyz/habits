import { nativeZero } from "ziran:contracts";
import * as Sql from "habits_sqlite";
import * as Queries from "habit_sync_sql";
import { CopyCString } from "std/c_string";
import { TextUntilNul } from "std/text_buffer";
import { Vec } from "std/vec";
import { Append } from "std/format";

interface HabitName extends NativeZeroInitialized {
    id: NativeArray<u8, 64n>;
    name: NativeArray<u8, 64n>;
    merged: boolean;
}
export function HabitSyncTable(collection: string): string {
    if (collection === "private.inbe.v1.habits") {
        return "habits";
    }
    if (collection === "private.inbe.v1.habit-days") {
        return "habit_days";
    }
    if (collection === "private.inbe.v1.habit-entries") {
        return "habit_entries";
    }
    if (collection === "private.inbe.v1.habit-changes") {
        return "habit_changes";
    }
    if (collection === "private.inbe.v1.habit-rewards") {
        return "habit_rewards";
    }
    if (collection === "private.inbe.v1.habit-coins") {
        return "habit_coins";
    }
    return "";
}
export function HabitSyncReconcile(db: NativePtr<void>, owner: string, response: string): boolean {
    return Sql.Exec(db, "DELETE FROM sync_remote_habit_map") && Apply(db, owner, Queries.SyncRemoteHabitMapSQL, response) && Sql.Exec(db, Queries.MergeRemoteHabitDaysSQL) && Sql.Exec(db, Queries.InsertRemoteHabitDaysSQL) && Sql.Exec(db, Queries.FinishRemoteHabitIDsSQL) && Sql.Exec(db, "DELETE FROM sync_remote_habit_map");
}
export function HabitSyncApplyHabits(db: NativePtr<void>, owner: string, response: string): boolean {
    return Apply(db, owner, Queries.SyncHabitsSQL, response) && Apply(db, owner, Queries.SyncHabitCoinsFromSQL, response) && Sql.Exec(db, Queries.SyncHabitCoinsFromTodaySQL);
}
export function HabitSyncApplyRows(db: NativePtr<void>, owner: string, table: string, response: string): boolean {
    if (table === "habits") {
        return HabitSyncApplyHabits(db, owner, response);
    }
    if (table === "habit_days") {
        return Apply(db, owner, Queries.SyncHabitDaysSQL, response);
    }
    if (table === "habit_entries") {
        return Apply(db, owner, Queries.SyncHabitEntriesSQL, response);
    }
    if (table === "habit_changes") {
        return Apply(db, owner, Queries.SyncHabitChangesSQL, response);
    }
    if (table === "habit_rewards") {
        return Apply(db, owner, Queries.SyncHabitRewardsSQL, response);
    }
    if (table === "habit_coins") {
        return Apply(db, owner, Queries.SyncHabitCoinsSQL, response);
    }
    return false;
}
export function HabitSyncFillMissing(db: NativePtr<void>, owner: string, response: string): boolean {
    return Apply(db, owner, Queries.SyncHabitsFillMissingSQL, response);
}
export function HabitSyncDelete(db: NativePtr<void>, owner: string, table: string, id: string, deleted: s64, updated: s64): boolean {
    if (table === "habit_days") {
        return true;
    }
    if (table !== "habits" && table !== "habit_entries" && table !== "habit_changes" && table !== "habit_rewards" && table !== "habit_coins") {
        return false;
    }
    let sql: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(sql), "UPDATE ");
    Append(nativeRef(sql), table);
    Append(nativeRef(sql), " SET deleted_at=?3,updated_at=?4 WHERE user_id=?1 AND id=?2 AND deleted_at=0 AND updated_at<=?4");
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, TextView(VecSlice(sql, 0n, sql.count)), nativeRef(statement))) {
        let cleanup_return_0: boolean = false;
        {
            VecFree(sql);
        }
        return cleanup_return_0;
    }
    let cleanup_return_1: boolean = Sql.BindText(statement, 1n, owner) && Sql.BindText(statement, 2n, id) && Sql.BindInt(statement, 3n, deleted) === Sql.OK && Sql.BindInt(statement, 4n, updated) === Sql.OK && Sql.Step(statement) === Sql.DONE;
    {
        Sql.Finalize(statement);
    }
    {
        VecFree(sql);
    }
    return cleanup_return_1;
}
export function HabitSyncMergeInto(db: NativePtr<void>, keeper: string, duplicate: string): boolean {
    if ((keeper === "" || duplicate === "") || keeper === duplicate) {
        return true;
    }
    for (const statement of Queries.storage_merge_habit_entries_sqls) {
        if (!MergePair(db, statement, keeper, duplicate)) {
            return false;
        }
    }
    for (const statement of Queries.storage_merge_habit_into_sqls) {
        if (!MergePair(db, statement, keeper, duplicate)) {
            return false;
        }
    }
    return true;
}
export function HabitSyncMergeDuplicateNames(db: NativePtr<void>, owner: string): boolean {
    let rows: NativeArray<HabitName, 64n> = nativeZero<NativeArray<HabitName, 64n>>();
    let count: s32 = ReadNames(db, owner, nativeSlice(rows));
    if (count < 0n) {
        return false;
    }
    {
        let range_first_5: s32 = s32(0n);
        let range_last_5: s32 = count - 1n;
        let index: s32 = range_first_5;
        while (index <= range_last_5) {
            let name: string = TextUntilNul(nativeSlice(nativeAt(rows, index).name));
            if (nativeAt(rows, index).merged || name === "") {
                if (index === range_last_5) {
                    break;
                }
                index += 1n;
                continue;
            }
            {
                let range_first_10: s32 = index + 1n;
                let range_last_10: s32 = count - 1n;
                let candidate: s32 = range_first_10;
                while (candidate <= range_last_10) {
                    if (nativeAt(rows, candidate).merged || !SameName(name, TextUntilNul(nativeSlice(nativeAt(rows, candidate).name)))) {
                        if (candidate === range_last_10) {
                            break;
                        }
                        candidate += 1n;
                        continue;
                    }
                    if (!HabitSyncMergeInto(db, TextUntilNul(nativeSlice(nativeAt(rows, index).id)), TextUntilNul(nativeSlice(nativeAt(rows, candidate).id)))) {
                        return false;
                    }
                    nativeAt(rows, candidate).merged = true;
                    if (candidate === range_last_10) {
                        break;
                    }
                    candidate += 1n;
                }
            }
            if (index === range_last_5) {
                break;
            }
            index += 1n;
        }
    }
    return true;
}
function ReadNames(db: NativePtr<void>, owner: string, rows: NativeSlice<HabitName>): s32 {
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, "SELECT id,name FROM habits WHERE user_id=?1 AND deleted_at=0 ORDER BY sort_order,id", nativeRef(statement))) {
        return -1n;
    }
    if (!Sql.BindText(statement, 1n, owner)) {
        let cleanup_return_0: s32 = -1n;
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_0;
    }
    let count: s32 = 0n;
    while (s64(count) < rows.count && Sql.Step(statement) === Sql.ROW) {
        CopyCString(Sql.Column(statement, 0n), nativeSlice(nativeAt(rows, count).id));
        CopyCString(Sql.Column(statement, 1n), nativeSlice(nativeAt(rows, count).name));
        count += 1n;
    }
    let cleanup_return_1: s32 = count;
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_1;
}
function LowerAscii(byte: u8): u8 {
    return byte >= 65n && byte <= 90n ? byte + 32n : byte;
}
function SameName(first: string, second: string): boolean {
    if (first.count !== second.count) {
        return false;
    }
    for (let index: s64 = 0n; index < first.count; index += 1n) {
        let byte: u8 = nativeAt(first, index);
        if (LowerAscii(byte) !== LowerAscii(nativeAt(second, index))) {
            return false;
        }
    }
    return true;
}
function Apply(db: NativePtr<void>, owner: string, query: string, response: string): boolean {
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, query, nativeRef(statement))) {
        return false;
    }
    let cleanup_return_0: boolean = Sql.BindText(statement, 1n, response) && (Sql.ParameterCount(statement) < 2n || Sql.BindText(statement, 2n, owner)) && Sql.Step(statement) === Sql.DONE;
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_0;
}
function MergePair(db: NativePtr<void>, query: string, keeper: string, duplicate: string): boolean {
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, query, nativeRef(statement))) {
        return false;
    }
    let cleanup_return_0: boolean = Sql.BindText(statement, 1n, keeper) && Sql.BindText(statement, 2n, duplicate) && Sql.Step(statement) === Sql.DONE;
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_0;
}
