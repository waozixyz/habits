import { Color } from "kryon/drawing_props";

export function HabitsCoinColor(highlight: Color, text: Color): Color {
    if (highlight.a === u8(0n)) {
        return text;
    }
    return highlight;
}
export function color_with_alpha(color: Color, opacity: float32): Color {
    if (opacity < 0.0) {
        opacity = 0.0;
    }
    if (opacity > 1.0) {
        opacity = 1.0;
    }
    color.a = u8(255.0 * opacity);
    return color;
}
