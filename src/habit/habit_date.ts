import type { ProgramExport } from "ziran:contracts";
import { DateValid, DaysFromCivil, UtcDate, CivilFromUnix } from "std/date_parse";

export function HabitDayIndexAgo(year: s32, month: s32, day: s32, days_ago: s32): s32 {
    if ((!DateValid(year, month, day) || days_ago < 0n) || days_ago > 36500n) {
        return 0n;
    }
    let ordinal: s64 = DaysFromCivil(year, month, day);
    if (ordinal < s64(days_ago)) {
        return 0n;
    }
    let prior: UtcDate = CivilFromUnix((ordinal - s64(days_ago)) * 86400n);
    return prior.year * 10000n + prior.month * 100n + prior.day;
}
export declare const HabitDayIndexAgoExport: ProgramExport<typeof HabitDayIndexAgo, "HabitDayIndexAgo">;
