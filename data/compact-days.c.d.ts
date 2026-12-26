import type { WeekTotals } from "./day-runs";
import type { DayRecord } from "./records";

export declare function compact_days(body: string): (WeekTotals & { rows: DayRecord[]; starts: number[] }) | undefined;
