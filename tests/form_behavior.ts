import type { ProgramExport } from "ziran:contracts";
import { nativeZero } from "ziran:contracts";
import * as Frames from "frames";
import * as Rules from "habit_model_types";
import * as Records from "habits_records";
import * as Wire from "habits_endpoints";
import * as TextArea from "kryon/text_area";
import * as TextField from "kryon/text_field";
import { Vec } from "std/vec";
import { HabitsEditFrame } from "habits_ui_types";

export let body: Vec<u8> = nativeZero<Vec<u8>>();
export let read_storage: Wire.HabitsWireStorage = nativeZero<Wire.HabitsWireStorage>();
export let syncs: s32 = 0n;
export function AppAreaInputHost(): TextArea.Input {
    return nativeZero<TextArea.Input>();
}
export declare const AppAreaInputHostExport: ProgramExport<typeof AppAreaInputHost, "AppAreaInputHost">;
export function AppFieldInputHost(): TextField.Input {
    return nativeZero<TextField.Input>();
}
export declare const AppFieldInputHostExport: ProgramExport<typeof AppFieldInputHost, "AppFieldInputHost">;
export function Read(context: NativePtr<void>, output: NativeRef<Records.HabitsRecords>): Records.HabitsStatus {
    void context;
    if (body.count === 0n) {
        nativeSet(output, { revision: "initial", initialized: true, habits: nativeZero<NativeSlice<Records.HabitsHabitRecord>>(), days: nativeZero<NativeSlice<Records.HabitsDayRecord>>(), entries: nativeZero<NativeSlice<Records.HabitsEntryRecord>>(), changes: nativeZero<NativeSlice<Records.HabitsChangeRecord>>(), rewards: nativeZero<NativeSlice<Records.HabitsRewardRecord>>(), wallet: nativeZero<NativeSlice<Records.HabitsWalletRecord>>(), settings: nativeZero<NativeSlice<Records.HabitsSettingRecord>>() });
        return Records.HabitsStatus.Ok;
    }
    if (!Wire.HabitsDecodeRecords(TextView(VecSlice(body, 0n, body.count)), nativeRef(read_storage), output)) {
        return Records.HabitsStatus.Failed;
    }
    return Records.HabitsStatus.Ok;
}
export function Commit(context: NativePtr<void>, change_input: NativeInput<Records.HabitsCommit>, output: NativeRef<string>): Records.HabitsStatus {
    let change = nativeInit<Records.HabitsCommit>(change_input);
    void context;
    if (change.base !== (body.count === 0n ? "initial" : "saved")) {
        return Records.HabitsStatus.Conflict;
    }
    if (change.records.habits.count !== 1n) {
        return Records.HabitsStatus.Invalid;
    }
    let snapshot: Records.HabitsRecords = change.records;
    snapshot.revision = "saved";
    if (!Wire.HabitsEncodeRecords(snapshot, nativeRef(body))) {
        return Records.HabitsStatus.Failed;
    }
    nativeSet(output, "saved");
    return Records.HabitsStatus.Ok;
}
export function Sync(context: NativePtr<void>, operation: s32, output: NativeRef<Records.HabitsSyncState>): Records.HabitsStatus {
    void context;
    void operation;
    nativeSet(output, { pending: false, revision: "" });
    syncs += 1n;
    return Records.HabitsStatus.Ok;
}
export function Answer(): s32 {
    Frames.SetHost({ records: { context: null, read: Read, commit: Commit }, links: nativeZero<Records.HabitsLinkStore>(), context: null, account: null, entity: null, sync: Sync });
    nativeSet(nativeRef<s32>(Frames.today), 20261016n);
    nativeSet(nativeRef<s64>(Frames.now), 1792152000n);
    Frames.Load();
    Frames.BeginEdit(-1n);
    {
        let draft: HabitsEditFrame = Frames.ReadEdit();
        if (!(Frames.page === Frames.PAGE_EDIT && draft.is_new)) {
            let cleanup_return_0: s32 = 1n;
            {
                VecFree(body);
                Wire.HabitsResetWireStorage(nativeRef(read_storage));
            }
            return cleanup_return_0;
        }
        if (draft.name !== "") {
            let cleanup_return_1: s32 = 2n;
            {
                VecFree(body);
                Wire.HabitsResetWireStorage(nativeRef(read_storage));
            }
            return cleanup_return_1;
        }
        if (draft.reminder_hour !== -1n) {
            let cleanup_return_2: s32 = 3n;
            {
                VecFree(body);
                Wire.HabitsResetWireStorage(nativeRef(read_storage));
            }
            return cleanup_return_2;
        }
        if (!(draft.repeat === Rules.HABIT_REPEAT_WEEKLY && draft.weekdays === 127n)) {
            let cleanup_return_3: s32 = 4n;
            {
                VecFree(body);
                Wire.HabitsResetWireStorage(nativeRef(read_storage));
            }
            return cleanup_return_3;
        }
    }
    if (Frames.HasUnsaved()) {
        let cleanup_return_4: s32 = 5n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_4;
    }
    if (!(!Frames.SaveEditor() && Frames.ReadEdit().name_error === 1n)) {
        let cleanup_return_5: s32 = 6n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_5;
    }
    Frames.StoreText("   \t ", nativeSlice(Frames.editor_name));
    if (!(!Frames.SaveEditor() && Frames.habit_count === 0n)) {
        let cleanup_return_6: s32 = 7n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_6;
    }
    Frames.StoreText("Test counter", nativeSlice(Frames.editor_name));
    Frames.StoreText("Only for testing", nativeSlice(Frames.editor_description));
    Frames.editor.counter_enabled = true;
    Frames.editor.counter_target = 250n;
    Frames.editor.sync_activity = 3n;
    Frames.editor.weekdays = 31n;
    Frames.editor.reminder_hour = 9n;
    if (!(Frames.SaveEditor() && s32(Frames.page) === Frames.PAGE_LIST)) {
        let cleanup_return_7: s32 = 8n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_7;
    }
    Frames.Load();
    if (s32(Frames.habit_count) !== 1n) {
        let cleanup_return_8: s32 = 9n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_8;
    }
    if (syncs !== 1n) {
        let cleanup_return_9: s32 = 10n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_9;
    }
    {
        let saved: NativePtr<Records.HabitsHabitRecord> = nativeAt(Frames.habits, 0n);
        if (!(nativePtrDeref(saved!).description === "Only for testing" && nativePtrDeref(saved!).counter_enabled && nativePtrDeref(saved!).counter_target === 250n && nativePtrDeref(saved!).sync_mode === 1n && nativePtrDeref(saved!).sync_activity === 3n && nativePtrDeref(saved!).reminder_hour === 9n && nativePtrDeref(saved!).weekdays === 31n && nativePtrDeref(saved!).schedules.count === 1n)) {
            let cleanup_return_10: s32 = 11n;
            {
                VecFree(body);
                Wire.HabitsResetWireStorage(nativeRef(read_storage));
            }
            return cleanup_return_10;
        }
    }
    Frames.BeginEdit(-1n);
    Frames.StoreText("Test counter", nativeSlice(Frames.editor_name));
    if (!(!Frames.SaveEditor() && Frames.ReadEdit().name_error === 2n)) {
        let cleanup_return_11: s32 = 12n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_11;
    }
    Frames.BeginEdit(0n);
    if (Frames.HasUnsaved()) {
        let cleanup_return_12: s32 = 13n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_12;
    }
    Frames.editor.name_focused = true;
    if (Frames.HasUnsaved()) {
        let cleanup_return_13: s32 = 14n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_13;
    }
    Frames.StoreText("Unsaved edit", nativeSlice(Frames.editor_name));
    if (!Frames.HasUnsaved()) {
        let cleanup_return_14: s32 = 15n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_14;
    }
    Frames.StoreText("Test counter", nativeSlice(Frames.editor_name));
    if (Frames.HasUnsaved()) {
        let cleanup_return_15: s32 = 16n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_15;
    }
    Frames.StoreText("Unsaved edit", nativeSlice(Frames.editor_name));
    if (!(!Frames.RequestLeave() && Frames.dialog === Frames.DIALOG_UNSAVED)) {
        let cleanup_return_16: s32 = 17n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_16;
    }
    Frames.EditConfirmation(1n);
    if (!(Frames.TakeLeaveResult() === -1n && Frames.ReadEdit().name === "Unsaved edit")) {
        let cleanup_return_17: s32 = 18n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_17;
    }
    if (Frames.RequestLeave()) {
        let cleanup_return_18: s32 = 19n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_18;
    }
    Frames.EditConfirmation(3n);
    if (!(Frames.TakeLeaveResult() === 1n && s32(Frames.page) === Frames.PAGE_LIST)) {
        let cleanup_return_19: s32 = 20n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_19;
    }
    Frames.BeginEdit(0n);
    Frames.editor.counter_enabled = false;
    Frames.editor.repeat = Rules.HABIT_REPEAT_DAILY;
    Frames.editor.weekdays = 0n;
    Frames.editor.reminder_hour = -1n;
    nativeSet(nativeRef<s32>(Frames.today), Frames.today + 1n);
    if (!Frames.SaveEditor()) {
        let cleanup_return_20: s32 = 21n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_20;
    }
    Frames.Load();
    {
        let saved: NativePtr<Records.HabitsHabitRecord> = nativeAt(Frames.habits, 0n);
        if (!(!nativePtrDeref(saved!).counter_enabled && nativePtrDeref(saved!).sync_activity === 3n && nativePtrDeref(saved!).reminder_hour === -1n && nativePtrDeref(saved!).schedules.count === 2n && nativeAt(nativePtrDeref(saved!).schedules, 1n).repeat === Rules.HABIT_REPEAT_DAILY)) {
            let cleanup_return_21: s32 = 22n;
            {
                VecFree(body);
                Wire.HabitsResetWireStorage(nativeRef(read_storage));
            }
            return cleanup_return_21;
        }
    }
    Frames.BeginEdit(0n);
    Frames.editor.repeat = Rules.HABIT_REPEAT_FORMULA;
    Frames.StoreText("days %", nativeSlice(Frames.editor_formula));
    if (!(!Frames.SaveEditor() && s32(Frames.page) === Frames.PAGE_EDIT)) {
        let cleanup_return_22: s32 = 23n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_22;
    }
    if (s32(syncs) !== 2n) {
        let cleanup_return_23: s32 = 24n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_23;
    }
    Frames.BeginEdit(0n);
    Frames.StoreText("", nativeSlice(Frames.editor_name));
    Frames.RequestLeave();
    Frames.EditConfirmation(2n);
    if (!(Frames.TakeLeaveResult() === -1n && Frames.ReadEdit().name_error === 1n)) {
        let cleanup_return_24: s32 = 25n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_24;
    }
    Frames.StoreText("Saved changes", nativeSlice(Frames.editor_name));
    Frames.editor.counter_enabled = true;
    Frames.editor.counter_target = 0n;
    Frames.editor.custom_coins = true;
    Frames.editor.coin_halves = -4n;
    Frames.RequestLeave();
    Frames.EditConfirmation(2n);
    if (!(Frames.TakeLeaveResult() === 1n && s32(Frames.page) === Frames.PAGE_LIST)) {
        let cleanup_return_25: s32 = 26n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_25;
    }
    if (s32(syncs) !== 3n) {
        let cleanup_return_26: s32 = 27n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_26;
    }
    Frames.Load();
    Frames.BeginEdit(0n);
    let draft: HabitsEditFrame = Frames.ReadEdit();
    if (!(draft.name === "Saved changes" && draft.counter_enabled && draft.counter_target === 0n && draft.custom_coins && draft.coin_halves === -4n)) {
        let cleanup_return_27: s32 = 28n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_27;
    }
    if (Frames.HasUnsaved()) {
        let cleanup_return_28: s32 = 29n;
        {
            VecFree(body);
            Wire.HabitsResetWireStorage(nativeRef(read_storage));
        }
        return cleanup_return_28;
    }
    let cleanup_return_29: s32 = 42n;
    {
        VecFree(body);
        Wire.HabitsResetWireStorage(nativeRef(read_storage));
    }
    return cleanup_return_29;
}
export declare const AnswerExport: ProgramExport<typeof Answer, "Answer">;
