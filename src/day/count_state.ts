import { nativeZero } from "ziran:contracts";
import * as ViewData from "frames";
import { Vec } from "std/vec";
import { ScalePixels } from "kryon/DPI";
import * as Text from "kryon/text";
import { HabitsUiFrame } from "habits_ui_types";
import { Append } from "std/format";

export let frame: HabitsUiFrame = nativeZero<HabitsUiFrame>();
export function Scale(pixels: s32): s32 {
    return ScalePixels(pixels, frame.scale);
}
export function PaddedNumber(out: NativeRef<Vec<u8>>, value: s32, digits: s32): void {
    let width: s32 = 1n;
    let limit: s32 = 10n;
    while (value >= limit) {
        width += 1n;
        limit *= 10n;
    }
    while (width < digits) {
        Append(out, "0");
        width += 1n;
    }
    Append(out, s64(value));
}
export function DayText(day: s32): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    PaddedNumber(nativeRef(out), day / 10000n, 4n);
    Append(nativeRef(out), "-");
    PaddedNumber(nativeRef(out), day / 100n % 100n, 2n);
    Append(nativeRef(out), "-");
    PaddedNumber(nativeRef(out), day % 100n, 2n);
    return BuilderFinish(out);
}
export function CountText(template: string, count: s32): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    let at: s64 = 0n;
    while (at < template.count) {
        if (at + 1n < template.count && nativeAt(template, at) === u8(37n) && nativeAt(template, at + 1n) === u8(100n)) {
            Append(nativeRef(out), s64(count));
            at += 2n;
        } else {
            Append(nativeRef(out), nativeSlice(template, at, at + 1n));
            at += 1n;
        }
    }
    return BuilderFinish(out);
}
export function NewCountStrong(): NativeArray<Text.Range, 1n> {
    let result: NativeArray<Text.Range, 1n> = nativeZero<NativeArray<Text.Range, 1n>>();
    return result;
}
export function CurrentCountLabel(): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), s64(frame.count));
    return BuilderFinish(out);
}
export function CounterTargetLabel(): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), ViewData.Locale("counter_target"));
    Append(nativeRef(out), "  ");
    Append(nativeRef(out), s64(frame.target));
    return BuilderFinish(out);
}
export function CurrentFrame(): NativeRef<HabitsUiFrame> {
    return nativeRef(frame);
}
export function SetFrame(value_input: NativeInput<HabitsUiFrame>): void {
    let value = nativeInit<HabitsUiFrame>(value_input);
    frame = value;
}
