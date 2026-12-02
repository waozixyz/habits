import type { ProgramExport } from "ziran:contracts";
import { HabitSessionSeconds, habit_session_parse_seconds } from "habit_session_rules";

export function Answer(): s32 {
    let one: HabitSessionSeconds = habit_session_parse_seconds("1");
    if (!one.valid || one.seconds !== 1n) {
        return 0n;
    }
    let maximum: HabitSessionSeconds = habit_session_parse_seconds("999");
    if (!maximum.valid || maximum.seconds !== 999n) {
        return 0n;
    }
    let padded: HabitSessionSeconds = habit_session_parse_seconds("007");
    if (!padded.valid || padded.seconds !== 7n) {
        return 0n;
    }
    if (habit_session_parse_seconds("").valid) {
        return 0n;
    }
    if (habit_session_parse_seconds("0").valid) {
        return 0n;
    }
    if (habit_session_parse_seconds("1000").valid) {
        return 0n;
    }
    if (habit_session_parse_seconds("5x").valid) {
        return 0n;
    }
    if (habit_session_parse_seconds(" 5").valid) {
        return 0n;
    }
    if (habit_session_parse_seconds("-5").valid) {
        return 0n;
    }
    return 42n;
}
export declare const AnswerExport: ProgramExport<typeof Answer, "Answer">;
