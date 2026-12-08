export function substitute(text: string, value: string): string {
  const at = text.indexOf("%s");
  return at < 0 ? text : text.slice(0, at) + value + text.slice(at + 2);
}

export function activityAmount(halves: number): string {
  return (halves < 0 ? "−" : "+") + Math.abs(halves) / 2;
}
