import type { WeekTotals } from "./day-runs";
import type { DayRecord } from "./records";

export declare function compact_days(read: () => string | undefined, allocate: (() => Uint32Array) | undefined): (WeekTotals & { ids: string[]; rows: (DayRecord | number)[]; starts: number[] }) | undefined;
