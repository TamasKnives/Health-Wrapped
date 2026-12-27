// Keep the time distribution separate from daily totals. Never count it twice.
export function bin(hours: number[], hour: number, steps: number) {
  if (Number.isInteger(hour) && hour >= 0 && hour < 24 && steps > 0)
    hours[hour] = (hours[hour] || 0) + steps;
}

export function sampleHour(day: any, source: unknown, hour: number, steps: number) {
  const sources = (day.hourSources ??= new Map());
  if (!sources.has(source)) sources.set(source, []);
  bin(sources.get(source), hour, steps);
}

export function winningHours(day: any, totals?: Map<unknown, number>) {
  if (!totals || !day.hourSources) return;
  let best = -1,
    hours;
  for (const [key, value] of totals)
    if (value > best) {
      best = value;
      hours = day.hourSources.get(key);
    }
  delete day.hourSources;
  return hours;
}

export function clock(text: string) {
  const match = /(?:^|[T ])(\d{1,2}):\d\d(?::\d\d(?:\.\d+)?)?\s*(am|pm)?/i.exec(text);
  if (!match) return NaN;
  const h = Number(match[1]);
  return match[2] ? (h % 12) + (/pm/i.test(match[2]) ? 12 : 0) : h;
}
