import { nativeZero } from "ziran:contracts";
import * as Frames from "frames";
import * as Text from "kryon/text";
import { Rectangle } from "kryon/geometry";
import { TextHeight } from "kryon/text_measure";
import { SemanticKind } from "kryon/Semantic";
import { TextAlign } from "kryon/text_align";

export interface Layout extends NativeZeroInitialized {
    panel: Rectangle;
    focus: Rectangle;
    bands: NativeArray<Rectangle, 4n>;
    paragraph: Rectangle;
    progress: Rectangle;
    close: Rectangle;
    previous: Rectangle;
    next: Rectangle;
    font: s32;
}
export function Min(a: float32, b: float32): float32 {
    return a < b ? a : b;
}
export function Max(a: float32, b: float32): float32 {
    return a > b ? a : b;
}
export function LayoutFor(frame_input: NativeInput<Frames.GuideFrame>): Layout {
    let frame = nativeInit<Frames.GuideFrame>(frame_input);
    let viewport: Rectangle = frame.viewport;
    let right: float32 = viewport.x + viewport.width;
    let bottom: float32 = viewport.y + viewport.height;
    let left: float32 = Max(viewport.x, frame.anchor.x - 8.0);
    let top: float32 = Max(viewport.y, frame.anchor.y - 8.0);
    let focus_right: float32 = Min(right, frame.anchor.x + frame.anchor.width + 8.0);
    let focus_bottom: float32 = Min(bottom, frame.anchor.y + frame.anchor.height + 8.0);
    let focus: Rectangle = { x: left, y: top, width: focus_right - left, height: focus_bottom - top };
    let width: float32 = Min(320.0, viewport.width - 24.0);
    let max_height: float32 = viewport.height - 24.0;
    if (((width < 176.0 || max_height < 132.0) || focus.width <= 0.0) || focus.height <= 0.0) {
        return nativeZero<Layout>();
    }
    let text: Text.Props = { key: 0n, bounds: { x: 0.0, y: 0.0, width: width - 32.0, height: 0.0 }, text: frame.text, size: frame.font, fallback_font: 0n, style_kind: 0n, id: 0n, semantic_kind: SemanticKind.SemanticNone, heading_level: 0n, class_name: 0n, wrap: Text.Wrap.TextWrapAuto, align: TextAlign.TextAlignStart, vertical_align: TextAlign.TextAlignStart, disabled: false, selectable: false, strikethrough: false, strong: nativeZero<NativeSlice<Text.Range>>(), typing: false, typed: 0n, links: nativeZero<NativeSlice<Text.Range>>(), typeface: "", line_gap: 0n, rotation: 0.0, origin: { x: 0.0, y: 0.0 } };
    let paragraph_height: float32 = float32(TextHeight(frame.session, text));
    while (paragraph_height + 128.0 > max_height && text.size > frame.small_font) {
        text.size -= 1n;
        paragraph_height = float32(TextHeight(frame.session, text));
    }
    let height: float32 = Min(max_height, paragraph_height + 128.0);
    let x: float32 = Max(viewport.x + 12.0, Min(right - width - 12.0, left));
    let y: float32 = focus_bottom + 12.0;
    if (y + height > bottom - 12.0) {
        y = top - height - 12.0;
    }
    if (y < viewport.y + 12.0) {
        let beside: float32 = focus_right + 12.0;
        if (beside + width <= right - 12.0) {
            x = beside;
            y = Min(top, bottom - height - 12.0);
        } else {
            x = Max(viewport.x + 12.0, left - width - 12.0);
            y = Min(focus_bottom + 12.0, bottom - height - 12.0);
        }
    }
    y = Max(viewport.y + 12.0, y);
    let controls: float32 = y + height - 60.0;
    return { panel: { x: x, y: y, width: width, height: height }, focus: focus, bands: [{ x: viewport.x, y: viewport.y, width: viewport.width, height: top - viewport.y }, { x: viewport.x, y: top, width: left - viewport.x, height: focus.height }, { x: focus_right, y: top, width: right - focus_right, height: focus.height }, { x: viewport.x, y: focus_bottom, width: viewport.width, height: bottom - focus_bottom }], paragraph: { x: x + 16.0, y: y + 60.0, width: width - 32.0, height: height - 128.0 }, progress: { x: x + 16.0, y: y + 8.0, width: width - 80.0, height: 44.0 }, close: { x: x + width - 60.0, y: y + 8.0, width: 44.0, height: 44.0 }, previous: { x: x + 16.0, y: controls, width: (width - 44.0) / 2.0, height: 44.0 }, next: { x: x + (width + 12.0) / 2.0, y: controls, width: (width - 44.0) / 2.0, height: 44.0 }, font: text.size };
}
