// Goal kinds 1–3 use the original lower bound, upper bound, and range.
// Ranges for times of day can cross midnight.
export function fixedGoalMet(
  kind: number,
  value: number,
  low: number,
  high: number
): number {
  if (kind === 1) {
    if (value >= low) {
      return 1;
    }
    return 0;
  }
  if (kind === 2) {
    if (value <= high) {
      return 1;
    }
    return 0;
  }
  if (kind === 3) {
    if (low <= high && value >= low && value <= high) {
      return 1;
    }
    if (low > high && (value >= low || value <= high)) {
      return 1;
    }
    return 0;
  }
  return -1;
}

// Benchmarks use hundredths; answers can include fractional values.
export function averageGoalMet(
  kind: number,
  value: number,
  benchmark100: number
): number {
  if (benchmark100 < 0) {
    return -1;
  }
  const benchmark = benchmark100 / 100;
  if (kind === 6 && value >= benchmark) {
    return 1;
  }
  if (kind === 7 && value <= benchmark) {
    return 1;
  }
  if (kind === 6 || kind === 7) {
    return 0;
  }
  return -1;
}
