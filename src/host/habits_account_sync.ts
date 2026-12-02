import { nativeZero } from "ziran:contracts";
import * as Exchange from "entity/habits_exchange";
import * as Files from "entity/native_files";
import * as Clock from "std/date_time_linux";
import * as Hash from "crypto/sha256";
import * as Sql from "habits_sqlite";
import * as Records from "habits_records";
import * as Wire from "habits_endpoints";
import * as Store from "habits_sql_records";
import * as Schema from "habits_account_schema";
import * as Inbox from "habits_sync_inbox";
import * as Outbox from "habits_sync_outbox";
import { TextUntilNul } from "std/text_buffer";
import { Vec, Text } from "std/vec";
import { Append } from "std/format";

const HabitRecordFields = 1n;
export interface HabitsAccountSync extends NativeZeroInitialized {
    owner: NativeArray<u8, 65n>;
    node: NativeArray<u8, 256n>;
    database: NativePtr<void>;
    exchange: Exchange.HabitsExchange;
    snapshot: Store.HabitsSqlSnapshot;
    data_version: s64;
    ready: boolean;
    pending: boolean;
    failed: boolean;
    active: boolean;
    upload_next: boolean;
    next_run: s64;
    since: s64;
    sequences: NativeArray<s64, 3n>;
    sequence_count: s32;
    request: Wire.HabitsWireStorage;
    reply: Vec<u8>;
}
export function HabitsAccountClose(state: NativeRef<HabitsAccountSync>): void {
    Exchange.HabitsExchangeStop(nativeRef(state.exchange));
    Store.HabitsSqlClear(nativeRef(state.snapshot));
    Wire.HabitsResetWireStorage(nativeRef(state.request));
    VecFree(state.reply);
    if (state.database !== null) {
        Sql.Close(state.database);
    }
    nativeSet(state.owner, 0n, 0n);
    nativeSet(state.node, 0n, 0n);
    state.database = null;
    state.data_version = -1n;
    state.ready = false;
    state.pending = false;
    state.failed = false;
    state.active = false;
    state.upload_next = false;
    state.next_run = 0n;
    state.since = 0n;
    state.sequence_count = 0n;
}
export function HabitsAccountService(name: string): boolean {
    return (name === Wire.HABITS_RECORDS_READ_SERVICE || name === Wire.HABITS_RECORDS_COMMIT_SERVICE) || name === Wire.HABITS_SYNC_SERVICE;
}
export function HabitsAccountPump(state: NativeRef<HabitsAccountSync>, root: string, now: s64): void {
    let owner: NativeArray<u8, 65n> = nativeZero<NativeArray<u8, 65n>>();
    let node: NativeArray<u8, 256n> = nativeZero<NativeArray<u8, 256n>>();
    if (!Exchange.HabitsExchangeIdentity(nativeSlice(owner), nativeSlice(node))) {
        if (nativeAt(state.owner, 0n) !== 0n) {
            HabitsAccountClose(state);
        }
        return;
    }
    if (TextUntilNul(nativeSlice(owner)) !== TextUntilNul(nativeSlice(state.owner)) || TextUntilNul(nativeSlice(node)) !== TextUntilNul(nativeSlice(state.node))) {
        HabitsAccountClose(state);
        state.owner = owner;
        state.node = node;
        state.pending = true;
    }
    if (state.active) {
        Poll(state, now);
    } else if (now >= state.next_run) {
        if (state.database === null && !Open(state, root) || !Start(state)) {
            Retry(state, now);
        }
    }
}
export function HabitsAccountAnswer(state: NativeRef<HabitsAccountSync>, name: string, request: string): string {
    VecResize(state.reply, 0n);
    if (name === Wire.HABITS_RECORDS_READ_SERVICE) {
        let status: Records.HabitsStatus = ReadStatus(state);
        if (request !== Wire.HABITS_READ_REQUEST) {
            status = Records.HabitsStatus.Invalid;
        }
        Wire.HabitsEncodeRecordsReply(status, state.snapshot.records, nativeRef(state.reply));
    } else if (name === Wire.HABITS_RECORDS_COMMIT_SERVICE) {
        let revision: NativeArray<u8, 65n> = nativeZero<NativeArray<u8, 65n>>();
        let change: Records.HabitsCommit = nativeZero<Records.HabitsCommit>();
        let status: Records.HabitsStatus = ReadStatus(state);
        if (status === Records.HabitsStatus.Ok) {
            if (!Wire.HabitsDecodeCommit(request, nativeRef(state.request), nativeRef(change))) {
                status = Records.HabitsStatus.Invalid;
            } else {
                status = Commit(state, change, nativeRef(revision));
            }
        }
        let receipt: Wire.HabitsCommitReceipt = { revision: TextUntilNul(nativeSlice(revision)) };
        Wire.HabitsEncodeCommitReceiptReply(status, receipt, nativeRef(state.reply));
    } else if (name === Wire.HABITS_SYNC_SERVICE) {
        let operation: Wire.HabitsSyncRequest = { operation: 0n };
        let status: Records.HabitsStatus = Records.HabitsStatus.Ok;
        if (!Wire.HabitsDecodeSyncRequest(request, nativeRef(state.request), nativeRef(operation))) {
            status = Records.HabitsStatus.Invalid;
        } else if (nativeAt(state.owner, 0n) === 0n) {
            status = Records.HabitsStatus.Missing;
        } else if (operation.operation === Records.HABITS_SYNC_REQUEST) {
            state.pending = true;
            if (!state.active) {
                state.next_run = 0n;
            }
        } else if (state.failed) {
            status = Records.HabitsStatus.Failed;
        }
        let revision: string = ReadStatus(state) === Records.HabitsStatus.Ok ? state.snapshot.records.revision : "account-pending";
        Wire.HabitsEncodeSyncStateReply(status, { pending: state.pending, revision: revision }, nativeRef(state.reply));
    }
    return TextView(VecSlice(state.reply, 0n, state.reply.count));
}
function Open(state: NativeRef<HabitsAccountSync>, root: string): boolean {
    if (root === "") {
        return false;
    }
    let directory: NativeArray<u8, 4096n> = nativeZero<NativeArray<u8, 4096n>>();
    let folder: string = Files.NativeJoin(nativeSlice(directory), root, "habits-accounts");
    if (!Files.NativeDirectory(folder)) {
        return false;
    }
    let node: NativeArray<u8, 32n> = Hash.Sha256Of(TextUntilNul(nativeSlice(state.node)));
    let digest: NativeArray<u8, 64n> = nativeZero<NativeArray<u8, 64n>>();
    for (let index: s64 = 0n; index <= 31n; index += 1n) {
        nativeSet(digest, index * 2n, Hash.HexCharacter(nativeAt(node, index) >> u8(4n)));
        nativeSet(digest, index * 2n + 1n, Hash.HexCharacter(nativeAt(node, index) & u8(15n)));
    }
    let filename: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(filename), folder);
    Append(nativeRef(filename), "/");
    Append(nativeRef(filename), TextUntilNul(nativeSlice(state.owner)));
    Append(nativeRef(filename), ".");
    Append(nativeRef(filename), TextView(nativeSlice(digest)));
    Append(nativeRef(filename), ".sqlite3");
    let db: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (((!Sql.Open(TextView(VecSlice(filename, 0n, filename.count)), nativeRef(db)) || Sql.BusyTimeout(db, 100n) !== Sql.OK) || !Sql.Exec(db, Schema.HabitsAccountSchema)) || !Inbox.HabitSyncInboxOpen(db)) {
        if (db !== null) {
            Sql.Close(db);
        }
        let cleanup_return_0: boolean = false;
        {
            VecFree(filename);
        }
        return cleanup_return_0;
    }
    state.database = db;
    state.ready = Meta(db, "habits_initialized") === "true";
    state.pending = true;
    state.data_version = -1n;
    let cleanup_return_1: boolean = true;
    {
        VecFree(filename);
    }
    return cleanup_return_1;
}
function Meta(db: NativePtr<void>, key: string): string {
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, "SELECT value FROM meta WHERE key=?1", nativeRef(statement))) {
        return "";
    }
    if (!Sql.BindText(statement, 1n, key) || Sql.Step(statement) !== Sql.ROW) {
        let cleanup_return_0: string = "";
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_0;
    }
    let cleanup_return_1: string = Sql.Column(statement, 0n) === "true" ? "true" : "";
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_1;
}
function Version(db: NativePtr<void>, query: string): s64 {
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, query, nativeRef(statement))) {
        return -1n;
    }
    if (Sql.Step(statement) !== Sql.ROW) {
        let cleanup_return_0: s64 = -1n;
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_0;
    }
    let cleanup_return_1: s64 = Sql.Int(statement, 0n);
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_1;
}
function ServerVersion(db: NativePtr<void>): s64 {
    let fields: s64 = Version(db, "SELECT COALESCE((SELECT CAST(value AS INTEGER) FROM meta WHERE key='habits_record_fields'),0)");
    if (fields < 0n) {
        return -1n;
    }
    if (fields < HabitRecordFields) {
        return 0n;
    }
    return Version(db, "SELECT COALESCE((SELECT CAST(value AS INTEGER) FROM meta WHERE key='habits_server_version'),0)");
}
function ReadStatus(state: NativeRef<HabitsAccountSync>): Records.HabitsStatus {
    if (nativeAt(state.owner, 0n) === 0n) {
        return Records.HabitsStatus.Missing;
    }
    if (!state.ready) {
        return Records.HabitsStatus.Unavailable;
    }
    let version: s64 = Version(state.database, "PRAGMA data_version");
    if (version < 0n) {
        return Records.HabitsStatus.Failed;
    }
    if (state.data_version !== version) {
        let digest: NativeArray<u8, 65n> = nativeZero<NativeArray<u8, 65n>>();
        if (!Store.HabitsSqlRead(state.database, TextUntilNul(nativeSlice(state.owner)), nativeRef(digest), nativeRef(state.snapshot))) {
            return Records.HabitsStatus.Failed;
        }
        state.data_version = version;
    }
    return Records.HabitsStatus.Ok;
}
function Commit(state: NativeRef<HabitsAccountSync>, change: Records.HabitsCommit, receipt: NativeRef<NativeArray<u8, 65n>>): Records.HabitsStatus {
    let db: NativePtr<void> = state.database;
    if (!Sql.Exec(db, "BEGIN IMMEDIATE")) {
        return Records.HabitsStatus.Failed;
    }
    let complete: boolean = false;
    let status: Records.HabitsStatus = Store.HabitsSqlCommit(db, TextUntilNul(nativeSlice(state.owner)), change, Clock.UnixNow(), receipt, true);
    if (status !== Records.HabitsStatus.Ok) {
        let cleanup_return_0: Records.HabitsStatus = status;
        {
            if (!complete) {
                Sql.Exec(db, "ROLLBACK");
            }
        }
        return cleanup_return_0;
    }
    if (!Sql.Exec(db, "DELETE FROM sync_outbox WHERE entity_type='habit_setting';COMMIT")) {
        let cleanup_return_1: Records.HabitsStatus = Records.HabitsStatus.Failed;
        {
            if (!complete) {
                Sql.Exec(db, "ROLLBACK");
            }
        }
        return cleanup_return_1;
    }
    complete = true;
    state.data_version = -1n;
    state.pending = true;
    if (!state.active) {
        state.next_run = 0n;
    }
    let cleanup_return_2: Records.HabitsStatus = Records.HabitsStatus.Ok;
    {
        if (!complete) {
            Sql.Exec(db, "ROLLBACK");
        }
    }
    return cleanup_return_2;
}
function Start(state: NativeRef<HabitsAccountSync>): boolean {
    let owner: string = TextUntilNul(nativeSlice(state.owner));
    state.since = ServerVersion(state.database);
    state.sequence_count = 0n;
    if (state.since < 0n || !Inbox.HabitSyncInboxClear(state.database)) {
        return false;
    }
    let batch: NativeArray<Outbox.HabitUpload, 3n> = nativeZero<NativeArray<Outbox.HabitUpload, 3n>>();
    let uploads: NativeArray<Exchange.HabitsExchangeRecord, 3n> = nativeZero<NativeArray<Exchange.HabitsExchangeRecord, 3n>>();
    let count: s32 = 0n;
    if (state.upload_next && state.ready) {
        let size: s32 = Outbox.HabitSyncUploads(state.database, owner, nativeSlice(batch));
        if (size < 0n) {
            return false;
        }
        {
            let range_first_14: s32 = s32(0n);
            let range_last_14: s32 = size - 1n;
            let index: s32 = range_first_14;
            while (index <= range_last_14) {
                let row: NativeRef<Outbox.HabitUpload> = nativeRef(nativeAt(batch, index));
                nativeSet(state.sequences, index, row.sequence);
                let collection: string = TextView(row.collection);
                if (collection === "") {
                    if (index === range_last_14) {
                        break;
                    }
                    index += 1n;
                    continue;
                }
                let deleted: s64 = row.deleted_at > 0n ? row.updated_at : 0n;
                nativeSet(uploads, count, { collection: collection, id: TextView(row.id), updated_at: row.updated_at * 1000n, deleted_at: deleted, note_bytes: row.note_bytes, document: TextView(row.document) });
                count += 1n;
                if (index === range_last_14) {
                    break;
                }
                index += 1n;
            }
        }
        state.sequence_count = size;
    }
    state.active = Exchange.HabitsExchangeBegin(nativeRef(state.exchange), owner, state.since, "", nativeSlice(uploads, 0n, count));
    if (state.active) {
        state.failed = false;
    }
    return state.active;
}
function Retry(state: NativeRef<HabitsAccountSync>, now: s64): void {
    Exchange.HabitsExchangeStop(nativeRef(state.exchange));
    state.active = false;
    state.upload_next = false;
    state.failed = true;
    state.pending = true;
    state.next_run = now + 5000n;
}
function Poll(state: NativeRef<HabitsAccountSync>, now: s64): void {
    let page: Exchange.HabitsExchangePage = nativeZero<Exchange.HabitsExchangePage>();
    let status: Exchange.HabitsExchangeStatus = Exchange.HabitsExchangePoll(nativeRef(state.exchange), nativeRef(page));
    if (status === Exchange.HabitsExchangeStatus.Waiting) {
        return;
    }
    if (status === Exchange.HabitsExchangeStatus.Failed || !Stage(state, page.count)) {
        Retry(state, now);
        return;
    }
    if (page.cursor !== "") {
        let empty: NativeSlice<Exchange.HabitsExchangeRecord> = nativeZero<NativeSlice<Exchange.HabitsExchangeRecord>>();
        if (!Exchange.HabitsExchangeBegin(nativeRef(state.exchange), TextUntilNul(nativeSlice(state.owner)), state.since, page.cursor, empty)) {
            Retry(state, now);
        }
        return;
    }
    if (!Apply(state, page.version)) {
        Retry(state, now);
        return;
    }
    state.active = false;
    state.ready = true;
    state.failed = false;
    state.data_version = -1n;
    state.pending = Outbox.HabitSyncPending(state.database);
    state.upload_next = state.pending;
    state.next_run = state.pending ? now : now + 15000n;
}
function Stage(state: NativeRef<HabitsAccountSync>, count: s32): boolean {
    for (let index: s32 = s32(0n); index < count; index += 1n) {
        let plain: Text = nativeZero<Text>();
        let record: Exchange.HabitsExchangeRecord = { collection: "", id: "", updated_at: 0n, deleted_at: 0n, note_bytes: 0n, document: "" };
        if (!Exchange.HabitsExchangeRead(nativeRef(state.exchange), index, nativeRef(record), nativeRef(plain))) {
            return false;
        }
        if (record.collection !== "" && !Inbox.HabitSyncInboxStage(state.database, record.collection, record.id, record.updated_at / 1000n, record.deleted_at, record.document)) {
            return false;
        }
    }
    return true;
}
function Apply(state: NativeRef<HabitsAccountSync>, server_version: s64): boolean {
    let db: NativePtr<void> = state.database;
    if (!Sql.Exec(db, "BEGIN IMMEDIATE")) {
        return false;
    }
    let complete: boolean = false;
    if (ServerVersion(db) !== state.since) {
        let cleanup_return_0: boolean = false;
        {
            if (!complete) {
                Sql.Exec(db, "ROLLBACK");
            }
        }
        return cleanup_return_0;
    }
    for (let index: s32 = s32(0n); index < state.sequence_count; index += 1n) {
        if (!Outbox.HabitSyncAcknowledge(db, nativeAt(state.sequences, index))) {
            let cleanup_return_1: boolean = false;
            {
                if (!complete) {
                    Sql.Exec(db, "ROLLBACK");
                }
            }
            return cleanup_return_1;
        }
    }
    if (!Inbox.HabitSyncInboxApply(db, TextUntilNul(nativeSlice(state.owner)), state.since === 0n)) {
        let cleanup_return_2: boolean = false;
        {
            if (!complete) {
                Sql.Exec(db, "ROLLBACK");
            }
        }
        return cleanup_return_2;
    }
    if (!Sql.Exec(db, "DELETE FROM habits_local_deletions WHERE seq NOT IN (SELECT seq FROM sync_outbox)")) {
        let cleanup_return_3: boolean = false;
        {
            if (!complete) {
                Sql.Exec(db, "ROLLBACK");
            }
        }
        return cleanup_return_3;
    }
    let version: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(version), "INSERT INTO meta(key,value) VALUES('habits_server_version',");
    Append(nativeRef(version), server_version);
    Append(nativeRef(version), "),('habits_record_fields',");
    Append(nativeRef(version), HabitRecordFields);
    Append(nativeRef(version), "),('habits_initialized','true') ON CONFLICT(key) DO UPDATE SET value=excluded.value;COMMIT");
    complete = Sql.Exec(db, TextView(VecSlice(version, 0n, version.count)));
    let cleanup_return_4: boolean = complete;
    {
        VecFree(version);
    }
    {
        if (!complete) {
            Sql.Exec(db, "ROLLBACK");
        }
    }
    return cleanup_return_4;
}
