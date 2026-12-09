export const practiceSource = 1,
  diarySource = 2;
export const wimHof = 1,
  meditation = 2,
  sunSalutation = 4,
  patterns = 8,
  taiChi = 16,
  astralProjection = 32,
  workout = 64;
export const practiceMask =
  wimHof | meditation | sunSalutation | patterns | taiChi | astralProjection | workout;
export const withoutRounds = 118,
  diary = 16777216;
export const defaultPractices = wimHof | meditation | patterns;
export const practices = [
  { mask: wimHof, key: "exercise_wim_hof" },
  { mask: meditation, key: "exercise_meditation" },
  { mask: sunSalutation, key: "exercise_sun_salutation" },
  { mask: patterns, key: "exercise_patterns" },
  { mask: taiChi, key: "exercise_tai_chi" },
  { mask: astralProjection, key: "exercise_astral_projection" },
  { mask: workout, key: "exercise_workout" },
  { mask: diary, key: "habit_link_diary" }
];

export function selectPractice(
  current: number,
  mask: number,
  checked: boolean
): number {
  if (!checked) {
    return current & ~mask;
  }
  if (mask === diary || (current & diary) !== 0) {
    return diary;
  }
  return current | mask;
}

export function linkedIcon(mask: number): number {
  return mask & meditation
    ? 1
    : mask & sunSalutation
      ? 3
      : mask & taiChi
        ? 37
        : mask & (wimHof | patterns)
          ? 4
          : mask & diary
            ? 26
            : 0;
}

export function shownIcon(icon: number, mask: number): number {
  return icon !== 0 ? icon : linkedIcon(mask);
}

export function roundSeconds(text: string): number {
  if (text.length < 1 || text.length > 3) {
    return NaN;
  }
  let value = 0;
  for (let i = 0; i < text.length; i++) {
    const digit = text.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9) {
      return NaN;
    }
    value = value * 10 + digit;
  }
  return value > 0 ? value : NaN;
}
