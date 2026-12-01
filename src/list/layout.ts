export interface HabitTableLayout {
    name_width: s32;
    day_width: s32;
    days: s32;
    names: boolean;
}
export function HabitTableDayWidth(width: s32, name_min: s32, day_min: s32, day_max: s32): s32 {
    let day: s32 = (width - name_min) / 7n;
    if (day > day_max) {
        day = day_max;
    }
    if (day < day_min) {
        day = day_min;
    }
    return day;
}
export function HabitRowOffset(position: s32, open: s32, row_height: s32, detail_height: s32): s32 {
    let offset: s32 = position * row_height;
    if (open >= 0n && position > open) {
        offset += detail_height;
    }
    return offset;
}
export function HabitTableLayoutFor(width: s32, name_preferred: s32, name_min: s32, icon_column: s32, day_min: s32, day_max: s32): HabitTableLayout {
    let layout: HabitTableLayout = { name_width: 0n, day_width: 0n, days: 0n, names: false };
    layout.names = true;
    let days: s32 = 7n;
    while (days > 4n && width - name_preferred < days * day_min) {
        days -= 1n;
    }
    layout.days = days;
    layout.day_width = (width - name_preferred) / days;
    if (layout.day_width > day_max) {
        layout.day_width = day_max;
    }
    if (layout.day_width < day_min && width >= day_min * 4n) {
        layout.day_width = day_min;
    }
    layout.name_width = width - layout.day_width * days;
    if (layout.name_width >= name_min) {
        return layout;
    }
    layout.names = false;
    let space: s32 = width - icon_column;
    days = space / day_min;
    if (days > 7n) {
        days = 7n;
    }
    if (days < 4n) {
        days = 4n;
    }
    layout.days = days;
    layout.day_width = space / days;
    if (layout.day_width > day_max) {
        layout.day_width = day_max;
    }
    if (layout.day_width < 1n) {
        layout.day_width = 1n;
    }
    layout.name_width = width - layout.day_width * days;
    return layout;
}
export function HabitTableResizeInvariant(width: s32, name_max: s32, day_max: s32): boolean {
    return width - name_max >= day_max * 7n;
}
