// Purchase windows contain today and the prior six or twenty-nine days.
export function purchaseInWindow(day: number, today: number, days: number): boolean {
  return day <= today && day > today - days;
}
