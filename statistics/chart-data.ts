import type { ChartPoint, ChartBand } from "../../../../modules/charts/geometry";
import { calendarDate, dayOrdinal } from "../../../../modules/time/calendar";
import { dateText, today } from "../../../../modules/time/time";
import type { AnswerStatistics, AnswerPoint } from "./answers";
import { valueText } from "./values";

function bound(chart: AnswerStatistics, value: number): number {
  const middle = Math.trunc((chart.lowest + chart.highest) / 2),
    later = value + 1440;
  return chart.type === 3 && later - middle < middle - value ? later : value;
}

export function pointBand(chart: AnswerStatistics, point: AnswerPoint): ChartBand {
  const goal = point.goal,
    band: ChartBand = {
      from: point.slot,
      low: 0,
      high: 0,
      hasLow: false,
      hasHigh: false,
      wraps: false
    };
  if (goal.kind === 6 || goal.kind === 7) {
    if (point.benchmark >= 0) {
      band.low = point.benchmark / 100;
      band.high = band.low;
      band.hasLow = goal.kind === 6;
      band.hasHigh = goal.kind === 7;
    }
    return band;
  }
  if (goal.kind === 1 || goal.kind === 3) {
    band.hasLow = true;
    band.low = bound(chart, goal.low);
  }
  if (goal.kind === 2 || goal.kind === 3) {
    band.hasHigh = true;
    band.high = bound(chart, goal.high);
  }
  band.wraps = goal.kind === 3 && band.low > band.high;
  return band;
}

function sameBand(a: ChartBand, b: ChartBand): boolean {
  return (
    a.hasLow === b.hasLow &&
    a.hasHigh === b.hasHigh &&
    a.wraps === b.wraps &&
    (!a.hasLow || a.low === b.low) &&
    (!a.hasHigh || a.high === b.high)
  );
}

export function slotDate(slot: number): string {
  return dateText(calendarDate(dayOrdinal(today()) - 29 + slot));
}

interface AnswerPlot {
  points: ChartPoint[];
  bands: ChartBand[];
  minimum: number;
  maximum: number;
}

let cachedCharts: AnswerStatistics[] = [],
  cachedPlots: AnswerPlot[] = [];

export function answerPlot(chart: AnswerStatistics): AnswerPlot {
  for (let i = 0; i < cachedCharts.length; i++) {
    if (cachedCharts[i] === chart) {
      return cachedPlots[i];
    }
  }
  const points: ChartPoint[] = [],
    bands: ChartBand[] = [];
  let minimum = chart.type === 3 ? chart.lowest : 0,
    maximum = chart.highest;
  for (let i = 0; i < chart.points.length; i++) {
    const point = chart.points[i],
      band = pointBand(chart, point);
    points.push({
      slot: point.slot,
      value: point.value,
      good: point.good,
      label: slotDate(point.slot) + " · " + valueText(chart.type, point.value)
    });
    if (band.hasLow && band.low > maximum) {
      maximum = band.low;
    }
    if (band.hasHigh && band.high > maximum) {
      maximum = band.high;
    }
    if (chart.type === 3 && band.hasLow && band.low < minimum) {
      minimum = band.low;
    }
    if (chart.type === 3 && band.hasHigh && band.high < minimum) {
      minimum = band.high;
    }
    if (!bands.length) {
      band.from = 0;
      bands.push(band);
    } else if (!sameBand(bands[bands.length - 1], band)) {
      if (bands[bands.length - 1].from === band.from) {
        bands[bands.length - 1] = band;
      } else {
        bands.push(band);
      }
    }
  }
  if (chart.type === 3 && maximum - minimum < 60) {
    minimum -= 30;
    maximum += 30;
  }
  if (maximum <= minimum) {
    maximum = minimum + 1;
  }
  const plot = { points, bands, minimum, maximum };
  if (cachedCharts.length >= 9) {
    cachedCharts = [];
    cachedPlots = [];
  }
  cachedCharts.push(chart);
  cachedPlots.push(plot);
  return plot;
}

let dailyValues: number[] | undefined,
  dailyRows: ChartPoint[] = [];

export function dailyPoints(values: number[]): ChartPoint[] {
  if (dailyValues === values) {
    return dailyRows;
  }
  const points: ChartPoint[] = [];
  for (let i = 0; i < values.length; i++) {
    points.push({
      slot: i,
      value: values[i],
      good: 1,
      label: slotDate(i) + " · " + String(values[i])
    });
  }
  dailyValues = values;
  dailyRows = points;
  return points;
}
