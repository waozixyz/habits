import { nativePtrCast, nativeZero } from "ziran:contracts";
import { Rectangle } from "kryon/geometry";
import { Color } from "kryon/drawing_props";
import * as Text from "kryon/text";
import { Session } from "kryon/session";
import { ScalePixels } from "kryon/DPI";
import { TextWidth } from "kryon/text_measure";
import * as TextField from "kryon/text_field";
import { Append } from "std/format";
import { Vec } from "std/vec";
import { SemanticKind } from "kryon/Semantic";
import { TextAlign } from "kryon/text_align";

export interface Surface extends NativeZeroInitialized {
    session: Session;
    scale: float32;
    font: s32;
    small_font: s32;
    muted_class: s32;
    fill: Color;
    border: Color;
    coin: Color;
    radius: s32;
    padding: s32;
    modal_active: boolean;
    empty_width_fits: boolean;
}
export interface TextBinding extends NativeZeroInitialized {
    cursor: NativePtr<s32>;
    anchor: NativePtr<s32>;
    scroll_x: NativePtr<s32>;
}
export function Bounds(x: s32, y: s32, width: s32, height: s32): Rectangle {
    return { x: float32(x), y: float32(y), width: float32(width), height: float32(height) };
}
export function Number(value: s64): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), value);
    return BuilderFinish(out);
}
export function Replaced(value: string, start: s32, end: s32, replacement: string, limit: s64): string {
    if (((start < 0n || end < start) || s64(end) > value.count) || value.count - s64(end - start) + replacement.count > limit) {
        return value;
    }
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    Append(nativeRef(out), nativeSlice(value, 0n, start));
    Append(nativeRef(out), replacement);
    Append(nativeRef(out), nativeSlice(value, end));
    return BuilderFinish(out);
}
export function Alpha(color_input: NativeInput<Color>, opacity: float32): Color {
    let color = nativeInit<Color>(color_input);
    color.a = u8(255.0 * opacity);
    return color;
}
export function Strong(text: string): NativeArray<Text.Range, 1n> {
    let ranges: NativeArray<Text.Range, 1n> = nativeZero<NativeArray<Text.Range, 1n>>();
    nativeSet(ranges, 0n, { start: 0n, end: s32(text.count) });
    return ranges;
}
export function NewStrong(): NativeArray<Text.Range, 1n> {
    let result: NativeArray<Text.Range, 1n> = nativeZero<NativeArray<Text.Range, 1n>>();
    return result;
}
export function Coins(halves: s64): string {
    let out: Vec<u8> = nativeZero<Vec<u8>>();
    let whole: s64 = halves / 2n;
    let odd: boolean = halves % 2n !== 0n;
    if (whole !== 0n || !odd) {
        Append(nativeRef(out), whole);
    } else if (halves < 0n) {
        Append(nativeRef(out), "-");
    }
    if (odd) {
        Append(nativeRef(out), "½");
    }
    return BuilderFinish(out);
}
export function SurfaceScale(surface_input: NativeInput<Surface>, pixels: s32): s32 {
    let surface = nativeInit<Surface>(surface_input);
    return ScalePixels(pixels, surface.scale);
}
export function SurfaceWidth(surface_input: NativeInput<Surface>, text: string, font: s32): s32 {
    let surface = nativeInit<Surface>(surface_input);
    return TextWidth(surface.session, { key: 0n, bounds: { x: 0.0, y: 0.0, width: 0.0, height: 0.0 }, text: text, size: font, fallback_font: 0n, style_kind: 0n, id: 0n, semantic_kind: SemanticKind.SemanticNone, heading_level: 0n, class_name: 0n, wrap: Text.Wrap.TextWrapAuto, align: TextAlign.TextAlignStart, vertical_align: TextAlign.TextAlignStart, disabled: false, selectable: false, strikethrough: false, strong: nativeZero<NativeSlice<Text.Range>>(), typing: false, typed: 0n, links: nativeZero<NativeSlice<Text.Range>>(), typeface: "", line_gap: 0n, rotation: 0.0, origin: { x: 0.0, y: 0.0 } });
}
export function SurfaceTitleFont(surface_input: NativeInput<Surface>, text: string, width: s32): s32 {
    let surface = nativeInit<Surface>(surface_input);
    let large: s32 = SurfaceScale(surface, Text.Text24);
    if (surface.empty_width_fits && width <= 0n || SurfaceWidth(surface, text, large) <= width) {
        return large;
    }
    let medium: s32 = SurfaceScale(surface, Text.Text16);
    if (SurfaceWidth(surface, text, medium) <= width) {
        return medium;
    }
    return SurfaceScale(surface, Text.Text14);
}
export function SurfaceFigureFont(surface_input: NativeInput<Surface>, value: string, width: s32): s32 {
    let surface = nativeInit<Surface>(surface_input);
    let font: s32 = SurfaceScale(surface, Text.Text24);
    if (surface.empty_width_fits && width <= 0n) {
        return font;
    }
    let minimum: s32 = SurfaceScale(surface, Text.Text16);
    while (font > minimum && SurfaceWidth(surface, value, font) > width) {
        font -= 1n;
    }
    return font;
}
export function BindText(cursor: NativeRef<s32>, anchor: NativeRef<s32>, scroll_x: NativeRef<s32>): TextBinding {
    return { cursor: nativePtrCast<s32>(cursor), anchor: nativePtrCast<s32>(anchor), scroll_x: nativePtrCast<s32>(scroll_x) };
}
export function InputProps(binding_input: NativeInput<TextBinding>, props_input: NativeInput<TextField.Props>, input_input: NativeInput<TextField.Input>, shared_cursor: boolean = false): TextField.Props {
    let binding = nativeInit<TextBinding>(binding_input);
    let props = nativeInit<TextField.Props>(props_input);
    let input = nativeInit<TextField.Input>(input_input);
    if (!shared_cursor || props.focused) {
        props.cursor = nativePtrDeref(binding.cursor!);
        props.anchor = nativePtrDeref(binding.anchor!);
        props.scroll_x = nativePtrDeref(binding.scroll_x!);
    }
    if (props.focused) {
        props.input = input;
    }
    props.max_codepoints = props.max_bytes;
    return props;
}
export function AcceptText(binding_input: NativeInput<TextBinding>, result_input: NativeInput<TextField.Result>, shared_cursor: boolean = false): void {
    let binding = nativeInit<TextBinding>(binding_input);
    let result = nativeInit<TextField.Result>(result_input);
    if (!shared_cursor || result.focused) {
        nativePtrSet(binding.cursor!, result.cursor);
        nativePtrSet(binding.anchor!, result.anchor);
        nativePtrSet(binding.scroll_x!, result.scroll_x);
    }
}
export function EditedText(value: string, edit_input: NativeInput<TextField.Edit>, limit: s32): string {
    let edit = nativeInit<TextField.Edit>(edit_input);
    if (edit.changed) {
        return Replaced(value, edit.start, edit.end, edit.replacement, s64(limit));
    }
    return value;
}
