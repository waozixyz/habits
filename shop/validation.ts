import { trim } from "../../../../modules/text/ascii";
import { byteLength } from "../../../../modules/text/utf8";

export function rewardIcon(id: number): number {
  return id >= 1 && id <= 89 && id === Math.floor(id) ? id : 38;
}

export function validRewardName(name: string): boolean {
  const text = trim(name);
  return text.length > 0 && byteLength(text) < 64;
}
