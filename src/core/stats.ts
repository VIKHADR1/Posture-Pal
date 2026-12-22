export interface DailyTotals {
  date: string;
  secondsGood: number;
  secondsSlouching: number;
  slouchEvents: number;
}

export function aggregateDailyStats(
  entries: readonly DailyTotals[],
): DailyTotals[] {
  const totals = new Map<string, DailyTotals>();
  for (const entry of entries) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(entry.date) ||
      !Number.isFinite(entry.secondsGood) ||
      entry.secondsGood < 0 ||
      !Number.isFinite(entry.secondsSlouching) ||
      entry.secondsSlouching < 0 ||
      !Number.isInteger(entry.slouchEvents) ||
      entry.slouchEvents < 0
    ) {
      throw new RangeError("Daily totals require an ISO date and non-negative values.");
    }

    const current = totals.get(entry.date) ?? {
      date: entry.date,
      secondsGood: 0,
      secondsSlouching: 0,
      slouchEvents: 0,
    };
    current.secondsGood += entry.secondsGood;
    current.secondsSlouching += entry.secondsSlouching;
    current.slouchEvents += entry.slouchEvents;
    totals.set(entry.date, current);
  }
  return [...totals.values()].sort((a, b) => a.date.localeCompare(b.date));
}
