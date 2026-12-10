export const borrowLimitKey = "habit_shop_borrow_limit";

// This is the only account setting in the released habit-settings collection.
// Keep view preferences and other device settings outside the upload queue.
export function validBorrowSetting(row: Record<string, unknown>): boolean {
  if (
    row.key !== borrowLimitKey ||
    typeof row.value !== "string" ||
    row.value.length < 1 ||
    row.value.length > 4
  ) {
    return false;
  }
  for (let i = 0; i < row.value.length; i++) {
    const digit = row.value.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9) {
      return false;
    }
  }
  return true;
}
