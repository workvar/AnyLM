// Axis ranges and tick values for the loss chart.
export interface Scale {
  min: number;
  max: number;
  ticks: number[];
  at(value: number): number;
}

/** Round tick values, about `count` of them, that cover min to max. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (min === max) max = min + 1;
  const raw = (max - min) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) || raw;
  const ticks: number[] = [];
  const first = Math.floor(min / step) * step;
  // Keep going until a tick reaches the largest value, so no data sits past the axis.
  for (let i = 0; ticks.length < 2 || ticks[ticks.length - 1] < max - step * 1e-9; i++) ticks.push(Number((first + i * step).toFixed(10)));
  return ticks;
}

/** Maps values to pixels from `from` to `to`, with the range widened to round ticks. */
export function scale(values: number[], from: number, to: number, zero = false): Scale {
  let min = Math.min(...values);
  const max = Math.max(...values);
  if (zero) min = Math.min(0, min);
  const ticks = niceTicks(min, max);
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  return { min: lo, max: hi, ticks, at: (v) => from + ((v - lo) / (hi - lo || 1)) * (to - from) };
}
