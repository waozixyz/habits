// Negative target means a check-off. Only a recorded zero fulfills an avoidance goal.
export function dayComplete(count: number, sessionCount: number, recorded: number, target: number): boolean {
  if (target < 0) return recorded !== 0 || count > 0;
  if (target === 0) return recorded !== 0 && count === 0 && sessionCount === 0;
  if (count === 0 && recorded) return target === 1;
  return count >= target;
}
