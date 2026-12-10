import { integer, trim } from "ziran/text/ascii";
import { byteLength } from "ziran/text/utf8";

export function rewardPrice(price: number): number {
  return Math.max(1, Math.min(9999, price));
}

export function rewardIcon(id: number): number {
  return id >= 1 && id <= 89 && id === Math.floor(id) ? id : 38;
}

export function validRewardName(name: string): boolean {
  const text = trim(name);
  return text.length > 0 && byteLength(text) < 64;
}

export function savedBorrowLimit(text: string): number {
  // The original setting accepts at most nine digits and never clamps bad data.
  const value = text.length <= 9 ? integer(text) : NaN;
  return value > 0 && value <= 9999 ? value : 0;
}
