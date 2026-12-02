import { nativeZero } from "ziran:contracts";
import * as Frames from "frames";
import * as Records from "habits_records";
import * as Dates from "std/date_parse";
import * as Number from "std/number_text";
import { AppCopyText } from "habit_text";
import { HABIT_LINK_WIM_HOF, HABIT_LINK_SUN_SALUTATION } from "link_rules";
import { HABIT_ANSWER_TIME, HABIT_GOAL_AT_MOST, HABIT_ANSWER_NUMBER, HABIT_GOAL_ABOVE_AVERAGE, HABIT_ANSWER_YES_NO, HABIT_GOAL_YES, HABIT_ANSWER_TEXT, HABIT_GOAL_AT_LEAST, HABITS_SCREEN_HISTORY, HABIT_WEEKLY_INITIAL_DAYS, HABIT_VIEW_WEEKLY, HABIT_VIEW_CALENDAR } from "habit_model_types";
import { HABIT_CHANGE_CREATED, HABIT_CHANGE_QUESTION_GOAL } from "habit_changes";
import { HABIT_ICON_SODA, HABIT_ICON_GIFT, HABIT_ICON_ICE_CREAM } from "habit_icons";
import { Rectangle } from "kryon/geometry";

let coordinate: NativeArray<u8, 32n> = nativeZero<NativeArray<u8, 32n>>();
function FirstDay(horizontal: boolean): string {
    let cell: Rectangle = Frames.list.first_day;
    if (((Frames.page !== Frames.PAGE_LIST || Frames.dialog !== Frames.DIALOG_NONE) || cell.width <= 0.0) || cell.height <= 0.0) {
        return "";
    }
    let center: float32 = horizontal ? cell.x + cell.width / 2.0 : cell.y + cell.height / 2.0;
    return Number.FormatDecimal(float64(center), 6n, nativeSlice(coordinate));
}
function LoadPreview(): boolean {
    Frames.UpdateClock();
    Frames.Load();
    return Frames.status === Records.HabitsStatus.Ok;
}
function CommitPreview(patch: Records.HabitsRecords): boolean {
    let store: Records.HabitsRecordStore = Frames.record_store;
    if (store.commit === null) {
        return false;
    }
    let identity: NativeArray<u8, 64n> = nativeZero<NativeArray<u8, 64n>>();
    let revision: string = "";
    patch.initialized = true;
    let status: Records.HabitsStatus = store.commit!(store.context, { base: Frames.snapshot.revision, id: Frames.WriteRecordId("preview", nativeSlice(identity)), records: patch }, nativeRef(revision));
    if (status !== Records.HabitsStatus.Ok) {
        return false;
    }
    Frames.Load();
    return Frames.status === Records.HabitsStatus.Ok;
}
function PreviewHabit(id: string, name: string, order: s32, red: s32, green: s32, blue: s32): Records.HabitsHabitRecord {
    return { id: id, name: name, description: "", color_r: red, color_g: green, color_b: blue, sort_order: order, sync_mode: 0n, sync_activity: 0n, counter_enabled: false, counter_target: 1n, weekdays: 0n, reminder_hour: -1n, deactivated: false, icon: 0n, difficulty: 0n, custom_coins: false, coin_halves: 0n, coins_from: Frames.today, schedules: nativeZero<NativeSlice<Records.HabitsScheduleRecord>>(), questions: nativeZero<NativeSlice<Records.HabitsQuestionRecord>>(), span: false, span_goal: { kind: 0n, low: 0n, high: 0n }, updated_at: Frames.now, deleted_at: 0n };
}
function PreviewDay(id: string, offset: s32, count: s32): Records.HabitsDayRecord {
    return { habit_id: id, local_date: Frames.Ago(offset), completed: count > 0n, count: count, session_count: 0n, updated_at: Frames.now, completion_minute: 0n };
}
function SeedOverview(): boolean {
    let rows: NativeArray<Records.HabitsHabitRecord, 7n> = nativeZero<NativeArray<Records.HabitsHabitRecord, 7n>>();
    let count: s32 = 0n;
    if (Frames.habit_count === 0n) {
        nativeSet(rows, 0n, PreviewHabit("meditation", Frames.Locale("default_meditation_name"), 0n, 126n, 183n, 230n));
        nativeAt(rows, 0n).description = Frames.Locale("default_meditation_description");
        count = 1n;
    } else {
        nativeSet(rows, 0n, nativePtrDeref(nativeAt(Frames.habits, 0n)!));
        count = 1n;
    }
    nativeAt(rows, 0n).sync_mode = 1n;
    nativeAt(rows, 0n).sync_activity = HABIT_LINK_WIM_HOF | 2n;
    nativeAt(rows, 0n).counter_enabled = false;
    nativeAt(rows, 0n).updated_at = Frames.now;
    let starter: boolean = Frames.habit_count === 0n || nativeAt(rows, 0n).id === "meditation" && (Frames.habit_count === 1n || Frames.habit_count <= 3n && nativePtrDeref(nativeAt(Frames.habits, 1n)!).id === "yoga" && (Frames.habit_count === 2n || nativePtrDeref(nativeAt(Frames.habits, 2n)!).id === "exercise"));
    if (starter) {
        if (Frames.habit_count >= 2n) {
            nativeSet(rows, 1n, nativePtrDeref(nativeAt(Frames.habits, 1n)!));
        } else {
            nativeSet(rows, 1n, PreviewHabit("yoga", Frames.Locale("default_yoga_name"), 1n, 239n, 178n, 102n));
            nativeAt(rows, 1n).description = Frames.Locale("default_yoga_description");
            nativeAt(rows, 1n).sync_mode = 1n;
            nativeAt(rows, 1n).sync_activity = HABIT_LINK_SUN_SALUTATION;
        }
        nativeSet(rows, 2n, PreviewHabit("preview-sit-ups", "Sit ups", 2n, 180n, 130n, 220n));
        nativeSet(rows, 3n, PreviewHabit("preview-push-ups", "Push ups", 3n, 100n, 190n, 155n));
        nativeSet(rows, 4n, PreviewHabit("preview-cold-shower", "Cold Shower", 4n, 75n, 170n, 155n));
        nativeSet(rows, 5n, PreviewHabit("preview-jumping-rope", "Jumping Rope", 5n, 195n, 90n, 130n));
        count = 6n;
        if (Frames.habit_count === 3n) {
            nativeSet(rows, 6n, nativePtrDeref(nativeAt(Frames.habits, 2n)!));
            nativeAt(rows, 6n).deleted_at = Frames.now;
            nativeAt(rows, 6n).updated_at = Frames.now;
            count = 7n;
        }
    } else if (Frames.habit_count > 2n) {
        nativeSet(rows, 1n, nativePtrDeref(nativeAt(Frames.habits, 2n)!));
        nativeAt(rows, 1n).updated_at = Frames.now;
        count = 2n;
    }
    if (starter || Frames.habit_count > 2n) {
        let counter: s64 = starter ? 2n : 1n;
        nativeAt(rows, counter).counter_enabled = true;
        nativeAt(rows, counter).description = "Counter test fixture";
    }
    let offsets: NativeArray<s32, 18n> = [0n, 1n, 2n, 4n, 5n, 7n, 8n, 10n, 12n, 13n, 15n, 17n, 18n, 20n, 21n, 24n, 25n, 27n];
    let totals: NativeArray<s32, 18n> = [2n, 1n, 1n, 3n, 1n, 1n, 2n, 1n, 1n, 2n, 1n, 1n, 2n, 1n, 3n, 1n, 1n, 2n];
    let days: NativeArray<Records.HabitsDayRecord, 18n> = nativeZero<NativeArray<Records.HabitsDayRecord, 18n>>();
    for (let index: s64 = 0n; index < offsets.count; index += 1n) {
        nativeSet(days, index, PreviewDay(nativeAt(rows, 0n).id, nativeAt(offsets, index), nativeAt(totals, index)));
    }
    let settings: NativeArray<Records.HabitsSettingRecord, 1n> = [{ key: "habits_guide_seen", value: "1", updated_at: Frames.now }];
    return CommitPreview({ revision: "", initialized: false, habits: nativeSlice(rows, 0n, count), days: nativeSlice(days), entries: nativeZero<NativeSlice<Records.HabitsEntryRecord>>(), changes: nativeZero<NativeSlice<Records.HabitsChangeRecord>>(), rewards: nativeZero<NativeSlice<Records.HabitsRewardRecord>>(), wallet: nativeZero<NativeSlice<Records.HabitsWalletRecord>>(), settings: nativeSlice(settings) });
}
function SeedShowcase(): boolean {
    if (Frames.habit_count < 6n) {
        return false;
    }
    let names: NativeArray<string, 4n> = ["Evening walk", "Stretching", "Cold shower", "Journaling"];
    let descriptions: NativeArray<string, 4n> = ["Twenty minutes outside", "Morning mobility", "Finish cold for thirty seconds", "Three lines before bed"];
    let days_by_habit: NativeArray<NativeArray<s32, 7n>, 6n> = [[0n, 1n, 2n, 3n, 4n, 5n, 6n], [0n, 1n, 3n, 4n, 6n, -1n, -1n], [1n, 2n, 3n, 4n, 5n, 6n, -1n], [0n, 1n, 2n, 3n, 5n, -1n, -1n], [0n, 2n, 4n, 6n, -1n, -1n, -1n], [1n, 2n, 3n, 5n, 6n, -1n, -1n]];
    let rows: NativeArray<Records.HabitsHabitRecord, 4n> = nativeZero<NativeArray<Records.HabitsHabitRecord, 4n>>();
    let index_last: s64 = rows.count - 1n;
    for (let index: s64 = 0n; index <= index_last; index += 1n) {
        nativeSet(rows, index, nativePtrDeref(nativeAt(Frames.habits, index + 2n)!));
        nativeAt(rows, index).name = nativeAt(names, index);
        nativeAt(rows, index).description = nativeAt(descriptions, index);
        nativeAt(rows, index).updated_at = Frames.now;
    }
    nativeAt(rows, 0n).counter_enabled = false;
    let days: NativeArray<Records.HabitsDayRecord, 42n> = nativeZero<NativeArray<Records.HabitsDayRecord, 42n>>();
    let count: s32 = 0n;
    for (let index: s64 = 0n; index < days_by_habit.count; index += 1n) {
        for (const offset of nativeAt(days_by_habit, index)) {
            if (offset >= 0n) {
                nativeSet(days, count, PreviewDay(nativePtrDeref(nativeAt(Frames.habits, index)!).id, offset, 1n));
                count += 1n;
            }
        }
    }
    return CommitPreview({ revision: "", initialized: false, habits: nativeSlice(rows), days: nativeSlice(days, 0n, count), entries: nativeZero<NativeSlice<Records.HabitsEntryRecord>>(), changes: nativeZero<NativeSlice<Records.HabitsChangeRecord>>(), rewards: nativeZero<NativeSlice<Records.HabitsRewardRecord>>(), wallet: nativeZero<NativeSlice<Records.HabitsWalletRecord>>(), settings: nativeZero<NativeSlice<Records.HabitsSettingRecord>>() });
}
function PreviewQuestions(): NativeArray<Records.HabitsQuestionRecord, 4n> {
    return [{ id: 1782200000n, answer_type: HABIT_ANSWER_TIME, text: "When did I start eating?", goal: { kind: HABIT_GOAL_AT_MOST, low: 0n, high: 480n } }, { id: 1782200001n, answer_type: HABIT_ANSWER_NUMBER, text: "Plates", goal: { kind: HABIT_GOAL_ABOVE_AVERAGE, low: 0n, high: 0n } }, { id: 1782200002n, answer_type: HABIT_ANSWER_YES_NO, text: "Ate fruit?", goal: { kind: HABIT_GOAL_YES, low: 0n, high: 0n } }, { id: 1782200003n, answer_type: HABIT_ANSWER_TEXT, text: "What did I eat first?", goal: { kind: 0n, low: 0n, high: 0n } }];
}
function SeedCounter(zero: boolean, ask: boolean): boolean {
    if (Frames.habit_count <= 2n) {
        return false;
    }
    let rows: NativeArray<Records.HabitsHabitRecord, 1n> = [nativePtrDeref(nativeAt(Frames.habits, 2n)!)];
    nativeAt(rows, 0n).counter_enabled = true;
    nativeAt(rows, 0n).counter_target = zero ? 0n : 3n;
    nativeAt(rows, 0n).updated_at = Frames.now;
    if (zero) {
        nativeAt(rows, 0n).custom_coins = true;
        nativeAt(rows, 0n).coin_halves = -4n;
    }
    let questions: NativeArray<Records.HabitsQuestionRecord, 4n> = PreviewQuestions();
    if (ask) {
        nativeAt(questions, 0n).goal.high = 510n;
        nativeAt(rows, 0n).questions = nativeSlice(questions);
    }
    let id: string = nativePtrDeref(nativeAt(Frames.habits, 2n)!).id;
    let days: NativeArray<Records.HabitsDayRecord, 4n> = [PreviewDay(id, 0n, zero ? 0n : 3n), PreviewDay(id, 1n, 1n), PreviewDay(id, 2n, 12n), PreviewDay(id, 4n, 2n)];
    return CommitPreview({ revision: "", initialized: false, habits: nativeSlice(rows), days: nativeSlice(days), entries: nativeZero<NativeSlice<Records.HabitsEntryRecord>>(), changes: nativeZero<NativeSlice<Records.HabitsChangeRecord>>(), rewards: nativeZero<NativeSlice<Records.HabitsRewardRecord>>(), wallet: nativeZero<NativeSlice<Records.HabitsWalletRecord>>(), settings: nativeZero<NativeSlice<Records.HabitsSettingRecord>>() });
}
function PreviewTime(offset: s32, minute: s32): s64 {
    let date: s32 = Frames.Ago(offset);
    let civil: s64 = Dates.DaysFromCivil(date / 10000n, date / 100n % 100n, date % 100n);
    return civil * 86400n + s64(minute) * 60n - Frames.zone_offset;
}
function SeedEntries(): boolean {
    if (Frames.habit_count < 5n) {
        return false;
    }
    let rows: NativeArray<Records.HabitsHabitRecord, 2n> = [nativePtrDeref(nativeAt(Frames.habits, 3n)!), nativePtrDeref(nativeAt(Frames.habits, 4n)!)];
    let questions: NativeArray<Records.HabitsQuestionRecord, 4n> = PreviewQuestions();
    nativeAt(rows, 0n).name = "First meal";
    nativeAt(rows, 0n).questions = nativeSlice(questions);
    nativeAt(rows, 0n).updated_at = Frames.now;
    nativeAt(rows, 1n).name = "Fasting window";
    nativeAt(rows, 1n).span = true;
    nativeAt(rows, 1n).span_goal = { kind: HABIT_GOAL_AT_LEAST, low: 16n * 60n, high: 0n };
    nativeAt(rows, 1n).counter_enabled = false;
    nativeAt(rows, 1n).updated_at = Frames.now;
    let times: NativeArray<s32, 14n> = [-1n, 430n, 465n, 485n, -1n, 415n, 450n, 440n, 495n, -1n, 425n, 460n, 445n, 470n];
    let foods: NativeArray<string, 3n> = ["Oatmeal", "Eggs", "Fruit"];
    let plates: NativeArray<string, 3n> = ["1", "2", "3"];
    let starts: NativeArray<s32, 14n> = [-1n, 1200n, 1230n, 1190n, 1260n, -1n, 1215n, 1205n, 1250n, 1195n, -1n, 1220n, 1240n, 1210n];
    let ends: NativeArray<s32, 14n> = [-1n, 2160n, 2100n, 2190n, 2040n, -1n, 2175n, 2160n, 2130n, 2205n, -1n, 2145n, 2080n, 2170n];
    let entries: NativeArray<Records.HabitsEntryRecord, 27n> = nativeZero<NativeArray<Records.HabitsEntryRecord, 27n>>();
    let meal_ids: NativeArray<NativeArray<u8, 64n>, 14n> = nativeZero<NativeArray<NativeArray<u8, 64n>, 14n>>();
    let fasting_ids: NativeArray<NativeArray<u8, 64n>, 14n> = nativeZero<NativeArray<NativeArray<u8, 64n>, 14n>>();
    let days: NativeArray<Records.HabitsDayRecord, 26n> = nativeZero<NativeArray<Records.HabitsDayRecord, 26n>>();
    let times_text: NativeArray<NativeArray<u8, 5n>, 14n> = nativeZero<NativeArray<NativeArray<u8, 5n>, 14n>>();
    let answers: NativeArray<NativeArray<Records.HabitsAnswerRecord, 4n>, 14n> = nativeZero<NativeArray<NativeArray<Records.HabitsAnswerRecord, 4n>, 14n>>();
    let count: s32 = 0n;
    for (let offset: s32 = s32(1n); offset <= 13n; offset += 1n) {
        let date: s32 = Frames.Ago(offset);
        if (nativeAt(times, offset) >= 0n) {
            for (let question: s64 = 0n; question < questions.count; question += 1n) {
                let value: Records.HabitsQuestionRecord = nativeAt(questions, question);
                nativeSet(nativeAt(answers, offset), question, { id: value.id, answer_type: value.answer_type, question: value.text, value: "" });
            }
            nativeAt(nativeAt(answers, offset), 0n).value = Frames.WriteClockText(nativeAt(times, offset), nativeSlice(nativeAt(times_text, offset)));
            nativeAt(nativeAt(answers, offset), 1n).value = nativeAt(plates, offset % 3n);
            nativeAt(nativeAt(answers, offset), 2n).value = offset % 2n === 0n ? "yes" : "no";
            nativeAt(nativeAt(answers, offset), 3n).value = nativeAt(foods, offset % 3n);
            let at: s64 = PreviewTime(offset, nativeAt(times, offset));
            nativeSet(entries, count, { id: Frames.WriteRecordId("meal", nativeSlice(nativeAt(meal_ids, offset))), habit_id: nativeAt(rows, 0n).id, local_date: date, started_at: at, ended_at: at, start_minute: 0n, answers: nativeSlice(nativeAt(answers, offset)), updated_at: Frames.now, deleted_at: 0n });
            nativeSet(days, count, PreviewDay(nativeAt(rows, 0n).id, offset, 1n));
            count += 1n;
        }
        if (nativeAt(starts, offset) >= 0n) {
            nativeSet(entries, count, { id: Frames.WriteRecordId("fast", nativeSlice(nativeAt(fasting_ids, offset))), habit_id: nativeAt(rows, 1n).id, local_date: date, started_at: PreviewTime(offset, nativeAt(starts, offset)), ended_at: PreviewTime(offset, nativeAt(ends, offset)), start_minute: 0n, answers: nativeZero<NativeSlice<Records.HabitsAnswerRecord>>(), updated_at: Frames.now, deleted_at: 0n });
            nativeSet(days, count, PreviewDay(nativeAt(rows, 1n).id, offset, 1n));
            count += 1n;
        }
    }
    nativeSet(entries, count, { id: "preview-fast-running", habit_id: nativeAt(rows, 1n).id, local_date: Frames.today, started_at: Frames.now, ended_at: 0n, start_minute: 0n, answers: nativeZero<NativeSlice<Records.HabitsAnswerRecord>>(), updated_at: Frames.now, deleted_at: 0n });
    let changes: NativeArray<Records.HabitsChangeRecord, 3n> = [{ id: "preview-meal-created", habit_id: nativeAt(rows, 0n).id, changed_at: PreviewTime(29n, 600n), kind: HABIT_CHANGE_CREATED, question: 0n, question_text: "", old_value: "", new_value: "", updated_at: Frames.now, deleted_at: 0n }, { id: "preview-meal-goal", habit_id: nativeAt(rows, 0n).id, changed_at: PreviewTime(7n, 720n), kind: HABIT_CHANGE_QUESTION_GOAL, question: nativeAt(questions, 0n).id, question_text: nativeAt(questions, 0n).text, old_value: "2:0:510:3", new_value: "2:0:480:3", updated_at: Frames.now, deleted_at: 0n }, { id: "preview-fast-created", habit_id: nativeAt(rows, 1n).id, changed_at: PreviewTime(29n, 600n), kind: HABIT_CHANGE_CREATED, question: 0n, question_text: "", old_value: "", new_value: "", updated_at: Frames.now, deleted_at: 0n }];
    return CommitPreview({ revision: "", initialized: false, habits: nativeSlice(rows), days: nativeSlice(days, 0n, count), entries: nativeSlice(entries, 0n, count + 1n), changes: nativeSlice(changes), rewards: nativeZero<NativeSlice<Records.HabitsRewardRecord>>(), wallet: nativeZero<NativeSlice<Records.HabitsWalletRecord>>(), settings: nativeZero<NativeSlice<Records.HabitsSettingRecord>>() });
}
function SeedShop(): boolean {
    let names: NativeArray<string, 6n> = ["Soda", "Movie night", "Pizza", "Ice cream", "Sleep in", "New book"];
    let icons: NativeArray<s32, 6n> = [HABIT_ICON_SODA, HABIT_ICON_GIFT, HABIT_ICON_GIFT, HABIT_ICON_ICE_CREAM, HABIT_ICON_GIFT, HABIT_ICON_GIFT];
    let reward_ids: NativeArray<NativeArray<u8, 64n>, 6n> = nativeZero<NativeArray<NativeArray<u8, 64n>, 6n>>();
    let purchase_ids: NativeArray<NativeArray<u8, 64n>, 12n> = nativeZero<NativeArray<NativeArray<u8, 64n>, 12n>>();
    let rewards: NativeArray<Records.HabitsRewardRecord, 6n> = nativeZero<NativeArray<Records.HabitsRewardRecord, 6n>>();
    let purchases: NativeArray<Records.HabitsWalletRecord, 12n> = nativeZero<NativeArray<Records.HabitsWalletRecord, 12n>>();
    for (let index: s32 = s32(0n); index <= 5n; index += 1n) {
        let id: string = Frames.WriteRecordId("reward", nativeSlice(nativeAt(reward_ids, index)));
        let price: s32 = 5n + index * 3n;
        nativeSet(rewards, index, { id: id, name: nativeAt(names, index), price: price, icon: nativeAt(icons, index), updated_at: Frames.now, deleted_at: 0n });
        for (let purchase: s32 = index * 2n; purchase <= index * 2n + 1n; purchase += 1n) {
            nativeSet(purchases, purchase, { id: Frames.WriteRecordId("purchase", nativeSlice(nativeAt(purchase_ids, purchase))), kind: Records.HABITS_WALLET_SPENT, reward_id: id, name: nativeAt(names, index), coins: s64(price), at: Frames.now, local_date: Frames.today, updated_at: Frames.now, deleted_at: 0n });
        }
    }
    return CommitPreview({ revision: "", initialized: false, habits: nativeZero<NativeSlice<Records.HabitsHabitRecord>>(), days: nativeZero<NativeSlice<Records.HabitsDayRecord>>(), entries: nativeZero<NativeSlice<Records.HabitsEntryRecord>>(), changes: nativeZero<NativeSlice<Records.HabitsChangeRecord>>(), rewards: nativeSlice(rewards), wallet: nativeSlice(purchases), settings: nativeZero<NativeSlice<Records.HabitsSettingRecord>>() });
}
function OpenHistory(index: s32, view: s32): boolean {
    if (index >= Frames.habit_count) {
        return false;
    }
    Frames.Select(index);
    Frames.list.screen_mode = HABITS_SCREEN_HISTORY;
    Frames.list.view_mode = view;
    Frames.list.weekly_days = HABIT_WEEKLY_INITIAL_DAYS;
    return true;
}
function OpenStats(index: s32, scroll: s32): boolean {
    if (index >= Frames.habit_count) {
        return false;
    }
    Frames.Select(index);
    Frames.BeginStats();
    Frames.stats.scroll = scroll;
    return true;
}
function OpenEntryPreview(): void {
    Frames.Activate(3n, Frames.today);
    Frames.OpenEntry(-1n, 0n);
    nativeSet(Frames.entry_times, 0n, 7n * 60n + 40n);
    AppCopyText("2", nativeSlice(nativeAt(Frames.entry_answers, 1n).value));
    Frames.entry.cursor = 1n;
    Frames.entry.anchor = 1n;
    AppCopyText("yes", nativeSlice(nativeAt(Frames.entry_answers, 2n).value));
    AppCopyText("Oatmeal with berries", nativeSlice(nativeAt(Frames.entry_answers, 3n).value));
}
function OpenPreview(scene: string): boolean {
    Frames.ListOverview();
    if (scene.count >= 13n && nativeSlice(scene, 0n, 13n) === "habits_guide_") {
        let value: string = nativeSlice(scene, 13n);
        let start: s64 = 0n;
        while (start < value.count && (nativeAt(value, start) === 32n || nativeAt(value, start) === 9n)) {
            start += 1n;
        }
        if (start < value.count && nativeAt(value, start) === 43n) {
            start += 1n;
        }
        let [step, consumed] = Number.IntegerPrefix(nativeSlice(value, start));
        if ((consumed === 0n || step < 0n) || step > 2147483647n) {
            step = 0n;
        } else if (step > 6n) {
            step = 6n;
        }
        Frames.PreviewGuide(s32(step), value === "empty");
        return true;
    }
    if (scene === "habits" || scene === "habits_overview") {
        return true;
    }
    if (scene === "promo_habits") {
        return SeedShowcase();
    }
    if (scene === "habits_shop") {
        if (!SeedShop()) {
            return false;
        }
        Frames.BeginShop();
        return true;
    }
    if (scene === "statistics" || scene === "habits_stats") {
        return OpenStats(0n, 0n);
    }
    if (scene === "habit_edit") {
        Frames.BeginEdit(-1n);
        return true;
    }
    if (scene === "calendar_meditation" || scene === "habit_week") {
        return OpenHistory(0n, scene === "habit_week" ? HABIT_VIEW_WEEKLY : HABIT_VIEW_CALENDAR);
    }
    if (scene === "habit_session_day") {
        if (Frames.habit_count === 0n) {
            return false;
        }
        Frames.Activate(0n, Frames.today);
        Frames.OpenDay();
        return true;
    }
    if ((((scene === "habit_counts" || scene === "habit_count_calendar") || scene === "habit_count_dialog") || scene === "habit_count_zero") || scene === "habit_count_questions") {
        if (!SeedCounter(scene === "habit_count_zero", scene === "habit_count_questions")) {
            return false;
        }
        if (scene === "habit_count_calendar") {
            return OpenHistory(2n, HABIT_VIEW_CALENDAR);
        }
        Frames.Select(2n);
        if (scene !== "habit_counts") {
            Frames.Activate(2n, Frames.today);
            nativeSet(nativeRef<s32>(Frames.dialog), Frames.DIALOG_COUNT);
        }
        return true;
    }
    if (((((((scene === "habits_card" || scene === "habit_questions_dialog") || scene === "habit_edit_questions") || scene === "habit_edit_span") || scene === "habit_day_entries") || scene === "habit_span_day") || scene === "habit_question_stats") || scene === "habit_span_stats") {
        if (!SeedEntries()) {
            return false;
        }
        if (scene === "habits_card") {
            Frames.Select(4n);
            Frames.list.reveal_selected = true;
        } else if (scene === "habit_questions_dialog") {
            OpenEntryPreview();
        } else if (scene === "habit_edit_questions" || scene === "habit_edit_span") {
            Frames.BeginEdit(scene === "habit_edit_span" ? 4n : 3n);
            Frames.editor.scroll = 100000n;
        } else if (scene === "habit_day_entries" || scene === "habit_span_day") {
            if (scene === "habit_span_day") {
                Frames.Activate(4n, Frames.today);
            } else {
                Frames.Activate(3n, Frames.Ago(1n));
            }
            Frames.OpenDay();
        } else {
            return OpenStats(scene === "habit_span_stats" ? 4n : 3n, 100000n);
        }
        return true;
    }
    return false;
}
export function Apply(command: string): string {
    if (command === "help:page") {
        if (Frames.page === Frames.PAGE_STATS) {
            return "statistics";
        }
        if (s32(Frames.page) === Frames.PAGE_SHOP || s32(Frames.page) === Frames.PAGE_SHOP_STATS) {
            return "shop";
        }
        return "";
    }
    if (command === "web:open") {
        if (Frames.HasUnsaved()) {
            return "";
        }
        Frames.ListOverview();
        Frames.list.first_day = { x: 0.0, y: 0.0, width: 0.0, height: 0.0 };
        return "1";
    }
    if (command === "web:can-suspend") {
        return s32(Frames.page) === Frames.PAGE_LIST && Frames.dialog === Frames.DIALOG_NONE && !Frames.link_notice ? "1" : "0";
    }
    if (command === "web:first-day-x" || command === "web:first-day-y") {
        return FirstDay(command === "web:first-day-x");
    }
    if ((command.count <= 11n || nativeSlice(command, 0n, 11n) !== "screenshot:") || !LoadPreview()) {
        return "";
    }
    let scene: string = nativeSlice(command, 11n);
    if (scene === "seed") {
        return SeedOverview() ? "1" : "";
    }
    if (scene === "sync-review-local") {
        let rows: NativeArray<Records.HabitsHabitRecord, 1n> = [PreviewHabit("local-review-walk", "Local walk", 0n, 80n, 140n, 100n)];
        nativeAt(rows, 0n).counter_enabled = true;
        nativeAt(rows, 0n).coins_from = 0n;
        nativeAt(rows, 0n).updated_at = 1782300000n;
        return CommitPreview({ revision: "", initialized: false, habits: nativeSlice(rows), days: nativeZero<NativeSlice<Records.HabitsDayRecord>>(), entries: nativeZero<NativeSlice<Records.HabitsEntryRecord>>(), changes: nativeZero<NativeSlice<Records.HabitsChangeRecord>>(), rewards: nativeZero<NativeSlice<Records.HabitsRewardRecord>>(), wallet: nativeZero<NativeSlice<Records.HabitsWalletRecord>>(), settings: nativeZero<NativeSlice<Records.HabitsSettingRecord>>() }) ? "1" : "";
    }
    return OpenPreview(scene) ? "1" : "";
}
