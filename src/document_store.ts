import { nativePtrCast, nativeZero } from "ziran:contracts";
import * as Records from "habits_records";
import * as Wire from "habits_endpoints";
import * as Context from "kryon/app_context";
import * as Protocol from "kryon/app_protocol";
import * as Hash from "crypto/sha256";
import { JsonDocument, JsonRead, JsonInteger, JsonMember, JsonKindOf, JsonKind, JsonString, JsonReset, JsonNewObject, JsonCopy, JsonSet, JsonNewString, JsonNewInteger, JsonWrite, JsonIs } from "std/json_document";
import { Text, Vec } from "std/vec";

const DOCUMENT_NAME = "habits-v1.json";
const DOCUMENT_VERSION = 1n;
export interface HabitsDocumentStore extends NativeZeroInitialized {
    snapshot: Wire.HabitsWireStorage;
}
type HabitMatch = (a: Records.HabitsHabitRecord, b: Records.HabitsHabitRecord) => boolean;
type DayMatch = (a: Records.HabitsDayRecord, b: Records.HabitsDayRecord) => boolean;
type EntryMatch = (a: Records.HabitsEntryRecord, b: Records.HabitsEntryRecord) => boolean;
type ChangeMatch = (a: Records.HabitsChangeRecord, b: Records.HabitsChangeRecord) => boolean;
type RewardMatch = (a: Records.HabitsRewardRecord, b: Records.HabitsRewardRecord) => boolean;
type WalletMatch = (a: Records.HabitsWalletRecord, b: Records.HabitsWalletRecord) => boolean;
type SettingMatch = (a: Records.HabitsSettingRecord, b: Records.HabitsSettingRecord) => boolean;
let receipt: NativeArray<u8, 64n> = nativeZero<NativeArray<u8, 64n>>();
function LoadRecords(document: NativeRef<JsonDocument>, storage: NativeRef<Wire.HabitsWireStorage>, output: NativeRef<Records.HabitsRecords>): Records.HabitsStatus {
    nativeSet(output, nativeZero<Records.HabitsRecords>());
    if (!Context.DocumentStorageReady()) {
        return Records.HabitsStatus.Unavailable;
    }
    let contents: string = Context.DocumentRead(DOCUMENT_NAME);
    let status: s32 = Context.DocumentStatus();
    if (status === Protocol.DOCUMENT_MISSING) {
        output.revision = "local-0";
        return Records.HabitsStatus.Ok;
    }
    if (status !== Protocol.DOCUMENT_READY || !JsonRead(document, contents)) {
        return Records.HabitsStatus.Failed;
    }
    let [version, ok] = JsonInteger(document, JsonMember(document, document.root, "version"));
    if (!ok || version !== DOCUMENT_VERSION) {
        return Records.HabitsStatus.Failed;
    }
    if (JsonKindOf(document, JsonMember(document, document.root, "receipts")) !== JsonKind.Object) {
        return Records.HabitsStatus.Failed;
    }
    let body: Text = JsonString(document, JsonMember(document, document.root, "records"));
    if (!Wire.HabitsDecodeRecords(TextView(body), storage, output) || output.revision.count === 0n) {
        return Records.HabitsStatus.Failed;
    }
    return Records.HabitsStatus.Ok;
}
function ReadRecords(context: NativePtr<void>, output: NativeRef<Records.HabitsRecords>): Records.HabitsStatus {
    let store: NativePtr<HabitsDocumentStore> = nativePtrCast<HabitsDocumentStore>(context);
    let document: JsonDocument = nativeZero<JsonDocument>();
    let cleanup_return_0: Records.HabitsStatus = LoadRecords(nativeRef(document), nativeRef(nativePtrDeref(store!).snapshot), output);
    {
        JsonReset(nativeRef(document));
        VecFree(document.nodes);
    }
    return cleanup_return_0;
}
function MergeRows<T, Equal extends ((argument0: T, argument1: T) => boolean)>(before: NativeSlice<T>, changes: NativeSlice<T>, same: Equal, valid: NativeRef<boolean>): Vec<T> {
    let rows: Vec<T> = nativeZero<Vec<T>>();
    if (nativeDeref(valid)) {
        nativeSet(valid, VecResize(rows, before.count + changes.count));
    }
    if (!nativeDeref(valid)) {
        let empty: Vec<T> = nativeZero<Vec<T>>();
        return empty;
    }
    for (let index: s64 = 0n; index < before.count; index += 1n) {
        nativeSet(rows, index, nativeAt(before, index));
    }
    let count: s64 = before.count;
    for (let offset: s64 = 0n; offset < changes.count; offset += 1n) {
        let change: T = nativeAt(changes, offset);
        let index: s64 = 0n;
        while (index < count && !same(nativeAt(rows, index), change)) {
            index += 1n;
        }
        nativeSet(rows, index, change);
        if (index === count) {
            count += 1n;
        }
    }
    nativeSet(valid, VecResize(rows, count));
    return rows;
}
function SameHabit(a: Records.HabitsHabitRecord, b: Records.HabitsHabitRecord): boolean {
    return a.id === b.id;
}
function SameDay(a: Records.HabitsDayRecord, b: Records.HabitsDayRecord): boolean {
    return a.habit_id === b.habit_id && a.local_date === b.local_date;
}
function SameEntry(a: Records.HabitsEntryRecord, b: Records.HabitsEntryRecord): boolean {
    return a.id === b.id;
}
function SameChange(a: Records.HabitsChangeRecord, b: Records.HabitsChangeRecord): boolean {
    return a.id === b.id;
}
function SameReward(a: Records.HabitsRewardRecord, b: Records.HabitsRewardRecord): boolean {
    return a.id === b.id;
}
function SameWallet(a: Records.HabitsWalletRecord, b: Records.HabitsWalletRecord): boolean {
    return a.id === b.id;
}
function SameSetting(a: Records.HabitsSettingRecord, b: Records.HabitsSettingRecord): boolean {
    return a.key === b.key;
}
function EncodeMerged(before: Records.HabitsRecords, after: Records.HabitsRecords, revision: string, output: NativeRef<Vec<u8>>): boolean {
    let valid: boolean = true;
    let match_habit: NativeNullableProcedure<HabitMatch> = SameHabit;
    let match_day: NativeNullableProcedure<DayMatch> = SameDay;
    let match_entry: NativeNullableProcedure<EntryMatch> = SameEntry;
    let match_change: NativeNullableProcedure<ChangeMatch> = SameChange;
    let match_reward: NativeNullableProcedure<RewardMatch> = SameReward;
    let match_wallet: NativeNullableProcedure<WalletMatch> = SameWallet;
    let match_setting: NativeNullableProcedure<SettingMatch> = SameSetting;
    let habits: Vec<Records.HabitsHabitRecord> = MergeRows(before.habits, after.habits, match_habit, nativeRef(valid));
    let days: Vec<Records.HabitsDayRecord> = MergeRows(before.days, after.days, match_day, nativeRef(valid));
    let entries: Vec<Records.HabitsEntryRecord> = MergeRows(before.entries, after.entries, match_entry, nativeRef(valid));
    let changes: Vec<Records.HabitsChangeRecord> = MergeRows(before.changes, after.changes, match_change, nativeRef(valid));
    let rewards: Vec<Records.HabitsRewardRecord> = MergeRows(before.rewards, after.rewards, match_reward, nativeRef(valid));
    let wallet: Vec<Records.HabitsWalletRecord> = MergeRows(before.wallet, after.wallet, match_wallet, nativeRef(valid));
    let settings: Vec<Records.HabitsSettingRecord> = MergeRows(before.settings, after.settings, match_setting, nativeRef(valid));
    if (!valid) {
        let cleanup_return_0: boolean = false;
        {
            VecFree(habits);
            VecFree(days);
            VecFree(entries);
            VecFree(changes);
            VecFree(rewards);
            VecFree(wallet);
            VecFree(settings);
        }
        return cleanup_return_0;
    }
    let cleanup_return_1: boolean = Wire.HabitsEncodeRecords({ revision: revision, initialized: before.initialized || after.initialized, habits: VecSlice(habits, 0n, habits.count), days: VecSlice(days, 0n, days.count), entries: VecSlice(entries, 0n, entries.count), changes: VecSlice(changes, 0n, changes.count), rewards: VecSlice(rewards, 0n, rewards.count), wallet: VecSlice(wallet, 0n, wallet.count), settings: VecSlice(settings, 0n, settings.count) }, output);
    {
        VecFree(habits);
        VecFree(days);
        VecFree(entries);
        VecFree(changes);
        VecFree(rewards);
        VecFree(wallet);
        VecFree(settings);
    }
    return cleanup_return_1;
}
function SaveCommit(previous: NativeRef<JsonDocument>, records: string, id: string, revision: string): boolean {
    let next: JsonDocument = nativeZero<JsonDocument>();
    let root: s32 = JsonNewObject(nativeRef(next));
    let old_receipts: s32 = JsonMember(previous, previous.root, "receipts");
    let receipts: s32 = old_receipts >= 0n ? JsonCopy(nativeRef(next), previous, old_receipts) : JsonNewObject(nativeRef(next));
    if (((!JsonSet(nativeRef(next), receipts, id, JsonNewString(nativeRef(next), revision)) || !JsonSet(nativeRef(next), root, "version", JsonNewInteger(nativeRef(next), DOCUMENT_VERSION))) || !JsonSet(nativeRef(next), root, "records", JsonNewString(nativeRef(next), records))) || !JsonSet(nativeRef(next), root, "receipts", receipts)) {
        let cleanup_return_0: boolean = false;
        {
            JsonReset(nativeRef(next));
            VecFree(next.nodes);
        }
        return cleanup_return_0;
    }
    let serialized: Text = JsonWrite(nativeRef(next), root, { indent: -1n, item_separator: ",", key_separator: ":", ascii: false, sort_keys: false, python_floats: false });
    let cleanup_return_1: boolean = serialized.bytes.count > 0n && Context.DocumentWrite(DOCUMENT_NAME, TextView(serialized)) && Context.DocumentFlush();
    {
        VecFree(serialized.bytes);
    }
    {
        JsonReset(nativeRef(next));
        VecFree(next.nodes);
    }
    return cleanup_return_1;
}
function CommitRecords(context: NativePtr<void>, change: Records.HabitsCommit, output: NativeRef<string>): Records.HabitsStatus {
    nativeSet(output, "");
    if (change.id.count === 0n || change.base.count === 0n) {
        return Records.HabitsStatus.Invalid;
    }
    let request: Vec<u8> = nativeZero<Vec<u8>>();
    if (!Wire.HabitsEncodeCommit(change, nativeRef(request))) {
        let cleanup_return_0: Records.HabitsStatus = Records.HabitsStatus.Invalid;
        {
            VecFree(request);
        }
        return cleanup_return_0;
    }
    let hash: NativeArray<u8, 32n> = Hash.Sha256Of(TextView(VecSlice(request, 0n, request.count)));
    let hex: NativeArray<u8, 64n> = nativeZero<NativeArray<u8, 64n>>();
    for (let index: s64 = 0n; index <= 31n; index += 1n) {
        nativeSet(hex, index * 2n, Hash.HexCharacter(nativeAt(hash, index) >> u8(4n)));
        nativeSet(hex, index * 2n + 1n, Hash.HexCharacter(nativeAt(hash, index) & u8(15n)));
    }
    let revision: string = TextView(nativeSlice(hex));
    let previous: JsonDocument = nativeZero<JsonDocument>();
    previous.root = -1n;
    let storage: Wire.HabitsWireStorage = nativeZero<Wire.HabitsWireStorage>();
    let before: Records.HabitsRecords = nativeZero<Records.HabitsRecords>();
    let status: Records.HabitsStatus = LoadRecords(nativeRef(previous), nativeRef(storage), nativeRef(before));
    if (status !== Records.HabitsStatus.Ok) {
        let cleanup_return_1: Records.HabitsStatus = status;
        {
            Wire.HabitsResetWireStorage(nativeRef(storage));
        }
        {
            JsonReset(nativeRef(previous));
            VecFree(previous.nodes);
        }
        {
            VecFree(request);
        }
        return cleanup_return_1;
    }
    let receipts: s32 = JsonMember(nativeRef(previous), previous.root, "receipts");
    let existing: s32 = JsonMember(nativeRef(previous), receipts, change.id);
    if (existing >= 0n) {
        if (JsonKindOf(nativeRef(previous), existing) !== JsonKind.String) {
            let cleanup_return_2: Records.HabitsStatus = Records.HabitsStatus.Failed;
            {
                Wire.HabitsResetWireStorage(nativeRef(storage));
            }
            {
                JsonReset(nativeRef(previous));
                VecFree(previous.nodes);
            }
            {
                VecFree(request);
            }
            return cleanup_return_2;
        }
        if (!JsonIs(nativeRef(previous), existing, revision)) {
            let cleanup_return_3: Records.HabitsStatus = Records.HabitsStatus.Conflict;
            {
                Wire.HabitsResetWireStorage(nativeRef(storage));
            }
            {
                JsonReset(nativeRef(previous));
                VecFree(previous.nodes);
            }
            {
                VecFree(request);
            }
            return cleanup_return_3;
        }
    } else if (before.revision !== change.base) {
        let cleanup_return_4: Records.HabitsStatus = Records.HabitsStatus.Conflict;
        {
            Wire.HabitsResetWireStorage(nativeRef(storage));
        }
        {
            JsonReset(nativeRef(previous));
            VecFree(previous.nodes);
        }
        {
            VecFree(request);
        }
        return cleanup_return_4;
    }
    if (existing < 0n) {
        let merged: Vec<u8> = nativeZero<Vec<u8>>();
        if (!EncodeMerged(before, change.records, revision, nativeRef(merged)) || !SaveCommit(nativeRef(previous), TextView(VecSlice(merged, 0n, merged.count)), change.id, revision)) {
            let cleanup_return_5: Records.HabitsStatus = Records.HabitsStatus.Failed;
            {
                VecFree(merged);
            }
            {
                Wire.HabitsResetWireStorage(nativeRef(storage));
            }
            {
                JsonReset(nativeRef(previous));
                VecFree(previous.nodes);
            }
            {
                VecFree(request);
            }
            return cleanup_return_5;
        }
        {
            VecFree(merged);
        }
    }
    void context;
    receipt = hex;
    nativeSet(output, TextView(nativeSlice(receipt)));
    let cleanup_return_6: Records.HabitsStatus = Records.HabitsStatus.Ok;
    {
        Wire.HabitsResetWireStorage(nativeRef(storage));
    }
    {
        JsonReset(nativeRef(previous));
        VecFree(previous.nodes);
    }
    {
        VecFree(request);
    }
    return cleanup_return_6;
}
export function DocumentRecords(store: NativeRef<HabitsDocumentStore>): Records.HabitsRecordStore {
    return { context: nativePtrCast<void>(store), read: ReadRecords, commit: CommitRecords };
}
