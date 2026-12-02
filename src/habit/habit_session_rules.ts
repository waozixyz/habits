import type { ProgramExport } from "ziran:contracts";

export interface HabitSessionSeconds extends NativeZeroInitialized {
    valid: boolean;
    seconds: s32;
}
export function habit_session_parse_seconds(value: string): HabitSessionSeconds {
    let invalid: HabitSessionSeconds = { valid: false, seconds: 0n };
    if (value.count === 0n || value.count > 3n) {
        return invalid;
    }
    let result: s32 = 0n;
    let index: s64 = 0n;
    while (index < s64(value.count)) {
        let digit: u8 = nativeAt(value, index);
        if (digit < 48n || digit > 57n) {
            return invalid;
        }
        result = result * 10n + s32(digit - 48n);
        index += 1n;
    }
    if (result === 0n) {
        return invalid;
    }
    return { valid: true, seconds: result };
}
export declare const habit_session_parse_secondsExport: ProgramExport<typeof habit_session_parse_seconds, "habit_session_parse_seconds">;
