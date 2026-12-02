import { HabitTableDayWidth, HabitRowOffset, HabitTableLayout, HabitTableLayoutFor } from "layout";

export function Answer(): s32 {
    if (HabitTableDayWidth(355n, 120n, 34n, 72n) !== 34n) {
        return 1n;
    }
    if (HabitTableDayWidth(400n, 120n, 34n, 72n) !== 40n) {
        return 2n;
    }
    if (HabitTableDayWidth(900n, 120n, 34n, 72n) !== 72n) {
        return 3n;
    }
    if (HabitRowOffset(0n, 1n, 60n, 150n) !== 0n) {
        return 4n;
    }
    if (HabitRowOffset(1n, 1n, 60n, 150n) !== 60n) {
        return 5n;
    }
    if (HabitRowOffset(2n, 1n, 60n, 150n) !== 270n) {
        return 6n;
    }
    if (HabitRowOffset(2n, -1n, 60n, 150n) !== 120n) {
        return 7n;
    }
    let phone: HabitTableLayout = HabitTableLayoutFor(355n, 150n, 72n, 36n, 30n, 72n);
    if (((!phone.names || phone.days !== 6n) || phone.day_width !== 34n) || phone.name_width !== 151n) {
        return 8n;
    }
    let narrow: HabitTableLayout = HabitTableLayoutFor(300n, 150n, 72n, 36n, 30n, 72n);
    if (((!narrow.names || narrow.days !== 5n) || narrow.day_width !== 30n) || narrow.name_width !== 150n) {
        return 9n;
    }
    let small: HabitTableLayout = HabitTableLayoutFor(200n, 150n, 72n, 36n, 30n, 72n);
    if (((!small.names || small.days !== 4n) || small.day_width !== 30n) || small.name_width !== 80n) {
        return 10n;
    }
    let tiny: HabitTableLayout = HabitTableLayoutFor(50n, 150n, 120n, 36n, 30n, 72n);
    if (tiny.days !== 4n || tiny.name_width + tiny.day_width * tiny.days > 50n) {
        return 11n;
    }
    let saved: HabitTableLayout = HabitTableLayoutFor(300n, 220n, 72n, 36n, 30n, 72n);
    if (((!saved.names || saved.days !== 4n) || saved.day_width !== 30n) || saved.name_width !== 180n) {
        return 12n;
    }
    return 42n;
}
