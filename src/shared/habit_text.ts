import { nativePtrAt, nativePtrCast, nativeZero } from "ziran:contracts";
import { TextFromBytes, BytesFromPointer } from "std/byte_text_linux";
import * as Number from "std/number_text";

export interface FrameText extends NativeZeroInitialized {
    bytes: NativeArray<u8, 262144n>;
    used: s32;
}
export interface FormatArg extends NativeZeroInitialized {
    text: string;
    number: s32;
    is_text: boolean;
}
export function FrameTextHold(store: NativePtr<FrameText>, text: string): string {
    if (text.count === 0n || text.count >= nativePtrDeref(store!).bytes.count - s64(nativePtrDeref(store!).used)) {
        return "";
    }
    let start: s32 = nativePtrDeref(store!).used;
    let end: s32 = start + s32(text.count);
    for (let index: s64 = 0n; index < text.count; index += 1n) {
        nativeSet(nativePtrDeref(store!).bytes, s64(start) + index, nativeAt(text, index));
    }
    nativeSet(nativePtrDeref(store!).bytes, end, 0n);
    nativePtrDeref(store!).used = end + 1n;
    return AppTextFromCString(nativeRef(nativeAt(nativePtrDeref(store!).bytes, start)), end - start + 1n);
}
export function AppTextFromCString(data: NativeNullableRef<u8>, capacity: s32): string {
    if (data === null || capacity <= 0n) {
        return "";
    }
    let length: s32 = 0n;
    while (length < capacity && nativePtrAt(nativePtrCast<u8>(data)!, length) !== 0n) {
        length += 1n;
    }
    return TextFromBytes(BytesFromPointer(data, u64(length)));
}
export function AppCopyText(value: string, output: NativeSlice<u8>): boolean {
    if (value.count >= output.count) {
        return false;
    }
    for (let index: s64 = 0n; index < value.count; index += 1n) {
        if (nativeAt(value, index) === 0n) {
            return false;
        }
        nativeSet(output, index, nativeAt(value, index));
    }
    nativeSet(output, value.count, 0n);
    return true;
}
export function AppAppendText(value: string, output: NativeSlice<u8>): boolean {
    let length: s64 = 0n;
    while (length < output.count && nativeAt(output, length) !== 0n) {
        length += 1n;
    }
    return AppCopyText(value, nativeSlice(output, length));
}
export function AppFormatS32(value: s32, output: NativeSlice<u8>): boolean {
    return AppFormatS64(s64(value), output);
}
export function AppFormatS64(value: s64, output: NativeSlice<u8>): boolean {
    let digits: NativeArray<u8, 24n> = nativeZero<NativeArray<u8, 24n>>();
    return AppCopyText(Number.FormatInteger(value, nativeSlice(digits)), output);
}
export function TextBufferAppendByte(output: NativeSlice<u8>, cursor: NativeRef<s32>, byte: u8): boolean {
    if (nativeDeref(cursor) < 0n || s64(nativeDeref(cursor) + 1n) >= output.count) {
        return false;
    }
    nativeSet(output, nativeDeref(cursor), byte);
    nativeSet(cursor, nativeDeref(cursor) + 1n);
    nativeSet(output, nativeDeref(cursor), 0n);
    return true;
}
export function TextBufferAppendNumber(output: NativeSlice<u8>, cursor: NativeRef<s32>, value: s32): boolean {
    let digits: NativeArray<u8, 21n> = nativeZero<NativeArray<u8, 21n>>();
    let text: string = Number.FormatInteger(s64(value), nativeSlice(digits));
    if (!AppCopyText(text, nativeSlice(output, nativeDeref(cursor)))) {
        return false;
    }
    nativeSet(cursor, nativeDeref(cursor) + s32(text.count));
    return true;
}
export function FormatTemplate(template: string, args: NativeSlice<FormatArg>, output: NativeSlice<u8>): boolean {
    if (output.count === 0n) {
        return false;
    }
    nativeSet(output, 0n, u8(0n));
    let cursor: s32 = 0n;
    let argument: s32 = 0n;
    let index: s32 = 0n;
    while (index < s32(template.count)) {
        let byte: u8 = nativeAt(template, index);
        if (byte !== u8(37n)) {
            if (!TextBufferAppendByte(output, nativeRef(cursor), byte)) {
                return false;
            }
            index += 1n;
            continue;
        }
        if (index + 1n >= s32(template.count)) {
            nativeSet(output, 0n, u8(0n));
            return false;
        }
        let next: u8 = nativeAt(template, index + 1n);
        if (next === u8(37n)) {
            if (!TextBufferAppendByte(output, nativeRef(cursor), u8(37n))) {
                return false;
            }
            index += 2n;
            continue;
        }
        let consumed: s32 = 2n;
        if (argument >= s32(args.count) || next !== u8(100n) && next !== u8(115n)) {
            nativeSet(output, 0n, u8(0n));
            return false;
        }
        let value: FormatArg = nativeAt(args, argument);
        if (next === u8(115n)) {
            if (!value.is_text) {
                nativeSet(output, 0n, u8(0n));
                return false;
            }
            let character: s32 = 0n;
            while (character < s32(value.text.count)) {
                if (!TextBufferAppendByte(output, nativeRef(cursor), nativeAt(value.text, character))) {
                    return false;
                }
                character += 1n;
            }
        } else {
            if (value.is_text) {
                nativeSet(output, 0n, u8(0n));
                return false;
            }
            if (!TextBufferAppendNumber(output, nativeRef(cursor), value.number)) {
                return false;
            }
        }
        argument += 1n;
        index += consumed;
    }
    if (argument !== s32(args.count)) {
        nativeSet(output, 0n, u8(0n));
        return false;
    }
    return true;
}
export function TextBufferAppendPaddedNumber(output: NativeSlice<u8>, cursor: NativeRef<s32>, value: s32, minimum_width: s32): boolean {
    let magnitude: s64 = s64(value);
    let negative: boolean = magnitude < 0n;
    if (negative) {
        magnitude = -magnitude;
    }
    let digits: NativeArray<u8, 12n> = nativeZero<NativeArray<u8, 12n>>();
    let digit_count: s32 = 0n;
    if (magnitude === 0n) {
        nativeSet(digits, 0n, u8(48n));
        digit_count = 1n;
    }
    while (magnitude > 0n) {
        nativeSet(digits, digit_count, u8(48n + magnitude % 10n));
        digit_count += 1n;
        magnitude /= 10n;
    }
    if (negative && !TextBufferAppendByte(output, cursor, u8(45n))) {
        return false;
    }
    let padding: s32 = minimum_width - digit_count;
    if (negative) {
        padding -= 1n;
    }
    while (padding > 0n) {
        if (!TextBufferAppendByte(output, cursor, u8(48n))) {
            return false;
        }
        padding -= 1n;
    }
    while (digit_count > 0n) {
        digit_count -= 1n;
        if (!TextBufferAppendByte(output, cursor, nativeAt(digits, digit_count))) {
            return false;
        }
    }
    return true;
}
