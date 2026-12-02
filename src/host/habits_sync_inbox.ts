import { nativeZero } from "ziran:contracts";
import * as Sql from "habits_sqlite";
import * as Merge from "habit_sync_apply";
import { Vec } from "std/vec";
import { Append } from "std/format";

const StageSQL = `INSERT INTO habits_inbox(collection,id,updated,deleted,document)
SELECT ?1,?2,?3,?4,?5 WHERE ?4>0 OR
    CASE WHEN ?1='private.inbe.v1.habit-days' THEN json_extract(?5,'$.habit_id') || ':' || json_extract(?5,'$.local_date')
         ELSE json_extract(?5,'$.id') END=?2
ON CONFLICT(collection,id) DO UPDATE SET updated=excluded.updated,deleted=excluded.deleted,document=excluded.document
`;
const HabitsBatchSQL = `SELECT CASE WHEN count(*)>0 THEN json_object('changes',json_object('habits',json_group_array(json(document)))) END
FROM (SELECT document FROM habits_inbox WHERE collection='private.inbe.v1.habits' AND deleted=0 ORDER BY rowid)
`;
const CopyRowsSQL = `INSERT INTO sync_record_copies(collection,id,json)
SELECT collection,id,document FROM habits_inbox WHERE deleted=0
ON CONFLICT(collection,id) DO UPDATE SET json=excluded.json
`;
export function HabitSyncInboxOpen(db: NativePtr<void>): boolean {
    return Sql.Exec(db, "CREATE TEMP TABLE IF NOT EXISTS habits_inbox(collection TEXT, id TEXT, updated INTEGER, deleted INTEGER, document TEXT, UNIQUE(collection,id))");
}
export function HabitSyncInboxClear(db: NativePtr<void>): boolean {
    return Sql.Exec(db, "DELETE FROM habits_inbox");
}
export function HabitSyncInboxStage(db: NativePtr<void>, collection: string, id: string, updated: s64, deleted: s64, document: string): boolean {
    let table: string = Merge.HabitSyncTable(collection);
    if (table === "") {
        return false;
    }
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, StageSQL, nativeRef(statement))) {
        return false;
    }
    let cleanup_return_0: boolean = Sql.BindText(statement, 1n, collection) && Sql.BindText(statement, 2n, id) && Sql.BindInt(statement, 3n, updated) === Sql.OK && Sql.BindInt(statement, 4n, deleted) === Sql.OK && Sql.BindText(statement, 5n, document) && Sql.Step(statement) === Sql.DONE && Sql.Changes(db) === 1n;
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_0;
}
export function HabitSyncInboxApply(db: NativePtr<void>, owner: string, refill: boolean): boolean {
    if (!ApplyRows(db, owner)) {
        return false;
    }
    let habit_rows: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, HabitsBatchSQL, nativeRef(habit_rows))) {
        return false;
    }
    if (Sql.Step(habit_rows) !== Sql.ROW) {
        let cleanup_return_0: boolean = false;
        {
            Sql.Finalize(habit_rows);
        }
        return cleanup_return_0;
    }
    let response: string = Sql.Column(habit_rows, 0n);
    if (response !== "" && ((!Merge.HabitSyncReconcile(db, owner, response) || !Merge.HabitSyncApplyHabits(db, owner, response)) || refill && !Merge.HabitSyncFillMissing(db, owner, response))) {
        let cleanup_return_1: boolean = false;
        {
            Sql.Finalize(habit_rows);
        }
        return cleanup_return_1;
    }
    let cleanup_return_2: boolean = Merge.HabitSyncMergeDuplicateNames(db, owner) && Sql.Exec(db, CopyRowsSQL) && HabitSyncInboxClear(db);
    {
        Sql.Finalize(habit_rows);
    }
    return cleanup_return_2;
}
function ApplyRows(db: NativePtr<void>, owner: string): boolean {
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, "SELECT collection,id,updated,deleted,document FROM habits_inbox ORDER BY rowid", nativeRef(statement))) {
        return false;
    }
    let result: s32 = Sql.Step(statement);
    while (result === Sql.ROW) {
        let table: string = Merge.HabitSyncTable(Sql.Column(statement, 0n));
        let deleted: s64 = Sql.Int(statement, 3n);
        if (deleted > 0n) {
            let updated: s64 = Sql.Int(statement, 2n);
            if (!Merge.HabitSyncDelete(db, owner, table, Sql.Column(statement, 1n), deleted, updated)) {
                let cleanup_return_0: boolean = false;
                {
                    Sql.Finalize(statement);
                }
                return cleanup_return_0;
            }
        } else if (table !== "habits") {
            let response: Vec<u8> = nativeZero<Vec<u8>>();
            Append(nativeRef(response), "{\"changes\":{\"");
            Append(nativeRef(response), table);
            Append(nativeRef(response), "\":[");
            Append(nativeRef(response), Sql.Column(statement, 4n));
            Append(nativeRef(response), "]}}");
            if (!Merge.HabitSyncApplyRows(db, owner, table, TextView(VecSlice(response, 0n, response.count)))) {
                let cleanup_return_1: boolean = false;
                {
                    VecFree(response);
                }
                {
                    Sql.Finalize(statement);
                }
                return cleanup_return_1;
            }
            {
                VecFree(response);
            }
        }
        result = Sql.Step(statement);
    }
    let cleanup_return_2: boolean = result === Sql.DONE;
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_2;
}
