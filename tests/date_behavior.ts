import type { ProgramExport } from "ziran:contracts";
import { HabitDayIndexAgo } from "habit_date";

export function Answer(): s32 {
    if (HabitDayIndexAgo(2024n, 3n, 1n, 1n) !== 20240229n) {
        return 1n;
    }
    if (HabitDayIndexAgo(2025n, 1n, 1n, 1n) !== 20241231n) {
        return 2n;
    }
    if (HabitDayIndexAgo(2026n, 9n, 26n, 0n) !== 20260926n) {
        return 3n;
    }
    if (HabitDayIndexAgo(2026n, 2n, 30n, 1n) !== 0n) {
        return 4n;
    }
    if (HabitDayIndexAgo(1970n, 1n, 1n, 1n) !== 0n) {
        return 5n;
    }
    return 42n;
}
export declare const AnswerExport: ProgramExport<typeof Answer, "Answer">;
