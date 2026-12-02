import type { ProgramExport } from "ziran:contracts";
import { nativeZero } from "ziran:contracts";
import * as Sql from "habits_sqlite";
import * as Store from "habits_sql_records";
import * as Inbox from "habits_sync_inbox";
import * as Outbox from "habits_sync_outbox";
import * as Schema from "habits_account_schema";
import * as Records from "habits_records";
import { MatchLiteral, FieldAt } from "std/json_scan";

export const owner = "fixture";
export const collection = "private.inbe.v1.habits";
export function main(): s32 {
    let db: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Open(":memory:", nativeRef(db))) {
        return 1n;
    }
    if (!Sql.Exec(db, Schema.HabitsAccountSchema) || !Inbox.HabitSyncInboxOpen(db)) {
        let cleanup_return_0: s32 = 2n;
        {
            Sql.Close(db);
        }
        return cleanup_return_0;
    }
    if (Outbox.HabitSyncPending(db)) {
        let cleanup_return_1: s32 = 3n;
        {
            Sql.Close(db);
        }
        return cleanup_return_1;
    }
    if ((!Inbox.HabitSyncInboxStage(db, collection, "one", 1795434831n, 0n, "{\"id\":\"one\",\"name\":\"Read\",\"updated_at\":\"2026-11-23T11:53:51Z\",\"future\":7}") || !Inbox.HabitSyncInboxStage(db, "private.inbe.v1.habit-days", "one:20261123", 1795434831n, 0n, "{\"habit_id\":\"one\",\"local_date\":20261123,\"completed\":true,\"count\":1,\"updated_at\":\"2026-11-23T11:53:51Z\"}")) || !Inbox.HabitSyncInboxApply(db, owner, true)) {
        let cleanup_return_2: s32 = 4n;
        {
            Sql.Close(db);
        }
        return cleanup_return_2;
    }
    let snapshot: Store.HabitsSqlSnapshot = nativeZero<Store.HabitsSqlSnapshot>();
    let digest: NativeArray<u8, 65n> = nativeZero<NativeArray<u8, 65n>>();
    let receipt: NativeArray<u8, 65n> = nativeZero<NativeArray<u8, 65n>>();
    if ((((!Store.HabitsSqlRead(db, owner, nativeRef(digest), nativeRef(snapshot)) || snapshot.records.habits.count !== 1n) || nativeAt(snapshot.records.habits, 0n).name !== "Read") || snapshot.records.days.count !== 1n) || Outbox.HabitSyncPending(db)) {
        let cleanup_return_3: s32 = 5n;
        {
            Store.HabitsSqlClear(nativeRef(snapshot));
        }
        {
            Sql.Close(db);
        }
        return cleanup_return_3;
    }
    let rows: NativeArray<Records.HabitsHabitRecord, 1n> = [nativeAt(snapshot.records.habits, 0n)];
    nativeAt(rows, 0n).name = "Read at night";
    let patch: Records.HabitsCommit = { base: snapshot.records.revision, id: "edit-1", records: { revision: "", initialized: true, habits: nativeSlice(rows), days: nativeZero<NativeSlice<Records.HabitsDayRecord>>(), entries: nativeZero<NativeSlice<Records.HabitsEntryRecord>>(), changes: nativeZero<NativeSlice<Records.HabitsChangeRecord>>(), rewards: nativeZero<NativeSlice<Records.HabitsRewardRecord>>(), wallet: nativeZero<NativeSlice<Records.HabitsWalletRecord>>(), settings: nativeZero<NativeSlice<Records.HabitsSettingRecord>>() } };
    if (Store.HabitsSqlCommit(db, owner, patch, 1795434831n, nativeRef(receipt)) !== Records.HabitsStatus.Ok || Store.HabitsSqlCommit(db, owner, patch, 1795434831n, nativeRef(receipt)) !== Records.HabitsStatus.Ok) {
        let cleanup_return_4: s32 = 6n;
        {
            Store.HabitsSqlClear(nativeRef(snapshot));
        }
        {
            Sql.Close(db);
        }
        return cleanup_return_4;
    }
    let uploads: NativeArray<Outbox.HabitUpload, 3n> = nativeZero<NativeArray<Outbox.HabitUpload, 3n>>();
    if (Outbox.HabitSyncUploads(db, owner, nativeSlice(uploads)) !== 1n || nativeAt(uploads, 0n).deleted_at !== 0n) {
        let cleanup_return_5: s32 = 7n;
        {
            Store.HabitsSqlClear(nativeRef(snapshot));
        }
        {
            Sql.Close(db);
        }
        return cleanup_return_5;
    }
    let sequence: s64 = nativeAt(uploads, 0n).sequence;
    {
        let document: string = TextView(nativeAt(uploads, 0n).document);
        if (!MatchLiteral(document, FieldAt(document, 0n, "future"), "7")) {
            let cleanup_return_6: s32 = 8n;
            {
                Store.HabitsSqlClear(nativeRef(snapshot));
            }
            {
                Sql.Close(db);
            }
            return cleanup_return_6;
        }
    }
    if (((!Inbox.HabitSyncInboxStage(db, collection, "one", 1795434831n, 0n, "{\"id\":\"one\",\"name\":\"Same-time peer edit\",\"updated_at\":\"2026-11-23T11:53:51Z\"}") || !Inbox.HabitSyncInboxApply(db, owner, false)) || !Store.HabitsSqlRead(db, owner, nativeRef(digest), nativeRef(snapshot))) || nativeAt(snapshot.records.habits, 0n).name !== "Read at night") {
        let cleanup_return_7: s32 = 9n;
        {
            Store.HabitsSqlClear(nativeRef(snapshot));
        }
        {
            Sql.Close(db);
        }
        return cleanup_return_7;
    }
    nativeSet(rows, 0n, nativeAt(snapshot.records.habits, 0n));
    nativeAt(rows, 0n).name = "Read in the morning";
    patch.id = "edit-2";
    patch.base = snapshot.records.revision;
    if ((Store.HabitsSqlCommit(db, owner, patch, 1795434832n, nativeRef(receipt)) !== Records.HabitsStatus.Ok || !Outbox.HabitSyncAcknowledge(db, sequence)) || !Outbox.HabitSyncPending(db)) {
        let cleanup_return_8: s32 = 10n;
        {
            Store.HabitsSqlClear(nativeRef(snapshot));
        }
        {
            Sql.Close(db);
        }
        return cleanup_return_8;
    }
    if (((!Inbox.HabitSyncInboxStage(db, collection, "one", 1795434831n, 1795434831n, "") || !Inbox.HabitSyncInboxApply(db, owner, false)) || !Store.HabitsSqlRead(db, owner, nativeRef(digest), nativeRef(snapshot))) || nativeAt(snapshot.records.habits, 0n).deleted_at !== 0n) {
        let cleanup_return_9: s32 = 11n;
        {
            Store.HabitsSqlClear(nativeRef(snapshot));
        }
        {
            Sql.Close(db);
        }
        return cleanup_return_9;
    }
    let updated: s64 = nativeAt(snapshot.records.habits, 0n).updated_at;
    if (((!Inbox.HabitSyncInboxStage(db, collection, "one", updated, updated, "") || !Inbox.HabitSyncInboxApply(db, owner, false)) || !Store.HabitsSqlRead(db, owner, nativeRef(digest), nativeRef(snapshot))) || nativeAt(snapshot.records.habits, 0n).deleted_at === 0n) {
        let cleanup_return_10: s32 = 12n;
        {
            Store.HabitsSqlClear(nativeRef(snapshot));
        }
        {
            Sql.Close(db);
        }
        return cleanup_return_10;
    }
    if (Outbox.HabitSyncUploads(db, owner, nativeSlice(uploads)) !== 1n || TextView(nativeAt(uploads, 0n).collection) !== "") {
        let cleanup_return_11: s32 = 13n;
        {
            Store.HabitsSqlClear(nativeRef(snapshot));
        }
        {
            Sql.Close(db);
        }
        return cleanup_return_11;
    }
    if ((((!Outbox.HabitSyncAcknowledge(db, nativeAt(uploads, 0n).sequence) || !Inbox.HabitSyncInboxStage(db, collection, "two", updated, 0n, "{\"id\":\"two\",\"name\":\"Walk\",\"updated_at\":\"2026-11-23T11:53:51Z\"}")) || !Inbox.HabitSyncInboxApply(db, owner, false)) || !Store.HabitsSqlRead(db, owner, nativeRef(digest), nativeRef(snapshot))) || s64(snapshot.records.habits.count) !== 2n) {
        let cleanup_return_12: s32 = 14n;
        {
            Store.HabitsSqlClear(nativeRef(snapshot));
        }
        {
            Sql.Close(db);
        }
        return cleanup_return_12;
    }
    nativeSet(rows, 0n, nativeAt(snapshot.records.habits, 1n));
    nativeAt(rows, 0n).deleted_at = updated + 1n;
    patch.id = "delete-2";
    patch.base = snapshot.records.revision;
    if ((((Store.HabitsSqlCommit(db, owner, patch, updated + 1n, nativeRef(receipt), true) !== Records.HabitsStatus.Ok || Outbox.HabitSyncUploads(db, owner, nativeSlice(uploads)) !== 1n) || TextView(nativeAt(uploads, 0n).id) !== "two") || nativeAt(uploads, 0n).deleted_at !== updated + 1n) || TextView(nativeAt(uploads, 0n).document) !== "") {
        let cleanup_return_13: s32 = 15n;
        {
            Store.HabitsSqlClear(nativeRef(snapshot));
        }
        {
            Sql.Close(db);
        }
        return cleanup_return_13;
    }
    let cleanup_return_14: s32 = 0n;
    {
        Store.HabitsSqlClear(nativeRef(snapshot));
    }
    {
        Sql.Close(db);
    }
    return cleanup_return_14;
}
export declare const mainExport: ProgramExport<typeof main, "main">;
