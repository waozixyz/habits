export function HabitTrimName(name: string): string {
    let start: s64 = 0n;
    let end: s64 = name.count;
    while (start < end && (nativeAt(name, start) === u8(32n) || nativeAt(name, start) === u8(9n))) {
        start += 1n;
    }
    while (end > start && (nativeAt(name, end - 1n) === u8(32n) || nativeAt(name, end - 1n) === u8(9n))) {
        end -= 1n;
    }
    return nativeSlice(name, start, end);
}
