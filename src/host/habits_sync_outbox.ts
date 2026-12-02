import { nativeZero } from "ziran:contracts";
import * as Sql from "habits_sqlite";
import { Text, Vec, TextCopy } from "std/vec";

export const HABIT_UPLOAD_LIMIT = 3n;
const UploadRowsSQL = `WITH queued AS (
    SELECT seq, entity_type, entity_id, local_date, queued_at
    FROM sync_outbox WHERE entity_type<>'habit_setting' ORDER BY seq LIMIT ?2
), records(seq, kind, id, updated_at, deleted_at, document) AS (
    SELECT q.seq, 'habits', r.id, r.updated_at, r.deleted_at, json_object(
        'id', r.id, 'name', r.name, 'color_r', r.color_r, 'color_g', r.color_g, 'color_b', r.color_b,
        'sync_mode', r.sync_mode, 'sync_activity', r.sync_activity, 'counter_enabled', r.counter_enabled<>0,
        'counter_target', r.counter_target, 'sort_order', r.sort_order, 'deleted_at', r.deleted_at,
        'updated_at', strftime('%Y-%m-%dT%H:%M:%SZ', r.updated_at, 'unixepoch'), 'weekdays', r.weekdays,
        'reminder_hour', r.reminder_hour, 'deactivated', r.deactivated<>0, 'icon', r.icon, 'schedule', r.schedule,
        'questions', r.questions, 'span', r.span, 'span_goal', r.span_goal, 'span_low', r.span_low,
        'span_high', r.span_high, 'difficulty', r.difficulty, 'coins_from', r.coins_from,
        'custom_coins', r.custom_coins, 'coin_halves', r.coin_halves)
    FROM queued q JOIN habits r ON r.id=q.entity_id AND r.user_id=?1 WHERE q.entity_type='habit'
    UNION ALL
    SELECT q.seq, 'habit-days', r.habit_id || ':' || r.local_date, r.updated_at, 0, json_object(
        'habit_id', r.habit_id, 'local_date', r.local_date, 'completed', json(CASE WHEN r.completed THEN 'true' ELSE 'false' END),
        'count', r.count, 'completion_minute', r.completion_minute,
        'updated_at', strftime('%Y-%m-%dT%H:%M:%SZ', r.updated_at, 'unixepoch'))
    FROM queued q JOIN habit_days r ON r.habit_id=q.entity_id AND r.local_date=q.local_date
        JOIN habits h ON h.id=r.habit_id AND h.user_id=?1 WHERE q.entity_type='habit_day'
    UNION ALL
    SELECT q.seq, 'habit-entries', r.id, r.updated_at, r.deleted_at, json_object(
        'id', r.id, 'habit_id', r.habit_id, 'local_date', r.local_date, 'started_at', r.started_at, 'ended_at', r.ended_at,
        'start_minute', r.start_minute, 'answers', r.answers, 'deleted_at', r.deleted_at,
        'updated_at', strftime('%Y-%m-%dT%H:%M:%SZ', r.updated_at, 'unixepoch'))
    FROM queued q JOIN habit_entries r ON r.id=q.entity_id AND r.user_id=?1 WHERE q.entity_type='habit_entry'
    UNION ALL
    SELECT q.seq, 'habit-changes', r.id, r.updated_at, r.deleted_at, json_object(
        'id', r.id, 'habit_id', r.habit_id, 'changed_at', r.changed_at, 'kind', r.kind, 'question', r.question,
        'question_text', r.question_text, 'before', r.old_value, 'after', r.new_value, 'deleted_at', r.deleted_at,
        'updated_at', strftime('%Y-%m-%dT%H:%M:%SZ', r.updated_at, 'unixepoch'))
    FROM queued q JOIN habit_changes r ON r.id=q.entity_id AND r.user_id=?1 WHERE q.entity_type='habit_change'
    UNION ALL
    SELECT q.seq, 'habit-rewards', r.id, r.updated_at, r.deleted_at, json_object(
        'id', r.id, 'name', r.name, 'price', r.price, 'icon', r.icon, 'deleted_at', r.deleted_at,
        'updated_at', strftime('%Y-%m-%dT%H:%M:%SZ', r.updated_at, 'unixepoch'))
    FROM queued q JOIN habit_rewards r ON r.id=q.entity_id AND r.user_id=?1 WHERE q.entity_type='habit_reward'
    UNION ALL
    SELECT q.seq, 'habit-coins', r.id, r.updated_at, r.deleted_at, json_object(
        'id', r.id, 'kind', r.kind, 'reward_id', r.reward_id, 'name', r.name, 'coins', r.coins, 'at', r.at,
        'deleted_at', r.deleted_at, 'updated_at', strftime('%Y-%m-%dT%H:%M:%SZ', r.updated_at, 'unixepoch'))
    FROM queued q JOIN habit_coins r ON r.id=q.entity_id AND r.user_id=?1 WHERE q.entity_type='habit_coin'
)
`;
const UploadPayloadSQL = `, wire(seq, collection, id, updated_at, deleted_at, document) AS (
    SELECT seq, 'private.inbe.v1.' || kind, id, updated_at, deleted_at, document FROM records
), encoded(seq, collection, id, updated_at, deleted_at, document) AS (
    SELECT q.seq, COALESCE(w.collection,''), COALESCE(w.id,''), COALESCE(NULLIF(w.updated_at,0),q.queued_at),
        COALESCE(w.deleted_at,0), CASE WHEN w.deleted_at=0 THEN
            COALESCE(json_patch(c.json,w.document),w.document) ELSE '' END
    FROM queued q LEFT JOIN wire w ON w.seq=q.seq
        AND (w.deleted_at=0 OR EXISTS(SELECT 1 FROM habits_local_deletions WHERE seq=w.seq))
        LEFT JOIN sync_record_copies c ON c.collection=w.collection AND c.id=w.id
)
SELECT seq, collection, id, updated_at, deleted_at,
    CASE WHEN collection='private.inbe.v1.habit-entries' AND deleted_at=0 THEN (
        SELECT COALESCE(SUM(LENGTH(CAST(json_extract(value,'$.value') AS BLOB))),0)
        FROM json_each(COALESCE(NULLIF(json_extract(document,'$.answers'),''),'[]'))
        WHERE json_extract(value,'$.type')='text') ELSE 0 END,
    COALESCE(document,'')
FROM encoded ORDER BY seq
`;
export interface HabitUpload extends NativeZeroInitialized {
    sequence: s64;
    collection: Text;
    id: Text;
    updated_at: s64;
    deleted_at: s64;
    note_bytes: s64;
    document: Text;
}
export function HabitSyncPending(db: NativePtr<void>): boolean {
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, "SELECT 1 FROM sync_outbox WHERE entity_type<>'habit_setting' LIMIT 1", nativeRef(statement))) {
        return true;
    }
    let cleanup_return_0: boolean = Sql.Step(statement) !== Sql.DONE;
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_0;
}
export function HabitSyncUploads(db: NativePtr<void>, owner: string, uploads: NativeSlice<HabitUpload>): s32 {
    let query: Vec<u8> = nativeZero<Vec<u8>>();
    if (!BuilderAppend(query, UploadRowsSQL) || !BuilderAppend(query, UploadPayloadSQL)) {
        return -1n;
    }
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, TextView(VecSlice(query, 0n, query.count)), nativeRef(statement))) {
        return -1n;
    }
    if (!Sql.BindText(statement, 1n, owner) || Sql.BindInt(statement, 2n, uploads.count) !== Sql.OK) {
        let cleanup_return_0: s32 = -1n;
        {
            Sql.Finalize(statement);
        }
        return cleanup_return_0;
    }
    let index_last: s64 = uploads.count - 1n;
    for (let index: s64 = 0n; index <= index_last; index += 1n) {
        let result: s32 = Sql.Step(statement);
        if (result === Sql.DONE) {
            let cleanup_return_1: s32 = s32(index);
            {
                Sql.Finalize(statement);
            }
            return cleanup_return_1;
        }
        if (result !== Sql.ROW) {
            let cleanup_return_2: s32 = -1n;
            {
                Sql.Finalize(statement);
            }
            return cleanup_return_2;
        }
        let upload: NativeRef<HabitUpload> = nativeRef(nativeAt(uploads, index));
        upload.sequence = Sql.Int(statement, 0n);
        upload.collection = TextCopy(Sql.Column(statement, 1n));
        upload.id = TextCopy(Sql.Column(statement, 2n));
        upload.updated_at = Sql.Int(statement, 3n);
        upload.deleted_at = Sql.Int(statement, 4n);
        upload.note_bytes = Sql.Int(statement, 5n);
        upload.document = TextCopy(Sql.Column(statement, 6n));
        if (TextView(upload.collection) !== "" && ((TextView(upload.id) === "" || upload.updated_at <= 0n) || upload.deleted_at === 0n && TextView(upload.document) === "")) {
            let cleanup_return_3: s32 = -1n;
            {
                Sql.Finalize(statement);
            }
            return cleanup_return_3;
        }
    }
    let cleanup_return_4: s32 = s32(uploads.count);
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_4;
}
export function HabitSyncAcknowledge(db: NativePtr<void>, sequence: s64): boolean {
    let statement: NativePtr<void> = nativeZero<NativePtr<void>>();
    if (!Sql.Prepare(db, "DELETE FROM sync_outbox WHERE seq=?1", nativeRef(statement))) {
        return false;
    }
    let cleanup_return_0: boolean = Sql.BindInt(statement, 1n, sequence) === Sql.OK && Sql.Step(statement) === Sql.DONE;
    {
        Sql.Finalize(statement);
    }
    return cleanup_return_0;
}
