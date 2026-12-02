import { nativeZero } from "ziran:contracts";
import { HABIT_DIFFICULTY_EASY, HABIT_DIFFICULTY_MEDIUM, HABIT_DIFFICULTY_VERY_HARD, HABIT_DIFFICULTY_COUNT, HABIT_REWARD_PRICE_MAX } from "habit_model_types";
import { HABIT_ICON_GIFT } from "habit_icons";
import { REWARD_ICON_COUNT } from "reward_icons";
import { AppCopyText, AppFormatS32, AppAppendText, AppTextFromCString } from "habit_text";

export const HABIT_COIN_HALVES_MAX = 19998n;
export const HABIT_COIN_DAILY = 3n;
export const HABIT_DAILY_REWARD_DAYS = 7n;
export function HabitCoinHalvesClamp(halves: s32): s32 {
    if (halves < -HABIT_COIN_HALVES_MAX) {
        return -HABIT_COIN_HALVES_MAX;
    }
    if (halves > HABIT_COIN_HALVES_MAX) {
        return HABIT_COIN_HALVES_MAX;
    }
    return halves;
}
export function HabitCoinParse(text: string, halves: NativeRef<s32>): boolean {
    if (text.count === 0n) {
        return false;
    }
    let index: s64 = 0n;
    let negative: boolean = nativeAt(text, 0n) === 45n;
    if (negative) {
        index += 1n;
    }
    let start: s64 = index;
    let whole: s32 = 0n;
    while (index < text.count && nativeAt(text, index) >= 48n && nativeAt(text, index) <= 57n) {
        whole = whole * 10n + s32(nativeAt(text, index)) - 48n;
        if (whole > 9999n) {
            return false;
        }
        index += 1n;
    }
    if (index === start) {
        return false;
    }
    let odd: s32 = 0n;
    if (index < text.count) {
        if (nativeAt(text, index) !== 46n || index + 2n !== text.count) {
            return false;
        }
        if (nativeAt(text, index + 1n) === 53n) {
            odd = 1n;
        } else if (nativeAt(text, index + 1n) !== 48n) {
            return false;
        }
        index += 2n;
    }
    let value: s32 = whole * 2n + odd;
    if (index !== text.count || value > HABIT_COIN_HALVES_MAX) {
        return false;
    }
    nativeSet(halves, negative ? -value : value);
    return true;
}
export function HabitCoinText(halves: s32, output: NativeSlice<u8>): string {
    let absolute: s32 = halves < 0n ? -halves : halves;
    AppCopyText(halves < 0n ? "-" : "", output);
    let digits: NativeArray<u8, 16n> = nativeZero<NativeArray<u8, 16n>>();
    AppFormatS32(absolute / 2n, nativeSlice(digits));
    AppAppendText(AppTextFromCString(nativeRef(nativeAt(digits, 0n)), 16n), output);
    if (absolute % 2n !== 0n) {
        AppAppendText(".5", output);
    }
    return AppTextFromCString(nativeRef(nativeAt(output, 0n)), s32(output.count));
}
export function HabitDifficultyClamp(difficulty: s32): s32 {
    if (difficulty === HABIT_DIFFICULTY_EASY) {
        return HABIT_DIFFICULTY_EASY;
    }
    if (difficulty < HABIT_DIFFICULTY_MEDIUM) {
        return HABIT_DIFFICULTY_MEDIUM;
    }
    if (difficulty > HABIT_DIFFICULTY_VERY_HARD) {
        return HABIT_DIFFICULTY_VERY_HARD;
    }
    return difficulty;
}
export function HabitDifficultyHalfCoins(difficulty: s32): s32 {
    let level: s32 = HabitDifficultyClamp(difficulty);
    if (level === HABIT_DIFFICULTY_EASY) {
        return 1n;
    }
    return (level + 1n) * 2n;
}
export function HabitDifficultyAt(index: s32): s32 {
    if (index <= 0n) {
        return HABIT_DIFFICULTY_EASY;
    }
    if (index >= HABIT_DIFFICULTY_COUNT - 1n) {
        return HABIT_DIFFICULTY_VERY_HARD;
    }
    return index - 1n;
}
export function HabitDifficultyIndex(difficulty: s32): s32 {
    let level: s32 = HabitDifficultyClamp(difficulty);
    if (level === HABIT_DIFFICULTY_EASY) {
        return 0n;
    }
    return level + 1n;
}
export function HabitRewardIconClamp(icon: s32): s32 {
    if (icon < 1n || icon > REWARD_ICON_COUNT) {
        return HABIT_ICON_GIFT;
    }
    return icon;
}
export function HabitRewardPriceClamp(price: s32): s32 {
    if (price < 1n) {
        return 1n;
    }
    if (price > HABIT_REWARD_PRICE_MAX) {
        return HABIT_REWARD_PRICE_MAX;
    }
    return price;
}
export function HabitDailyRewardCoins(day: s32): s32 {
    if (day >= HABIT_DAILY_REWARD_DAYS) {
        return 3n;
    }
    return 1n;
}
export function HabitDailyRewardDay(days_in_a_row: s32): s32 {
    if (days_in_a_row < 1n) {
        return 1n;
    }
    return (days_in_a_row - 1n) % HABIT_DAILY_REWARD_DAYS + 1n;
}
