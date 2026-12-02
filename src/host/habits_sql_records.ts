import { nativePtrCast, nativeZero } from "ziran:contracts";
import * as Records from "habits_records";
import * as Wire from "habits_endpoints";
import * as Model from "habit_model_types";
import * as Schedule from "habit_schedule";
import * as Queries from "habits_record_sql";
import * as Sql from "habits_sqlite";
import * as Hash from "crypto/sha256";
import { CopyCString } from "std/c_string";
import { JsonDocument, JsonRead, JsonRemove, JsonSet, JsonNewString, JsonWriteInto, JsonCompactStyle, JsonReset, JsonMember, JsonFirst, JsonStringInto, JsonNewArray, JsonNewObject, JsonAppend, JsonNext, JsonNewInteger, JsonNewStringCopy } from "std/json_document";
import { TextUntilNul } from "std/text_buffer";
import { Vec, Text } from "std/vec";

const ANSWER_NAMES = "[\"\",\"text\",\"number\",\"time\",\"yes_no\"]";
const GOAL_NAMES = "[\"\",\"at_least\",\"at_most\",\"between\",\"yes\",\"no\",\"above_average\",\"below_average\"]";
const DeletePatchSQL = `INSERT INTO habit_delete_patch(kind,id)
SELECT 'habit', h.id FROM json_each(?1,'$.records.habits') p JOIN habits h ON h.id=p.value->>'$.id'
WHERE h.user_id=?2 AND h.deleted_at=0 AND p.value->>'$.deleted_at'>0
UNION ALL
SELECT 'habit_entry', h.id FROM json_each(?1,'$.records.entries') p JOIN habit_entries h ON h.id=p.value->>'$.id'
WHERE h.user_id=?2 AND h.deleted_at=0 AND p.value->>'$.deleted_at'>0
UNION ALL
SELECT 'habit_change', h.id FROM json_each(?1,'$.records.changes') p JOIN habit_changes h ON h.id=p.value->>'$.id'
WHERE h.user_id=?2 AND h.deleted_at=0 AND p.value->>'$.deleted_at'>0
UNION ALL
SELECT 'habit_reward', h.id FROM json_each(?1,'$.records.rewards') p JOIN habit_rewards h ON h.id=p.value->>'$.id'
WHERE h.user_id=?2 AND h.deleted_at=0 AND p.value->>'$.deleted_at'>0
UNION ALL
SELECT 'habit_coin', h.id FROM json_each(?1,'$.records.wallet') p JOIN habit_coins h ON h.id=p.value->>'$.id'
WHERE h.user_id=?2 AND h.deleted_at=0 AND p.value->>'$.deleted_at'>0
`;
const AllowDeleteSQL = `INSERT OR IGNORE INTO habits_local_deletions
SELECT o.seq FROM sync_outbox o JOIN habit_delete_patch d ON o.entity_type=d.kind AND o.entity_id=d.id AND o.local_date=0;
DELETE FROM habit_delete_patch;
`;
export interface HabitsSqlSnapshot extends NativeZeroInitialized {
    storage: Wire.HabitsWireStorage;
    records: Records.HabitsRecords;
}
interface Patch extends NativeZeroInitialized {
    sql: string;
    rows: s64;
    dictionaries: s32;
}
export function HabitsSqlClear(snapshot: NativeRef<HabitsSqlSnapshot>): void {
    Wire.HabitsResetWireStorage(nativeRef(snapshot.storage));
    snapshot.records = nativeZero<Records.HabitsRecords>();
}
export function HabitsSqlCommit(db: NativePtr<void>, owner: string, change_input: NativeInput<Records.HabitsCommit>, now: s64, receipt: NativeRef<NativeArray<u8, 65n>>, authorize_deletions: boolean = false): Records.HabitsStatus {
    let change = nativeInit<Records.HabitsCommit>(change_input);
    let encoded: Vec<u8> = nativeZero<Vec<u8>>();
    let payload: Vec<u8> = nativeZero<Vec<u8>>();
    if (!Wire.HabitsEncodeCommit(change, nativeRef(encoded)) || !ValidChoiceTypes(change.records)) {
        let cleanup_return_0: Records.HabitsStatus = Records.HabitsStatus.Invalid;
        {
            VecFree(encoded);
            VecFree(payload);
        }
        return cleanup_return_0;
    }
    let text: string = TextView(VecSlice(encoded, 0n, encoded.count));
    let request: NativeArray<u8, 65n> = nativeZero<NativeArray<u8, 65n>>();
    Digest(text, nativeRef(request));
    if (!EncodeSchedules(text, change.records.habits, nativeRef(payload))) {
        let cleanup_return_1: Records.HabitsStatus = Records.HabitsStatus.Invalid;
        {
            VecFree(encoded);
            VecFree(payload);
        }
        return cleanup_return_1;
    }
    if (!Sql.Exec(db, Queries.HabitsReceiptTable)) {
        let cleanup_return_2: Records.HabitsStatus = Records.HabitsStatus.Failed;
        {
            VecFree(encoded);
            VecFree(payload);
        }
        return cleanup_return_2;
    }
    let hash: string = TextUntilNul(nativeSlice(request));
    let status: Records.HabitsStatus = ReadReceipt(db, owner, change.id, hash, receipt);
    if (status === Records.HabitsStatus.Missing) {
        let cleanup_return_3: Records.HabitsStatus = ApplyCommit(db, owner, change, hash, TextView(VecSlice(payload, 0n, payload.count)), now, receipt, authorize_deletions);
        {
            VecFree(encoded);
            VecFree(payload);
        }
        return cleanup_return_3;
    }
    let cleanup_return_4: Records.HabitsStatus = status;
    {
        VecFree(encoded);
        VecFree(payload);
    }
    return cleanup_return_4;
}
export function HabitsSqlRead(db: NativePtr<void>, owner: string, digest: NativeRef<NativeArray<u8, 65n>>, store: NativeNullableRef<HabitsSqlSnapshot>): boolean {
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, Queries.HabitsRecordsSelect, nativeRef(statement))) {
        return false;
    }
    if (((!Sql.BindText(statement, 1n, owner) || !Sql.BindText(statement, 2n, ANSWER_NAMES)) || !Sql.BindText(statement, 3n, GOAL_NAMES)) || Sql.Step(statement) !== Sql.ROW) {
        let cleanup_return_0: boolean = false;
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_0;
    }
    let text: string = Sql.Column(statement, 0n);
    if (text === "") {
        let cleanup_return_1: boolean = false;
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_1;
    }
    Digest(text, digest);
    if (store === null) {
        let cleanup_return_2: boolean = true;
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_2;
    }
    let document: JsonDocument = nativeZero<JsonDocument>();
    if (((!JsonRead(nativeRef(document), text) || !DecodeSchedules(nativeRef(document))) || !JsonRemove(nativeRef(document), document.root, "account")) || !JsonSet(nativeRef(document), document.root, "revision", JsonNewString(nativeRef(document), TextUntilNul(nativeSlice(nativeDeref(digest)))))) {
        let cleanup_return_3: boolean = false;
        {
            ClearDocument(nativeRef(document));
        }
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_3;
    }
    let encoded: Vec<u8> = nativeZero<Vec<u8>>();
    let cleanup_return_4: boolean = JsonWriteInto(nativeRef(encoded), nativeRef(document), document.root, JsonCompactStyle(false), 16n) && Wire.HabitsDecodeRecords(TextView(VecSlice(encoded, 0n, encoded.count)), nativeRef(store.storage), nativeRef(store.records));
    {
        VecFree(encoded);
    }
    {
        ClearDocument(nativeRef(document));
    }
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_4;
}
function Digest(text: string, digest: NativeRef<NativeArray<u8, 65n>>): void {
    let hash: NativeArray<u8, 32n> = Hash.Sha256Of(text);
    for (let index: s64 = 0n; index <= 31n; index += 1n) {
        nativeSet(nativeDeref(digest), index * 2n, Hash.HexCharacter(nativeAt(hash, index) >> u8(4n)));
        nativeSet(nativeDeref(digest), index * 2n + 1n, Hash.HexCharacter(nativeAt(hash, index) & u8(15n)));
    }
    nativeSet(nativeDeref(digest), 64n, 0n);
}
function ClearDocument(document: NativeRef<JsonDocument>): void {
    JsonReset(document);
    VecFree(document.nodes);
}
function DecodeSchedules(document: NativeRef<JsonDocument>): boolean {
    let habits: s32 = JsonMember(document, document.root, "habits");
    let row: s32 = JsonFirst(document, habits);
    let text: Text = nativeZero<Text>();
    let habit: Model.Habit = nativeZero<Model.Habit>();
    while (row >= 0n) {
        if (!JsonStringInto(document, JsonMember(document, row, "schedule_text"), nativeRef(text.bytes))) {
            let cleanup_return_0: boolean = false;
            {
                VecFree(text.bytes);
            }
            return cleanup_return_0;
        }
        Schedule.HabitScheduleRead(nativeRef(habit), TextView(text));
        let schedules: s32 = JsonNewArray(document);
        let index_last: s32 = habit.schedule_count - 1n;
        for (let index: s32 = s32(0n); index <= index_last; index += 1n) {
            let node: s32 = JsonNewObject(document);
            let rule: NativeRef<Model.HabitSchedule> = nativeRef(nativeAt(habit.schedules, index));
            if (!SetSchedule(document, node, rule) || !JsonAppend(document, schedules, node)) {
                let cleanup_return_1: boolean = false;
                {
                    VecFree(text.bytes);
                }
                return cleanup_return_1;
            }
        }
        if (!JsonSet(document, row, "schedules", schedules) || !JsonRemove(document, row, "schedule_text")) {
            let cleanup_return_2: boolean = false;
            {
                VecFree(text.bytes);
            }
            return cleanup_return_2;
        }
        row = JsonNext(document, row);
    }
    let cleanup_return_3: boolean = true;
    {
        VecFree(text.bytes);
    }
    return cleanup_return_3;
}
function SetSchedule(document: NativeRef<JsonDocument>, node: s32, rule: NativeRef<Model.HabitSchedule>): boolean {
    return JsonSet(document, node, "from", JsonNewInteger(document, s64(rule.from))) && JsonSet(document, node, "repeat", JsonNewInteger(document, s64(rule.repeat))) && JsonSet(document, node, "every", JsonNewInteger(document, s64(rule.every))) && JsonSet(document, node, "start", JsonNewInteger(document, s64(rule.start))) && JsonSet(document, node, "weekdays", JsonNewInteger(document, s64(rule.weekdays))) && JsonSet(document, node, "month_days", JsonNewInteger(document, s64(rule.month_days))) && JsonSet(document, node, "last_day", JsonNewInteger(document, s64(rule.last_day))) && JsonSet(document, node, "week_of_month", JsonNewInteger(document, s64(rule.week_of_month))) && JsonSet(document, node, "formula", JsonNewStringCopy(document, Schedule.HabitScheduleFormulaText(nativePtrCast<Model.HabitSchedule>(rule))));
}
function EncodeSchedules(text: string, habits: NativeSlice<Records.HabitsHabitRecord>, output: NativeRef<Vec<u8>>): boolean {
    let document: JsonDocument = nativeZero<JsonDocument>();
    if (!JsonRead(nativeRef(document), text)) {
        let cleanup_return_0: boolean = false;
        {
            ClearDocument(nativeRef(document));
        }
        return cleanup_return_0;
    }
    let records: s32 = JsonMember(nativeRef(document), document.root, "records");
    let row: s32 = JsonFirst(nativeRef(document), JsonMember(nativeRef(document), records, "habits"));
    let habit: Model.Habit = nativeZero<Model.Habit>();
    let buffer: NativeArray<u8, 4096n> = nativeZero<NativeArray<u8, 4096n>>();
    for (let index: s64 = 0n; index < habits.count; index += 1n) {
        let rules: NativeSlice<Records.HabitsScheduleRecord> = nativeAt(habits, index).schedules;
        if (row < 0n || rules.count > Model.HABIT_SCHEDULE_MAX) {
            let cleanup_return_1: boolean = false;
            {
                ClearDocument(nativeRef(document));
            }
            return cleanup_return_1;
        }
        habit.schedule_count = s32(rules.count);
        for (let slot: s64 = 0n; slot < rules.count; slot += 1n) {
            let rule: Records.HabitsScheduleRecord = nativeAt(rules, slot);
            if (((rule.repeat < Model.HABIT_REPEAT_DAILY || rule.repeat > Model.HABIT_REPEAT_NONE) || slot > 0n && nativeAt(rules, slot - 1n).from >= rule.from) || rule.repeat === Model.HABIT_REPEAT_FORMULA && !Schedule.HabitFormulaValid(rule.formula)) {
                let cleanup_return_2: boolean = false;
                {
                    ClearDocument(nativeRef(document));
                }
                return cleanup_return_2;
            }
            let target: NativeRef<Model.HabitSchedule> = nativeRef(nativeAt(habit.schedules, slot));
            nativeSet(target, { from: rule.from, repeat: rule.repeat, every: rule.every, start: rule.start, weekdays: rule.weekdays, month_days: rule.month_days, last_day: rule.last_day, week_of_month: rule.week_of_month, formula: nativeZero<NativeArray<u8, 120n>>() });
            if (!Schedule.HabitScheduleSetFormula(target, rule.formula)) {
                let cleanup_return_3: boolean = false;
                {
                    ClearDocument(nativeRef(document));
                }
                return cleanup_return_3;
            }
        }
        let saved: string = Schedule.HabitScheduleWrite(nativePtrCast<Model.Habit>(nativeRef(habit)), nativeSlice(buffer));
        if (rules.count > 0n && saved === "") {
            let cleanup_return_4: boolean = false;
            {
                ClearDocument(nativeRef(document));
            }
            return cleanup_return_4;
        }
        if (!JsonSet(nativeRef(document), row, "schedule_text", JsonNewStringCopy(nativeRef(document), saved))) {
            let cleanup_return_5: boolean = false;
            {
                ClearDocument(nativeRef(document));
            }
            return cleanup_return_5;
        }
        row = JsonNext(nativeRef(document), row);
    }
    let cleanup_return_6: boolean = JsonWriteInto(output, nativeRef(document), document.root, JsonCompactStyle(false), 16n);
    {
        ClearDocument(nativeRef(document));
    }
    return cleanup_return_6;
}
function ValidChoiceTypes(records: Records.HabitsRecords): boolean {
    for (const habit of records.habits) {
        for (const question of habit.questions) {
            if (((question.answer_type < 1n || question.answer_type > 4n) || question.goal.kind < 0n) || question.goal.kind > 7n) {
                return false;
            }
        }
    }
    for (const entry of records.entries) {
        for (const answer of entry.answers) {
            if (answer.answer_type < 1n || answer.answer_type > 4n) {
                return false;
            }
        }
    }
    return true;
}
function ReadReceipt(db: NativePtr<void>, owner: string, id: string, request: string, revision: NativeRef<NativeArray<u8, 65n>>): Records.HabitsStatus {
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, Queries.HabitsReceiptSelect, nativeRef(statement))) {
        return Records.HabitsStatus.Failed;
    }
    if (!Sql.BindText(statement, 1n, owner) || !Sql.BindText(statement, 2n, id)) {
        let cleanup_return_0: Records.HabitsStatus = Records.HabitsStatus.Failed;
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_0;
    }
    let result: s32 = Sql.Step(statement);
    if (result === Sql.DONE) {
        let cleanup_return_1: Records.HabitsStatus = Records.HabitsStatus.Missing;
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_1;
    }
    if (result !== Sql.ROW) {
        let cleanup_return_2: Records.HabitsStatus = Records.HabitsStatus.Failed;
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_2;
    }
    if (Sql.Column(statement, 0n) !== request) {
        let cleanup_return_3: Records.HabitsStatus = Records.HabitsStatus.Invalid;
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_3;
    }
    let saved: string = Sql.Column(statement, 1n);
    if (saved.count !== 64n || !CopyCString(saved, nativeSlice(nativeDeref(revision)))) {
        let cleanup_return_4: Records.HabitsStatus = Records.HabitsStatus.Failed;
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_4;
    }
    let cleanup_return_5: Records.HabitsStatus = Records.HabitsStatus.Ok;
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_5;
}
function SaveReceipt(db: NativePtr<void>, owner: string, id: string, request: string, revision: string): boolean {
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, Queries.HabitsReceiptInsert, nativeRef(statement))) {
        return false;
    }
    let cleanup_return_0: boolean = Sql.BindText(statement, 1n, owner) && Sql.BindText(statement, 2n, id) && Sql.BindText(statement, 3n, request) && Sql.BindText(statement, 4n, revision) && Sql.Step(statement) === Sql.DONE;
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_0;
}
function ApplyCommit(db: NativePtr<void>, owner: string, change: Records.HabitsCommit, request: string, payload: string, now: s64, revision: NativeRef<NativeArray<u8, 65n>>, authorize_deletions: boolean): Records.HabitsStatus {
    if (!HabitsSqlRead(db, owner, revision, null)) {
        return Records.HabitsStatus.Failed;
    }
    if (TextUntilNul(nativeSlice(nativeDeref(revision))) !== change.base) {
        return Records.HabitsStatus.Conflict;
    }
    if (authorize_deletions && !CollectDeletes(db, owner, payload)) {
        return Records.HabitsStatus.Failed;
    }
    let rows: Records.HabitsRecords = change.records;
    let patches: NativeArray<Patch, 7n> = [{ sql: Queries.HabitsUpsertHabits, rows: rows.habits.count, dictionaries: 2n }, { sql: Queries.HabitsUpsertDays, rows: rows.days.count, dictionaries: 0n }, { sql: Queries.HabitsUpsertEntries, rows: rows.entries.count, dictionaries: 1n }, { sql: Queries.HabitsUpsertChanges, rows: rows.changes.count, dictionaries: 0n }, { sql: Queries.HabitsUpsertRewards, rows: rows.rewards.count, dictionaries: 0n }, { sql: Queries.HabitsUpsertWallet, rows: rows.wallet.count, dictionaries: 0n }, { sql: Queries.HabitsUpsertSettings, rows: rows.settings.count, dictionaries: 0n }];
    for (let it_index: s64 = 0n; it_index < patches.count; it_index += 1n) {
        let patch: Patch = nativeAt(patches, it_index);
        if (patch.rows > 0n) {
            let status: Records.HabitsStatus = ApplyPatch(db, owner, payload, now, patch);
            if (status !== Records.HabitsStatus.Ok) {
                return status;
            }
        }
    }
    if (rows.initialized && !Sql.Exec(db, "INSERT INTO meta(key,value) VALUES('habits_initialized','true') ON CONFLICT(key) DO UPDATE SET value=excluded.value")) {
        return Records.HabitsStatus.Failed;
    }
    if (((!QueueChanges(db, payload, now) || authorize_deletions && !Sql.Exec(db, AllowDeleteSQL)) || !HabitsSqlRead(db, owner, revision, null)) || !SaveReceipt(db, owner, change.id, request, TextUntilNul(nativeSlice(nativeDeref(revision))))) {
        return Records.HabitsStatus.Failed;
    }
    return Records.HabitsStatus.Ok;
}
function ApplyPatch(db: NativePtr<void>, owner: string, payload: string, now: s64, patch: Patch): Records.HabitsStatus {
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, patch.sql, nativeRef(statement))) {
        return Records.HabitsStatus.Failed;
    }
    if (((((!Sql.BindText(statement, 1n, payload) || !Sql.BindText(statement, 2n, owner)) || Sql.BindInt(statement, 3n, now) !== Sql.OK) || patch.dictionaries >= 1n && !Sql.BindText(statement, 4n, ANSWER_NAMES)) || patch.dictionaries === 2n && !Sql.BindText(statement, 5n, GOAL_NAMES)) || Sql.Step(statement) !== Sql.DONE) {
        let cleanup_return_0: Records.HabitsStatus = Records.HabitsStatus.Failed;
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_0;
    }
    if (Sql.Changes(db) !== patch.rows) {
        let cleanup_return_1: Records.HabitsStatus = Records.HabitsStatus.Invalid;
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_1;
    }
    let cleanup_return_2: Records.HabitsStatus = Records.HabitsStatus.Ok;
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_2;
}
function QueueChanges(db: NativePtr<void>, payload: string, now: s64): boolean {
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, Queries.HabitsQueueChanges, nativeRef(statement))) {
        return false;
    }
    let cleanup_return_0: boolean = Sql.BindText(statement, 1n, payload) && Sql.BindInt(statement, 2n, now) === Sql.OK && Sql.Step(statement) === Sql.DONE;
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_0;
}
function CollectDeletes(db: NativePtr<void>, owner: string, payload: string): boolean {
    if (!Sql.Exec(db, "CREATE TEMP TABLE IF NOT EXISTS habit_delete_patch(kind TEXT,id TEXT);DELETE FROM habit_delete_patch")) {
        return false;
    }
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, DeletePatchSQL, nativeRef(statement))) {
        return false;
    }
    let cleanup_return_0: boolean = Sql.BindText(statement, 1n, payload) && Sql.BindText(statement, 2n, owner) && Sql.Step(statement) === Sql.DONE;
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_0;
}
