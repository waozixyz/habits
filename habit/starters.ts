import { newHabit } from "../data/defaults";
import { t } from "../locale";
import { defaultPractices } from "../links/rules";

export function starterHabits(locale: number) {
  const meditation = newHabit("meditation", t(locale, "default_meditation_name"), 0);
  meditation.description = t(locale, "default_meditation_description");
  meditation.color_r = 126;
  meditation.color_g = 183;
  meditation.color_b = 230;
  meditation.sync_mode = 1;
  meditation.sync_activity = defaultPractices;
  const reading = newHabit("reading", t(locale, "default_reading_name"), 1);
  reading.icon = 25;
  reading.color_r = 230;
  reading.color_g = 180;
  reading.color_b = 92;
  const walking = newHabit("walking", t(locale, "default_walking_name"), 2);
  walking.icon = 11;
  walking.color_r = 135;
  walking.color_g = 195;
  walking.color_b = 144;
  const water = newHabit("water", t(locale, "default_water_name"), 3);
  water.icon = 19;
  water.color_r = 91;
  water.color_g = 180;
  water.color_b = 215;
  const stretching = newHabit("stretching", t(locale, "default_stretching_name"), 4);
  stretching.icon = 5;
  stretching.color_r = 186;
  stretching.color_g = 149;
  stretching.color_b = 211;
  return [meditation, reading, walking, water, stretching];
}
