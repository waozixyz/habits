import { signal } from "ziran";
import { model, commit, patch, recordOwner } from "../data/client";
import { statistics } from "./state";
import { measurementSettings } from "./measurements";
import { now } from "../../../../modules/time/time";
import type { LineSeries, SeriesSelection } from "../../../../modules/charts/series";

export const measurementSelection = signal<SeriesSelection>({ id: "", index: -1 });
let previous: LineSeries[] | undefined,
  visible: LineSeries[] = [];

export function visibleMeasurements(): LineSeries[] {
  const rows = statistics().trends;
  if (rows !== previous) {
    visible = [];
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].shown) {
        visible.push(rows[i]);
      }
    }
    previous = rows;
  }
  return visible;
}

export function toggleMeasurement(key: string) {
  const rows = patch();
  rows.settings = measurementSettings(
    statistics().trends,
    key,
    model.value.settings,
    now()
  );
  if (!rows.settings.length) {
    return;
  }
  commit(rows, recordOwner.value, () => {
    if (measurementSelection.value.id === key) {
      measurementSelection.value = { id: "", index: -1 };
    }
  });
}
