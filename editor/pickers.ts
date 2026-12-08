import { gridRows } from "../../../../modules/ui/grid";

// The original editor's swatches and 48-pixel picker cells.
export const palette = [
  { r: 99, g: 196, b: 165 },
  { r: 94, g: 166, b: 232 },
  { r: 180, g: 132, b: 220 },
  { r: 216, g: 116, b: 164 },
  { r: 232, g: 150, b: 74 },
  { r: 160, g: 196, b: 82 },
  { r: 224, g: 92, b: 92 },
  { r: 224, g: 124, b: 104 },
  { r: 210, g: 180, b: 72 },
  { r: 74, g: 186, b: 198 },
  { r: 116, g: 132, b: 224 },
  { r: 198, g: 96, b: 118 }
];

export function pickerColumns(width: number): number {
  return Math.max(1, Math.floor(width / 48));
}

export function pickerRows(items: number[], width: number): number[][] {
  return gridRows(items, pickerColumns(width));
}

export function colorSlots(expanded: boolean): number[] {
  return expanded ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [0, 1, 2, 3, 4, 5, -2];
}
// -1 is the name's first letter; -2 is the expand control.
export function iconSlots(width: number, expanded: boolean, chosen: number): number[] {
  const result: number[] = [],
    columns = pickerColumns(width),
    shown = expanded ? 85 : columns - 1;
  for (let i = 0; i < shown; i++) {
    result.push(i === 0 ? -1 : i);
  }
  if (!expanded) {
    if (shown > 0 && chosen >= shown && chosen <= 84) {
      result[shown - 1] = chosen;
    }
    result.push(-2);
  }
  return result;
}
