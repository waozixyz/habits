import { clockText } from "../../../../modules/time/time";

export function spanText(minutes: number): string {
  return minutes >= 60
    ? String(Math.floor(minutes / 60)) +
        "h " +
        (minutes % 60 < 10 ? "0" : "") +
        String(minutes % 60) +
        "m"
    : String(minutes) + "m";
}

export function valueText(type: number, value: number): string {
  return type === 3
    ? clockText(value % 1440)
    : type === 5
      ? spanText(value)
      : type === 6
        ? String(value) + "s"
        : String(value);
}

export function averageText(type: number, average: number): string {
  if (average < 0) {
    return "-";
  }
  if (type !== 2) {
    return valueText(type, Math.floor((average + 50) / 100));
  }
  const tenths = Math.floor((average + 5) / 10);
  return (
    String(Math.floor(tenths / 10)) + (tenths % 10 ? "." + String(tenths % 10) : "")
  );
}
