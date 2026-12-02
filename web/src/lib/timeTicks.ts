const STEPS_MIN = [5, 10, 15, 20, 30, 60, 120, 180, 240, 360, 720];

/**
 * Tick positions (seconds after departure) that fall on round clock times,
 * such as 09:00, 09:15, 09:30, with no more than `maxTicks` of them.
 */
export function timeTicks(departureIso: string, durationS: number, maxTicks: number): number[] {
  const departure = new Date(departureIso);
  const startMin =
    departure.getUTCHours() * 60 + departure.getUTCMinutes() + departure.getUTCSeconds() / 60;
  const durationMin = durationS / 60;
  const step =
    STEPS_MIN.find((s) => Math.floor(durationMin / s) + 1 <= maxTicks) ??
    STEPS_MIN[STEPS_MIN.length - 1];

  const ticks: number[] = [];
  for (
    let clock = Math.ceil(startMin / step) * step;
    clock <= startMin + durationMin;
    clock += step
  ) {
    ticks.push(Math.round((clock - startMin) * 60));
  }
  return ticks;
}

/** Index of the reading closest to `seconds`, for readings taken every `intervalS`. */
export function nearestIndex(seconds: number, intervalS: number, count: number): number {
  return Math.min(count - 1, Math.max(0, Math.round(seconds / intervalS)));
}
