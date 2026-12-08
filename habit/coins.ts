// Wallet values use integer half-coins. Difficulty matches the original enum.
export function difficultyHalfCoins(difficulty: number): number {
  if (difficulty === 3) {
    return 1;
  }
  if (difficulty <= 0) {
    return 2;
  }
  if (difficulty >= 2) {
    return 6;
  }
  return 4;
}

export function dailyRewardDay(consecutiveClaims: number): number {
  if (consecutiveClaims < 1) {
    return 1;
  }
  let daysSinceFirstClaim = consecutiveClaims - 1;
  return (daysSinceFirstClaim % 7) + 1;
}

export function dailyRewardCoins(rewardDay: number): number {
  if (rewardDay >= 7) {
    return 3;
  }
  return 1;
}
