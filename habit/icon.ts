// An explicit symbol wins over the original linked-activity default.
export function shownIcon(icon: number, activity: number): number {
  if (icon !== 0) {
    return icon;
  }
  if ((activity & 2) !== 0) {
    return 1;
  }
  if ((activity & 4) !== 0) {
    return 3;
  }
  if ((activity & 16) !== 0) {
    return 37;
  }
  if ((activity & 9) !== 0) {
    return 4;
  }
  return (activity & 16777216) !== 0 ? 26 : 0;
}
