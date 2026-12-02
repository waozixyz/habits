import { HABIT_ICON_LOTUS, HABIT_ICON_YOGA, HABIT_ICON_YIN_YANG, HABIT_ICON_LUNGS, HABIT_ICON_QUILL_PEN } from "habit_icons";

export const HABIT_LINK_WIM_HOF = 1n;
export const HABIT_LINK_MEDITATION = 2n;
export const HABIT_LINK_SUN_SALUTATION = 4n;
export const HABIT_LINK_PATTERNS = 8n;
export const HABIT_LINK_TAI_CHI = 16n;
export const HABIT_LINK_ASTRAL_PROJECTION = 32n;
export const HABIT_LINK_WORKOUT = 64n;
export const HABIT_LINK_WITHOUT_ROUNDS = 118n;
export const HABIT_LINK_DEFAULT_PRACTICES = 11n;
export const HABIT_LINK_DIARY = 16777216n;
export const HABIT_PRACTICE_COUNT = 8n;
export function HabitLinkSelect(current: s32, mask: s32, checked: boolean): s32 {
    if (!checked) {
        return current & ~mask;
    }
    if (mask === HABIT_LINK_DIARY) {
        return HABIT_LINK_DIARY;
    }
    if ((current & HABIT_LINK_DIARY) !== 0n) {
        return HABIT_LINK_DIARY;
    }
    return current | mask;
}
export function HabitLinkedIcon(sync_activity: s32): s32 {
    if ((sync_activity & HABIT_LINK_MEDITATION) !== 0n) {
        return HABIT_ICON_LOTUS;
    }
    if ((sync_activity & HABIT_LINK_SUN_SALUTATION) !== 0n) {
        return HABIT_ICON_YOGA;
    }
    if ((sync_activity & HABIT_LINK_TAI_CHI) !== 0n) {
        return HABIT_ICON_YIN_YANG;
    }
    if ((sync_activity & (HABIT_LINK_WIM_HOF | HABIT_LINK_PATTERNS)) !== 0n) {
        return HABIT_ICON_LUNGS;
    }
    if ((sync_activity & HABIT_LINK_DIARY) !== 0n) {
        return HABIT_ICON_QUILL_PEN;
    }
    return 0n;
}
export function HabitShownIcon(icon: s32, sync_activity: s32): s32 {
    if (icon !== 0n) {
        return icon;
    }
    return HabitLinkedIcon(sync_activity);
}
export function HabitPracticeMask(index: s32): s32 {
    let masks: NativeArray<s32, 8n> = [HABIT_LINK_WIM_HOF, HABIT_LINK_MEDITATION, HABIT_LINK_SUN_SALUTATION, HABIT_LINK_PATTERNS, HABIT_LINK_TAI_CHI, HABIT_LINK_ASTRAL_PROJECTION, HABIT_LINK_WORKOUT, HABIT_LINK_DIARY];
    if (index < 0n || index >= HABIT_PRACTICE_COUNT) {
        return 0n;
    }
    return nativeAt(masks, index);
}
export function HabitPracticeNameKey(index: s32): string {
    let keys: NativeArray<string, 8n> = ["exercise_wim_hof", "exercise_meditation", "exercise_sun_salutation", "exercise_patterns", "exercise_tai_chi", "exercise_astral_projection", "exercise_workout", "habit_link_diary"];
    if (index < 0n || index >= HABIT_PRACTICE_COUNT) {
        return "";
    }
    return nativeAt(keys, index);
}
