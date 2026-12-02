import { nativePtrCast, nativeZero } from "ziran:contracts";
import { HabitsEntityEvent, HabitsScheduleRecord, HabitsQuestionRecord, HabitsAnswerRecord, HabitsHabitRecord, HabitsDayRecord, HabitsEntryRecord, HabitsChangeRecord, HabitsRewardRecord, HabitsWalletRecord, HabitsSettingRecord, HabitsLinkTarget, HabitsLinkDay, HabitsGoalRecord, HabitsRecords, HabitsCommit, HabitsAccount, HabitsLinkDetails, HabitsLinks, HabitsLinkEdit, HabitsLinkOpen, HABITS_LINK_DIARY, HABITS_LINK_PRACTICE, HABITS_SYNC_STATUS, HABITS_SYNC_REQUEST, HabitsSyncState, HabitsStatus } from "habits_records";
import { JsonDocument, JsonAppend, JsonSet, JsonKind, JsonNewArray, JsonNewObject, JsonMember, JsonKindOf, JsonNewString, JsonIs, JsonNewInteger, JsonInteger, JsonNewBool, JsonBool, JsonCount, JsonFirst, JsonNext, JsonRead, JsonStringInto, JsonWriteInto, JsonCompactStyle } from "std/json_document";
import { Vec, Text } from "std/vec";

export const HABITS_RECORDS_READ_SERVICE = "habits.v1.records.read";
export const HABITS_RECORDS_COMMIT_SERVICE = "habits.v1.records.commit";
export const HABITS_ACCOUNT_SERVICE = "habits.v1.account.read";
export const HABITS_ENTITY_SERVICE = "habits.v1.entity.events";
export const HABITS_LINKS_READ_SERVICE = "habits.v1.links.read";
export const HABITS_LINKS_EDIT_SERVICE = "habits.v1.links.edit";
export const HABITS_LINKS_OPEN_SERVICE = "habits.v1.links.open";
export const HABITS_SYNC_SERVICE = "habits.v1.sync";
export const HABITS_READ_REQUEST = "{}";
export interface HabitsEntityEvents extends NativeZeroInitialized {
    events: NativeSlice<HabitsEntityEvent>;
}
export interface HabitsSyncRequest extends NativeZeroInitialized {
    operation: s32;
}
export interface HabitsCommitReceipt extends NativeZeroInitialized {
    revision: string;
}
export interface HabitsWireGroup<Element> extends NativeZeroInitialized {
    rows: Vec<Element>;
}
export interface HabitsWirePool<Element> extends NativeZeroInitialized {
    groups: Vec<HabitsWireGroup<Element>>;
}
export interface HabitsWireStorage extends NativeZeroInitialized {
    strings: Vec<Text>;
    schedules: HabitsWirePool<HabitsScheduleRecord>;
    questions: HabitsWirePool<HabitsQuestionRecord>;
    answers: HabitsWirePool<HabitsAnswerRecord>;
    habits: HabitsWirePool<HabitsHabitRecord>;
    days: HabitsWirePool<HabitsDayRecord>;
    entries: HabitsWirePool<HabitsEntryRecord>;
    changes: HabitsWirePool<HabitsChangeRecord>;
    rewards: HabitsWirePool<HabitsRewardRecord>;
    wallet: HabitsWirePool<HabitsWalletRecord>;
    settings: HabitsWirePool<HabitsSettingRecord>;
    events: HabitsWirePool<HabitsEntityEvent>;
    targets: HabitsWirePool<HabitsLinkTarget>;
    links: HabitsWirePool<HabitsLinkDay>;
    rounds: HabitsWirePool<s32>;
}
interface Wire extends NativeZeroInitialized {
    document: JsonDocument;
    storage: NativePtr<HabitsWireStorage>;
    writing: boolean;
    valid: boolean;
    text: string;
    strings: NativeSlice<Text>;
}
type WireVisit = (wire: NativeRef<Wire>, node: s32, value: NativePtr<void>) => void;
export function HabitsEndpointName(name: string): boolean {
    return ((((((name === HABITS_RECORDS_READ_SERVICE || name === HABITS_RECORDS_COMMIT_SERVICE) || name === HABITS_ACCOUNT_SERVICE) || name === HABITS_ENTITY_SERVICE) || name === HABITS_LINKS_READ_SERVICE) || name === HABITS_LINKS_EDIT_SERVICE) || name === HABITS_LINKS_OPEN_SERVICE) || name === HABITS_SYNC_SERVICE;
}
export function HabitsResetWireStorage(storage: NativeRef<HabitsWireStorage>): void {
    VecFree(storage.strings);
    VecFree(storage.schedules.groups);
    VecFree(storage.questions.groups);
    VecFree(storage.answers.groups);
    VecFree(storage.habits.groups);
    VecFree(storage.days.groups);
    VecFree(storage.entries.groups);
    VecFree(storage.changes.groups);
    VecFree(storage.rewards.groups);
    VecFree(storage.wallet.groups);
    VecFree(storage.settings.groups);
    VecFree(storage.events.groups);
    VecFree(storage.targets.groups);
    VecFree(storage.links.groups);
    VecFree(storage.rounds.groups);
}
function WireSet(wire: NativeRef<Wire>, parent: s32, key: string, child: s32): void {
    if (key === "") {
        wire.valid = JsonAppend(nativeRef(wire.document), parent, child);
    } else {
        wire.valid = JsonSet(nativeRef(wire.document), parent, key, child);
    }
}
function WireContainer(wire: NativeRef<Wire>, parent: s32, key: string, kind: JsonKind): s32 {
    if (!wire.valid) {
        return -1n;
    }
    let node: s32 = parent;
    if (key !== "") {
        if (wire.writing) {
            node = kind === JsonKind.Array ? JsonNewArray(nativeRef(wire.document)) : JsonNewObject(nativeRef(wire.document));
            WireSet(wire, parent, key, node);
        } else {
            node = JsonMember(nativeRef(wire.document), parent, key);
        }
    }
    wire.valid = wire.valid && JsonKindOf(nativeRef(wire.document), node) === kind;
    return node;
}
function WireString(wire: NativeRef<Wire>, parent: s32, key: string, value: string): string {
    if (!wire.valid) {
        return "";
    }
    if (wire.writing) {
        WireSet(wire, parent, key, JsonNewString(nativeRef(wire.document), value));
        return value;
    }
    let node: s32 = JsonMember(nativeRef(wire.document), parent, key);
    if (JsonIs(nativeRef(wire.document), node, "")) {
        return "";
    }
    if (JsonKindOf(nativeRef(wire.document), node) !== JsonKind.String) {
        wire.valid = false;
        return "";
    }
    let kept: NativeRef<Text> = nativeRef(nativeAt(wire.strings, node));
    wire.text = TextView(nativeDeref(kept));
    return wire.text;
}
function WireInteger(wire: NativeRef<Wire>, parent: s32, key: string, value: NativeRef<s64>): void {
    if (!wire.valid) {
        return;
    }
    if (wire.writing) {
        WireSet(wire, parent, key, JsonNewInteger(nativeRef(wire.document), nativeDeref(value)));
        return;
    }
    let node: s32 = key === "" ? parent : JsonMember(nativeRef(wire.document), parent, key);
    let [number, ok] = JsonInteger(nativeRef(wire.document), node);
    wire.valid = ok;
    if (ok) {
        nativeSet(value, number);
    }
}
function WireSmallInteger(wire: NativeRef<Wire>, parent: s32, key: string, value: NativeRef<s32>): void {
    let number: s64 = s64(nativeDeref(value));
    WireInteger(wire, parent, key, nativeRef(number));
    wire.valid = wire.valid && number >= -2147483648n && number <= 2147483647n;
    if (wire.valid) {
        nativeSet(value, s32(number));
    }
}
function WireLocalMinute(wire: NativeRef<Wire>, parent: s32, key: string, value: NativeRef<s32>): void {
    if (!wire.valid) {
        return;
    }
    if (!wire.writing && JsonMember(nativeRef(wire.document), parent, key) < 0n) {
        nativeSet(value, 0n);
        return;
    }
    if (!wire.writing || nativeDeref(value) !== 0n) {
        WireSmallInteger(wire, parent, key, value);
        wire.valid = wire.valid && nativeDeref(value) >= 0n && nativeDeref(value) <= 1440n;
    }
}
function WireBool(wire: NativeRef<Wire>, parent: s32, key: string, value: NativeRef<boolean>): void {
    if (!wire.valid) {
        return;
    }
    if (wire.writing) {
        WireSet(wire, parent, key, JsonNewBool(nativeRef(wire.document), nativeDeref(value)));
        return;
    }
    let [flag, ok] = JsonBool(nativeRef(wire.document), JsonMember(nativeRef(wire.document), parent, key));
    wire.valid = ok;
    if (ok) {
        nativeSet(value, flag);
    }
}
function WireRows<T, Pool extends { groups: Vec<HabitsWireGroup<T>> }>(wire: NativeRef<Wire>, parent: s32, key: string, values: NativeSlice<T>, pool: NativeRef<Pool>, visit: WireVisit): NativeSlice<T> {
    let empty: NativeSlice<T> = nativeZero<NativeSlice<T>>();
    let array: s32 = WireContainer(wire, parent, key, JsonKind.Array);
    if (!wire.valid) {
        return empty;
    }
    if (wire.writing) {
        let index_last: s64 = values.count - 1n;
        for (let index: s64 = 0n; index <= index_last; index += 1n) {
            let row: s32 = JsonNewObject(nativeRef(wire.document));
            WireSet(wire, array, "", row);
            if (!wire.valid) {
                return empty;
            }
            visit(wire, row, nativePtrCast<void>(nativeRef(nativeAt(values, index))));
            if (!wire.valid) {
                return empty;
            }
        }
        return values;
    }
    let count: s64 = s64(JsonCount(nativeRef(wire.document), array));
    if (count === 0n) {
        return empty;
    }
    let group: HabitsWireGroup<T> = nativeZero<HabitsWireGroup<T>>();
    wire.valid = VecResize(group.rows, count);
    if (!wire.valid) {
        return empty;
    }
    let node: s32 = JsonFirst(nativeRef(wire.document), array);
    for (let index: s64 = 0n; index < count; index += 1n) {
        if (WireContainer(wire, node, "", JsonKind.Object) < 0n || !wire.valid) {
            return empty;
        }
        visit(wire, node, nativePtrCast<void>(nativeRef(nativeAt(group.rows, index))));
        if (!wire.valid) {
            return empty;
        }
        node = JsonNext(nativeRef(wire.document), node);
    }
    let slot: s64 = pool.groups.count;
    wire.valid = VecPush(pool.groups, group);
    if (!wire.valid) {
        return empty;
    }
    let kept: NativeRef<HabitsWireGroup<T>> = nativeRef(nativeAt(pool.groups, slot));
    return VecSlice(kept.rows, 0n, count);
}
function WireRounds(wire: NativeRef<Wire>, parent: s32, rounds: NativeSlice<s32>): NativeSlice<s32> {
    let empty: NativeSlice<s32> = nativeZero<NativeSlice<s32>>();
    let array: s32 = WireContainer(wire, parent, "rounds", JsonKind.Array);
    if (!wire.valid) {
        return empty;
    }
    if (wire.writing) {
        let index_last: s64 = rounds.count - 1n;
        for (let index: s64 = 0n; index <= index_last; index += 1n) {
            WireSmallInteger(wire, array, "", nativeRef(nativeAt(rounds, index)));
        }
        return rounds;
    }
    let count: s64 = s64(JsonCount(nativeRef(wire.document), array));
    if (count === 0n) {
        return empty;
    }
    let group: HabitsWireGroup<s32> = nativeZero<HabitsWireGroup<s32>>();
    wire.valid = VecResize(group.rows, count);
    if (!wire.valid) {
        return empty;
    }
    let node: s32 = JsonFirst(nativeRef(wire.document), array);
    for (let index: s64 = 0n; index < count; index += 1n) {
        WireSmallInteger(wire, node, "", nativeRef(nativeAt(group.rows, index)));
        if (!wire.valid) {
            return empty;
        }
        node = JsonNext(nativeRef(wire.document), node);
    }
    let slot: s64 = nativePtrDeref(wire.storage!).rounds.groups.count;
    wire.valid = VecPush(nativePtrDeref(wire.storage!).rounds.groups, group);
    if (!wire.valid) {
        return empty;
    }
    let kept: NativeRef<HabitsWireGroup<s32>> = nativeRef(nativeAt(nativePtrDeref(wire.storage!).rounds.groups, slot));
    return VecSlice(kept.rows, 0n, count);
}
function WireGoalRecord(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsGoalRecord> = nativePtrCast<HabitsGoalRecord>(value);
    WireSmallInteger(wire, node, "kind", nativeRef(nativePtrDeref(row!).kind));
    WireSmallInteger(wire, node, "low", nativeRef(nativePtrDeref(row!).low));
    WireSmallInteger(wire, node, "high", nativeRef(nativePtrDeref(row!).high));
}
function WireScheduleRecord(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsScheduleRecord> = nativePtrCast<HabitsScheduleRecord>(value);
    WireSmallInteger(wire, node, "from", nativeRef(nativePtrDeref(row!).from));
    WireSmallInteger(wire, node, "repeat", nativeRef(nativePtrDeref(row!).repeat));
    WireSmallInteger(wire, node, "every", nativeRef(nativePtrDeref(row!).every));
    WireSmallInteger(wire, node, "start", nativeRef(nativePtrDeref(row!).start));
    WireSmallInteger(wire, node, "weekdays", nativeRef(nativePtrDeref(row!).weekdays));
    WireSmallInteger(wire, node, "month_days", nativeRef(nativePtrDeref(row!).month_days));
    WireSmallInteger(wire, node, "last_day", nativeRef(nativePtrDeref(row!).last_day));
    WireSmallInteger(wire, node, "week_of_month", nativeRef(nativePtrDeref(row!).week_of_month));
    nativePtrDeref(row!).formula = WireString(wire, node, "formula", nativePtrDeref(row!).formula);
}
function WireQuestionRecord(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsQuestionRecord> = nativePtrCast<HabitsQuestionRecord>(value);
    WireInteger(wire, node, "id", nativeRef(nativePtrDeref(row!).id));
    WireSmallInteger(wire, node, "answer_type", nativeRef(nativePtrDeref(row!).answer_type));
    nativePtrDeref(row!).text = WireString(wire, node, "text", nativePtrDeref(row!).text);
    let goal: s32 = WireContainer(wire, node, "goal", JsonKind.Object);
    WireGoalRecord(wire, goal, nativePtrCast<void>(nativeRef(nativePtrDeref(row!).goal)));
}
function WireAnswerRecord(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsAnswerRecord> = nativePtrCast<HabitsAnswerRecord>(value);
    WireInteger(wire, node, "id", nativeRef(nativePtrDeref(row!).id));
    WireSmallInteger(wire, node, "answer_type", nativeRef(nativePtrDeref(row!).answer_type));
    nativePtrDeref(row!).question = WireString(wire, node, "question", nativePtrDeref(row!).question);
    nativePtrDeref(row!).value = WireString(wire, node, "value", nativePtrDeref(row!).value);
}
function WireHabitRecordSchedules(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsHabitRecord>): void {
    row.schedules = WireRows(wire, node, "schedules", row.schedules, nativeRef(nativePtrDeref(wire.storage!).schedules), WireScheduleRecord);
}
function WireHabitRecordQuestions(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsHabitRecord>): void {
    row.questions = WireRows(wire, node, "questions", row.questions, nativeRef(nativePtrDeref(wire.storage!).questions), WireQuestionRecord);
}
function WireHabitRecord(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsHabitRecord> = nativePtrCast<HabitsHabitRecord>(value);
    WireHabitRecordSchedules(wire, node, nativeRef(nativePtrDeref(row!)));
    WireHabitRecordQuestions(wire, node, nativeRef(nativePtrDeref(row!)));
    nativePtrDeref(row!).id = WireString(wire, node, "id", nativePtrDeref(row!).id);
    nativePtrDeref(row!).name = WireString(wire, node, "name", nativePtrDeref(row!).name);
    nativePtrDeref(row!).description = WireString(wire, node, "description", nativePtrDeref(row!).description);
    WireSmallInteger(wire, node, "color_r", nativeRef(nativePtrDeref(row!).color_r));
    WireSmallInteger(wire, node, "color_g", nativeRef(nativePtrDeref(row!).color_g));
    WireSmallInteger(wire, node, "color_b", nativeRef(nativePtrDeref(row!).color_b));
    WireSmallInteger(wire, node, "sort_order", nativeRef(nativePtrDeref(row!).sort_order));
    WireSmallInteger(wire, node, "sync_mode", nativeRef(nativePtrDeref(row!).sync_mode));
    WireSmallInteger(wire, node, "sync_activity", nativeRef(nativePtrDeref(row!).sync_activity));
    WireBool(wire, node, "counter_enabled", nativeRef(nativePtrDeref(row!).counter_enabled));
    WireSmallInteger(wire, node, "counter_target", nativeRef(nativePtrDeref(row!).counter_target));
    WireSmallInteger(wire, node, "weekdays", nativeRef(nativePtrDeref(row!).weekdays));
    WireSmallInteger(wire, node, "reminder_hour", nativeRef(nativePtrDeref(row!).reminder_hour));
    WireBool(wire, node, "deactivated", nativeRef(nativePtrDeref(row!).deactivated));
    WireSmallInteger(wire, node, "icon", nativeRef(nativePtrDeref(row!).icon));
    WireSmallInteger(wire, node, "difficulty", nativeRef(nativePtrDeref(row!).difficulty));
    WireBool(wire, node, "custom_coins", nativeRef(nativePtrDeref(row!).custom_coins));
    WireSmallInteger(wire, node, "coin_halves", nativeRef(nativePtrDeref(row!).coin_halves));
    WireSmallInteger(wire, node, "coins_from", nativeRef(nativePtrDeref(row!).coins_from));
    WireBool(wire, node, "span", nativeRef(nativePtrDeref(row!).span));
    let span_goal: s32 = WireContainer(wire, node, "span_goal", JsonKind.Object);
    WireGoalRecord(wire, span_goal, nativePtrCast<void>(nativeRef(nativePtrDeref(row!).span_goal)));
    WireInteger(wire, node, "updated_at", nativeRef(nativePtrDeref(row!).updated_at));
    WireInteger(wire, node, "deleted_at", nativeRef(nativePtrDeref(row!).deleted_at));
    wire.valid = wire.valid && nativePtrDeref(row!).id !== "";
}
function WireDayRecord(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsDayRecord> = nativePtrCast<HabitsDayRecord>(value);
    nativePtrDeref(row!).habit_id = WireString(wire, node, "habit_id", nativePtrDeref(row!).habit_id);
    WireSmallInteger(wire, node, "local_date", nativeRef(nativePtrDeref(row!).local_date));
    WireBool(wire, node, "completed", nativeRef(nativePtrDeref(row!).completed));
    WireSmallInteger(wire, node, "count", nativeRef(nativePtrDeref(row!).count));
    WireSmallInteger(wire, node, "session_count", nativeRef(nativePtrDeref(row!).session_count));
    WireInteger(wire, node, "updated_at", nativeRef(nativePtrDeref(row!).updated_at));
    WireLocalMinute(wire, node, "completion_minute", nativeRef(nativePtrDeref(row!).completion_minute));
    wire.valid = wire.valid && nativePtrDeref(row!).habit_id !== "";
    wire.valid = wire.valid && nativePtrDeref(row!).local_date > 0n;
}
function WireEntryRecordAnswers(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsEntryRecord>): void {
    row.answers = WireRows(wire, node, "answers", row.answers, nativeRef(nativePtrDeref(wire.storage!).answers), WireAnswerRecord);
}
function WireEntryRecord(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsEntryRecord> = nativePtrCast<HabitsEntryRecord>(value);
    WireEntryRecordAnswers(wire, node, nativeRef(nativePtrDeref(row!)));
    nativePtrDeref(row!).id = WireString(wire, node, "id", nativePtrDeref(row!).id);
    nativePtrDeref(row!).habit_id = WireString(wire, node, "habit_id", nativePtrDeref(row!).habit_id);
    WireSmallInteger(wire, node, "local_date", nativeRef(nativePtrDeref(row!).local_date));
    WireInteger(wire, node, "started_at", nativeRef(nativePtrDeref(row!).started_at));
    WireInteger(wire, node, "ended_at", nativeRef(nativePtrDeref(row!).ended_at));
    WireLocalMinute(wire, node, "start_minute", nativeRef(nativePtrDeref(row!).start_minute));
    WireInteger(wire, node, "updated_at", nativeRef(nativePtrDeref(row!).updated_at));
    WireInteger(wire, node, "deleted_at", nativeRef(nativePtrDeref(row!).deleted_at));
    wire.valid = wire.valid && nativePtrDeref(row!).id !== "";
    wire.valid = wire.valid && nativePtrDeref(row!).habit_id !== "";
    wire.valid = wire.valid && nativePtrDeref(row!).local_date > 0n;
}
function WireChangeRecord(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsChangeRecord> = nativePtrCast<HabitsChangeRecord>(value);
    nativePtrDeref(row!).id = WireString(wire, node, "id", nativePtrDeref(row!).id);
    nativePtrDeref(row!).habit_id = WireString(wire, node, "habit_id", nativePtrDeref(row!).habit_id);
    WireInteger(wire, node, "changed_at", nativeRef(nativePtrDeref(row!).changed_at));
    WireSmallInteger(wire, node, "kind", nativeRef(nativePtrDeref(row!).kind));
    WireInteger(wire, node, "question", nativeRef(nativePtrDeref(row!).question));
    nativePtrDeref(row!).question_text = WireString(wire, node, "question_text", nativePtrDeref(row!).question_text);
    nativePtrDeref(row!).old_value = WireString(wire, node, "old_value", nativePtrDeref(row!).old_value);
    nativePtrDeref(row!).new_value = WireString(wire, node, "new_value", nativePtrDeref(row!).new_value);
    WireInteger(wire, node, "updated_at", nativeRef(nativePtrDeref(row!).updated_at));
    WireInteger(wire, node, "deleted_at", nativeRef(nativePtrDeref(row!).deleted_at));
    wire.valid = wire.valid && nativePtrDeref(row!).id !== "";
    wire.valid = wire.valid && nativePtrDeref(row!).habit_id !== "";
}
function WireRewardRecord(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsRewardRecord> = nativePtrCast<HabitsRewardRecord>(value);
    nativePtrDeref(row!).id = WireString(wire, node, "id", nativePtrDeref(row!).id);
    nativePtrDeref(row!).name = WireString(wire, node, "name", nativePtrDeref(row!).name);
    WireSmallInteger(wire, node, "price", nativeRef(nativePtrDeref(row!).price));
    WireSmallInteger(wire, node, "icon", nativeRef(nativePtrDeref(row!).icon));
    WireInteger(wire, node, "updated_at", nativeRef(nativePtrDeref(row!).updated_at));
    WireInteger(wire, node, "deleted_at", nativeRef(nativePtrDeref(row!).deleted_at));
    wire.valid = wire.valid && nativePtrDeref(row!).id !== "";
}
function WireWalletRecord(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsWalletRecord> = nativePtrCast<HabitsWalletRecord>(value);
    nativePtrDeref(row!).id = WireString(wire, node, "id", nativePtrDeref(row!).id);
    WireSmallInteger(wire, node, "kind", nativeRef(nativePtrDeref(row!).kind));
    nativePtrDeref(row!).reward_id = WireString(wire, node, "reward_id", nativePtrDeref(row!).reward_id);
    nativePtrDeref(row!).name = WireString(wire, node, "name", nativePtrDeref(row!).name);
    WireInteger(wire, node, "coins", nativeRef(nativePtrDeref(row!).coins));
    WireInteger(wire, node, "at", nativeRef(nativePtrDeref(row!).at));
    WireSmallInteger(wire, node, "local_date", nativeRef(nativePtrDeref(row!).local_date));
    WireInteger(wire, node, "updated_at", nativeRef(nativePtrDeref(row!).updated_at));
    WireInteger(wire, node, "deleted_at", nativeRef(nativePtrDeref(row!).deleted_at));
    wire.valid = wire.valid && nativePtrDeref(row!).id !== "";
}
function WireSettingRecord(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsSettingRecord> = nativePtrCast<HabitsSettingRecord>(value);
    nativePtrDeref(row!).key = WireString(wire, node, "key", nativePtrDeref(row!).key);
    nativePtrDeref(row!).value = WireString(wire, node, "value", nativePtrDeref(row!).value);
    WireInteger(wire, node, "updated_at", nativeRef(nativePtrDeref(row!).updated_at));
    wire.valid = wire.valid && nativePtrDeref(row!).key !== "";
}
function WireRecords(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsRecords> = nativePtrCast<HabitsRecords>(value);
    WireRecordRows(wire, node, nativePtrCast<void>(row));
    nativePtrDeref(row!).revision = WireString(wire, node, "revision", nativePtrDeref(row!).revision);
    wire.valid = wire.valid && nativePtrDeref(row!).revision !== "";
}
function WireRecordRowsHabits(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsRecords>): void {
    row.habits = WireRows(wire, node, "habits", row.habits, nativeRef(nativePtrDeref(wire.storage!).habits), WireHabitRecord);
}
function WireRecordRowsDays(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsRecords>): void {
    row.days = WireRows(wire, node, "days", row.days, nativeRef(nativePtrDeref(wire.storage!).days), WireDayRecord);
}
function WireRecordRowsEntries(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsRecords>): void {
    row.entries = WireRows(wire, node, "entries", row.entries, nativeRef(nativePtrDeref(wire.storage!).entries), WireEntryRecord);
}
function WireRecordRowsChanges(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsRecords>): void {
    row.changes = WireRows(wire, node, "changes", row.changes, nativeRef(nativePtrDeref(wire.storage!).changes), WireChangeRecord);
}
function WireRecordRowsRewards(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsRecords>): void {
    row.rewards = WireRows(wire, node, "rewards", row.rewards, nativeRef(nativePtrDeref(wire.storage!).rewards), WireRewardRecord);
}
function WireRecordRowsWallet(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsRecords>): void {
    row.wallet = WireRows(wire, node, "wallet", row.wallet, nativeRef(nativePtrDeref(wire.storage!).wallet), WireWalletRecord);
}
function WireRecordRowsSettings(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsRecords>): void {
    row.settings = WireRows(wire, node, "settings", row.settings, nativeRef(nativePtrDeref(wire.storage!).settings), WireSettingRecord);
}
function WireRecordRows(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsRecords> = nativePtrCast<HabitsRecords>(value);
    WireBool(wire, node, "initialized", nativeRef(nativePtrDeref(row!).initialized));
    WireRecordRowsHabits(wire, node, nativeRef(nativePtrDeref(row!)));
    WireRecordRowsDays(wire, node, nativeRef(nativePtrDeref(row!)));
    WireRecordRowsEntries(wire, node, nativeRef(nativePtrDeref(row!)));
    WireRecordRowsChanges(wire, node, nativeRef(nativePtrDeref(row!)));
    WireRecordRowsRewards(wire, node, nativeRef(nativePtrDeref(row!)));
    WireRecordRowsWallet(wire, node, nativeRef(nativePtrDeref(row!)));
    WireRecordRowsSettings(wire, node, nativeRef(nativePtrDeref(row!)));
}
function WireCommit(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsCommit> = nativePtrCast<HabitsCommit>(value);
    let records: s32 = WireContainer(wire, node, "records", JsonKind.Object);
    WireRecordRows(wire, records, nativePtrCast<void>(nativeRef(nativePtrDeref(row!).records)));
    nativePtrDeref(row!).base = WireString(wire, node, "base", nativePtrDeref(row!).base);
    nativePtrDeref(row!).id = WireString(wire, node, "id", nativePtrDeref(row!).id);
    wire.valid = wire.valid && nativePtrDeref(row!).base !== "" && nativePtrDeref(row!).id !== "";
}
function WireAccount(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsAccount> = nativePtrCast<HabitsAccount>(value);
    nativePtrDeref(row!).id = WireString(wire, node, "id", nativePtrDeref(row!).id);
    nativePtrDeref(row!).name = WireString(wire, node, "name", nativePtrDeref(row!).name);
    wire.valid = wire.valid && nativePtrDeref(row!).id !== "";
}
function WireEntityEvent(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsEntityEvent> = nativePtrCast<HabitsEntityEvent>(value);
    nativePtrDeref(row!).id = WireString(wire, node, "id", nativePtrDeref(row!).id);
    WireSmallInteger(wire, node, "kind", nativeRef(nativePtrDeref(row!).kind));
    nativePtrDeref(row!).habit_id = WireString(wire, node, "habit_id", nativePtrDeref(row!).habit_id);
    nativePtrDeref(row!).reward_id = WireString(wire, node, "reward_id", nativePtrDeref(row!).reward_id);
    WireInteger(wire, node, "halves", nativeRef(nativePtrDeref(row!).halves));
    WireSmallInteger(wire, node, "local_date", nativeRef(nativePtrDeref(row!).local_date));
    WireInteger(wire, node, "at", nativeRef(nativePtrDeref(row!).at));
    wire.valid = wire.valid && nativePtrDeref(row!).id !== "";
}
function WireEntityEventsEvents(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsEntityEvents>): void {
    row.events = WireRows(wire, node, "events", row.events, nativeRef(nativePtrDeref(wire.storage!).events), WireEntityEvent);
}
function WireEntityEvents(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsEntityEvents> = nativePtrCast<HabitsEntityEvents>(value);
    WireEntityEventsEvents(wire, node, nativeRef(nativePtrDeref(row!)));
}
function WireLinkTarget(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsLinkTarget> = nativePtrCast<HabitsLinkTarget>(value);
    WireSmallInteger(wire, node, "source", nativeRef(nativePtrDeref(row!).source));
    nativePtrDeref(row!).id = WireString(wire, node, "id", nativePtrDeref(row!).id);
    WireSmallInteger(wire, node, "activity", nativeRef(nativePtrDeref(row!).activity));
    WireSmallInteger(wire, node, "mask", nativeRef(nativePtrDeref(row!).mask));
    nativePtrDeref(row!).name = WireString(wire, node, "name", nativePtrDeref(row!).name);
    nativePtrDeref(row!).name_key = WireString(wire, node, "name_key", nativePtrDeref(row!).name_key);
    WireSmallInteger(wire, node, "icon", nativeRef(nativePtrDeref(row!).icon));
    wire.valid = wire.valid && nativePtrDeref(row!).id !== "";
}
function WireLinkDetails(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsLinkDetails> = nativePtrCast<HabitsLinkDetails>(value);
    WireSmallInteger(wire, node, "version", nativeRef(nativePtrDeref(row!).version));
    WireSmallInteger(wire, node, "duration_seconds", nativeRef(nativePtrDeref(row!).duration_seconds));
    WireSmallInteger(wire, node, "repetitions", nativeRef(nativePtrDeref(row!).repetitions));
    WireSmallInteger(wire, node, "start_seconds", nativeRef(nativePtrDeref(row!).start_seconds));
    WireSmallInteger(wire, node, "end_seconds", nativeRef(nativePtrDeref(row!).end_seconds));
    WireSmallInteger(wire, node, "cycles", nativeRef(nativePtrDeref(row!).cycles));
    nativePtrDeref(row!).item = WireString(wire, node, "item", nativePtrDeref(row!).item);
    nativePtrDeref(row!).title = WireString(wire, node, "title", nativePtrDeref(row!).title);
}
function WireLinkDayRounds(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsLinkDay>): void {
    row.rounds = WireRounds(wire, node, row.rounds);
}
function WireLinkDay(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsLinkDay> = nativePtrCast<HabitsLinkDay>(value);
    WireSmallInteger(wire, node, "source", nativeRef(nativePtrDeref(row!).source));
    nativePtrDeref(row!).id = WireString(wire, node, "id", nativePtrDeref(row!).id);
    WireSmallInteger(wire, node, "activity", nativeRef(nativePtrDeref(row!).activity));
    WireSmallInteger(wire, node, "local_date", nativeRef(nativePtrDeref(row!).local_date));
    WireInteger(wire, node, "started_at", nativeRef(nativePtrDeref(row!).started_at));
    WireInteger(wire, node, "updated_at", nativeRef(nativePtrDeref(row!).updated_at));
    if (wire.writing || JsonMember(nativeRef(wire.document), node, "mood") >= 0n) {
        WireSmallInteger(wire, node, "mood", nativeRef(nativePtrDeref(row!).mood));
        wire.valid = wire.valid && nativePtrDeref(row!).mood >= 0n && nativePtrDeref(row!).mood <= 5n;
    }
    let details: s32 = WireContainer(wire, node, "details", JsonKind.Object);
    WireLinkDetails(wire, details, nativePtrCast<void>(nativeRef(nativePtrDeref(row!).details)));
    WireLinkDayRounds(wire, node, nativeRef(nativePtrDeref(row!)));
    wire.valid = wire.valid && nativePtrDeref(row!).id !== "";
    wire.valid = wire.valid && nativePtrDeref(row!).local_date > 0n;
}
function WireLinksTargets(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsLinks>): void {
    row.targets = WireRows(wire, node, "targets", row.targets, nativeRef(nativePtrDeref(wire.storage!).targets), WireLinkTarget);
}
function WireLinksDays(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsLinks>): void {
    row.days = WireRows(wire, node, "days", row.days, nativeRef(nativePtrDeref(wire.storage!).links), WireLinkDay);
}
function WireLinks(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsLinks> = nativePtrCast<HabitsLinks>(value);
    WireLinksTargets(wire, node, nativeRef(nativePtrDeref(row!)));
    WireLinksDays(wire, node, nativeRef(nativePtrDeref(row!)));
    nativePtrDeref(row!).revision = WireString(wire, node, "revision", nativePtrDeref(row!).revision);
    wire.valid = wire.valid && nativePtrDeref(row!).revision !== "";
}
function WireLinkEditRounds(wire: NativeRef<Wire>, node: s32, row: NativeRef<HabitsLinkEdit>): void {
    row.rounds = WireRounds(wire, node, row.rounds);
}
function WireLinkEdit(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsLinkEdit> = nativePtrCast<HabitsLinkEdit>(value);
    nativePtrDeref(row!).base = WireString(wire, node, "base", nativePtrDeref(row!).base);
    nativePtrDeref(row!).id = WireString(wire, node, "id", nativePtrDeref(row!).id);
    nativePtrDeref(row!).session_id = WireString(wire, node, "session_id", nativePtrDeref(row!).session_id);
    WireBool(wire, node, "deleted", nativeRef(nativePtrDeref(row!).deleted));
    WireLinkEditRounds(wire, node, nativeRef(nativePtrDeref(row!)));
    wire.valid = wire.valid && nativePtrDeref(row!).base !== "" && nativePtrDeref(row!).id !== "";
    wire.valid = wire.valid && nativePtrDeref(row!).session_id !== "";
}
function WireLinkOpen(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsLinkOpen> = nativePtrCast<HabitsLinkOpen>(value);
    WireSmallInteger(wire, node, "source", nativeRef(nativePtrDeref(row!).source));
    nativePtrDeref(row!).id = WireString(wire, node, "id", nativePtrDeref(row!).id);
    WireSmallInteger(wire, node, "local_date", nativeRef(nativePtrDeref(row!).local_date));
    wire.valid = wire.valid && nativePtrDeref(row!).local_date > 0n && (nativePtrDeref(row!).source === HABITS_LINK_DIARY || nativePtrDeref(row!).source === HABITS_LINK_PRACTICE && nativePtrDeref(row!).id !== "");
}
function WireSyncRequest(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsSyncRequest> = nativePtrCast<HabitsSyncRequest>(value);
    WireSmallInteger(wire, node, "operation", nativeRef(nativePtrDeref(row!).operation));
    wire.valid = wire.valid && (nativePtrDeref(row!).operation === HABITS_SYNC_STATUS || nativePtrDeref(row!).operation === HABITS_SYNC_REQUEST);
}
function WireSyncState(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsSyncState> = nativePtrCast<HabitsSyncState>(value);
    WireBool(wire, node, "pending", nativeRef(nativePtrDeref(row!).pending));
    nativePtrDeref(row!).revision = WireString(wire, node, "revision", nativePtrDeref(row!).revision);
    wire.valid = wire.valid && nativePtrDeref(row!).revision !== "";
}
function WireCommitReceipt(wire: NativeRef<Wire>, node: s32, value: NativePtr<void>): void {
    let row: NativePtr<HabitsCommitReceipt> = nativePtrCast<HabitsCommitReceipt>(value);
    nativePtrDeref(row!).revision = WireString(wire, node, "revision", nativePtrDeref(row!).revision);
    wire.valid = wire.valid && nativePtrDeref(row!).revision !== "";
}
function StatusText(status: HabitsStatus): string {
    if (status === HabitsStatus.Ok) {
        return "ok";
    }
    if (status === HabitsStatus.Missing) {
        return "missing";
    }
    if (status === HabitsStatus.Unavailable) {
        return "unavailable";
    }
    if (status === HabitsStatus.Conflict) {
        return "conflict";
    }
    if (status === HabitsStatus.Invalid) {
        return "invalid";
    }
    return "failed";
}
function ReadStatus(wire: NativeRef<Wire>): HabitsStatus {
    if (!wire.valid) {
        return HabitsStatus.Failed;
    }
    let node: s32 = JsonMember(nativeRef(wire.document), wire.document.root, "status");
    if (JsonIs(nativeRef(wire.document), node, "ok")) {
        return HabitsStatus.Ok;
    }
    if (JsonIs(nativeRef(wire.document), node, "missing")) {
        return HabitsStatus.Missing;
    }
    if (JsonIs(nativeRef(wire.document), node, "unavailable")) {
        return HabitsStatus.Unavailable;
    }
    if (JsonIs(nativeRef(wire.document), node, "conflict")) {
        return HabitsStatus.Conflict;
    }
    if (JsonIs(nativeRef(wire.document), node, "invalid")) {
        return HabitsStatus.Invalid;
    }
    return HabitsStatus.Failed;
}
function ReadDocument(wire: NativeRef<Wire>, text: string): void {
    wire.valid = JsonRead(nativeRef(wire.document), text) && JsonKindOf(nativeRef(wire.document), wire.document.root) === JsonKind.Object;
}
function ReadStrings(wire: NativeRef<Wire>, strings: NativeRef<HabitsWireStorage>): void {
    let count: s64 = wire.document.nodes.count;
    wire.valid = VecResize(strings.strings, count);
    if (!wire.valid) {
        return;
    }
    for (let index: s64 = 0n; index < count; index += 1n) {
        let node: s32 = s32(index);
        if (JsonKindOf(nativeRef(wire.document), node) === JsonKind.String && !JsonStringInto(nativeRef(wire.document), node, nativeRef(nativeAt(strings.strings, index).bytes))) {
            wire.valid = false;
            return;
        }
    }
    wire.strings = VecSlice(strings.strings, 0n, count);
}
function WriteDocument(wire: NativeRef<Wire>, root: s32, output: NativeRef<Vec<u8>>): boolean {
    VecClear(nativeDeref(output));
    if (wire.valid && JsonWriteInto(output, nativeRef(wire.document), root, JsonCompactStyle(false), 16n)) {
        return true;
    }
    VecClear(nativeDeref(output));
    return false;
}
function Encode<T>(value: T, output: NativeRef<Vec<u8>>, visit: WireVisit, reply: boolean = false): boolean {
    let storage: HabitsWireStorage = nativeZero<HabitsWireStorage>();
    let wire: Wire = { document: nativeZero<JsonDocument>(), storage: nativePtrCast<HabitsWireStorage>(nativeRef(storage)), writing: true, valid: true, text: "", strings: nativeZero<NativeSlice<Text>>() };
    let root: s32 = JsonNewObject(nativeRef(wire.document));
    wire.valid = root >= 0n;
    let node: s32 = root;
    if (reply) {
        let label: string = StatusText(HabitsStatus.Ok);
        WireString(nativeRef(wire), root, "status", label);
        node = WireContainer(nativeRef(wire), root, "data", JsonKind.Object);
    }
    if (wire.valid) {
        let row: T = value;
        visit(nativeRef(wire), node, nativePtrCast<void>(nativeRef(row)));
    }
    return WriteDocument(nativeRef(wire), root, output);
}
function Decode<T>(text: string, storage: NativeRef<HabitsWireStorage>, output: NativeRef<T>, visit: WireVisit, reply: boolean = false): HabitsStatus {
    nativeSet(output, nativeZero<T>());
    HabitsResetWireStorage(storage);
    let wire: Wire = { document: nativeZero<JsonDocument>(), storage: nativePtrCast<HabitsWireStorage>(storage), writing: false, valid: false, text: "", strings: nativeZero<NativeSlice<Text>>() };
    ReadDocument(nativeRef(wire), text);
    let node: s32 = wire.document.root;
    if (reply) {
        let status: HabitsStatus = ReadStatus(nativeRef(wire));
        if (status !== HabitsStatus.Ok) {
            return status;
        }
        node = WireContainer(nativeRef(wire), node, "data", JsonKind.Object);
    }
    if (wire.valid) {
        ReadStrings(nativeRef(wire), storage);
    }
    if (wire.valid) {
        visit(nativeRef(wire), node, nativePtrCast<void>(output));
    }
    if (wire.valid) {
        return HabitsStatus.Ok;
    }
    HabitsResetWireStorage(storage);
    nativeSet(output, nativeZero<T>());
    return reply ? HabitsStatus.Failed : HabitsStatus.Invalid;
}
export function HabitsEncodeStatus(status: HabitsStatus, output: NativeRef<Vec<u8>>): boolean {
    let wire: Wire = { document: nativeZero<JsonDocument>(), storage: null, writing: true, valid: true, text: "", strings: nativeZero<NativeSlice<Text>>() };
    let root: s32 = JsonNewObject(nativeRef(wire.document));
    let label: string = StatusText(status);
    WireString(nativeRef(wire), root, "status", label);
    return WriteDocument(nativeRef(wire), root, output);
}
export function HabitsDecodeStatus(text: string): HabitsStatus {
    let wire: Wire = nativeZero<Wire>();
    ReadDocument(nativeRef(wire), text);
    return ReadStatus(nativeRef(wire));
}
export function HabitsEncodeRecords(value_input: NativeInput<HabitsRecords>, output: NativeRef<Vec<u8>>): boolean {
    let value = nativeInit<HabitsRecords>(value_input);
    return Encode(value, output, WireRecords);
}
export function HabitsDecodeRecords(text: string, storage: NativeRef<HabitsWireStorage>, output: NativeRef<HabitsRecords>): boolean {
    return Decode(text, storage, output, WireRecords) === HabitsStatus.Ok;
}
export function HabitsEncodeCommit(value_input: NativeInput<HabitsCommit>, output: NativeRef<Vec<u8>>): boolean {
    let value = nativeInit<HabitsCommit>(value_input);
    return Encode(value, output, WireCommit);
}
export function HabitsDecodeCommit(text: string, storage: NativeRef<HabitsWireStorage>, output: NativeRef<HabitsCommit>): boolean {
    return Decode(text, storage, output, WireCommit) === HabitsStatus.Ok;
}
export function HabitsEncodeEntityEvents(value_input: NativeInput<HabitsEntityEvents>, output: NativeRef<Vec<u8>>): boolean {
    let value = nativeInit<HabitsEntityEvents>(value_input);
    return Encode(value, output, WireEntityEvents);
}
export function HabitsDecodeEntityEvents(text: string, storage: NativeRef<HabitsWireStorage>, output: NativeRef<HabitsEntityEvents>): boolean {
    return Decode(text, storage, output, WireEntityEvents) === HabitsStatus.Ok;
}
export function HabitsEncodeLinkEdit(value_input: NativeInput<HabitsLinkEdit>, output: NativeRef<Vec<u8>>): boolean {
    let value = nativeInit<HabitsLinkEdit>(value_input);
    return Encode(value, output, WireLinkEdit);
}
export function HabitsDecodeLinkEdit(text: string, storage: NativeRef<HabitsWireStorage>, output: NativeRef<HabitsLinkEdit>): boolean {
    return Decode(text, storage, output, WireLinkEdit) === HabitsStatus.Ok;
}
export function HabitsEncodeSyncRequest(value_input: NativeInput<HabitsSyncRequest>, output: NativeRef<Vec<u8>>): boolean {
    let value = nativeInit<HabitsSyncRequest>(value_input);
    return Encode(value, output, WireSyncRequest);
}
export function HabitsDecodeSyncRequest(text: string, storage: NativeRef<HabitsWireStorage>, output: NativeRef<HabitsSyncRequest>): boolean {
    return Decode(text, storage, output, WireSyncRequest) === HabitsStatus.Ok;
}
export function HabitsEncodeRecordsReply(status: HabitsStatus, value_input: NativeInput<HabitsRecords>, output: NativeRef<Vec<u8>>): boolean {
    let value = nativeInit<HabitsRecords>(value_input);
    if (status !== HabitsStatus.Ok) {
        return HabitsEncodeStatus(status, output);
    }
    return Encode(value, output, WireRecords, true);
}
export function HabitsDecodeRecordsReply(text: string, storage: NativeRef<HabitsWireStorage>, output: NativeRef<HabitsRecords>): HabitsStatus {
    return Decode(text, storage, output, WireRecords, true);
}
export function HabitsEncodeAccountReply(status: HabitsStatus, value_input: NativeInput<HabitsAccount>, output: NativeRef<Vec<u8>>): boolean {
    let value = nativeInit<HabitsAccount>(value_input);
    if (status !== HabitsStatus.Ok) {
        return HabitsEncodeStatus(status, output);
    }
    return Encode(value, output, WireAccount, true);
}
export function HabitsDecodeAccountReply(text: string, storage: NativeRef<HabitsWireStorage>, output: NativeRef<HabitsAccount>): HabitsStatus {
    return Decode(text, storage, output, WireAccount, true);
}
export function HabitsEncodeLinksReply(status: HabitsStatus, value_input: NativeInput<HabitsLinks>, output: NativeRef<Vec<u8>>): boolean {
    let value = nativeInit<HabitsLinks>(value_input);
    if (status !== HabitsStatus.Ok) {
        return HabitsEncodeStatus(status, output);
    }
    return Encode(value, output, WireLinks, true);
}
export function HabitsDecodeLinksReply(text: string, storage: NativeRef<HabitsWireStorage>, output: NativeRef<HabitsLinks>): HabitsStatus {
    return Decode(text, storage, output, WireLinks, true);
}
export function HabitsEncodeSyncStateReply(status: HabitsStatus, value_input: NativeInput<HabitsSyncState>, output: NativeRef<Vec<u8>>): boolean {
    let value = nativeInit<HabitsSyncState>(value_input);
    if (status !== HabitsStatus.Ok) {
        return HabitsEncodeStatus(status, output);
    }
    return Encode(value, output, WireSyncState, true);
}
export function HabitsDecodeSyncStateReply(text: string, storage: NativeRef<HabitsWireStorage>, output: NativeRef<HabitsSyncState>): HabitsStatus {
    return Decode(text, storage, output, WireSyncState, true);
}
export function HabitsEncodeCommitReceiptReply(status: HabitsStatus, value_input: NativeInput<HabitsCommitReceipt>, output: NativeRef<Vec<u8>>): boolean {
    let value = nativeInit<HabitsCommitReceipt>(value_input);
    if (status !== HabitsStatus.Ok) {
        return HabitsEncodeStatus(status, output);
    }
    return Encode(value, output, WireCommitReceipt, true);
}
export function HabitsDecodeCommitReceiptReply(text: string, storage: NativeRef<HabitsWireStorage>, output: NativeRef<HabitsCommitReceipt>): HabitsStatus {
    return Decode(text, storage, output, WireCommitReceipt, true);
}
export function HabitsEncodeLinkOpen(value_input: NativeInput<HabitsLinkOpen>, output: NativeRef<Vec<u8>>): boolean {
    let value = nativeInit<HabitsLinkOpen>(value_input);
    return Encode(value, output, WireLinkOpen);
}
export function HabitsDecodeLinkOpen(text: string, storage: NativeRef<HabitsWireStorage>, output: NativeRef<HabitsLinkOpen>): boolean {
    return Decode(text, storage, output, WireLinkOpen) === HabitsStatus.Ok;
}
