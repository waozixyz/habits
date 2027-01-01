import type { WeekTotals } from "./day-runs";
import type { DayRecord } from "./records";

export declare function compact_days(envelope: string, prefix: string, count: number): (WeekTotals & { rows: DayRecord[]; starts: number[] }) | undefined;
