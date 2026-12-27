import { bin } from './hours';
import { CsvReader, headerNames, isFitnessHeader } from './csv';
import { openEntry, type ZipEntry } from './zip';

type SourceDay = {
  hours?: number[];
  samples: Map<string, number>;
  daily: Map<string, number>;
  sessions: Map<string, number>;
  pulse: Map<string, { sum: number; count: number }>;
};

type Input = { file: File; entry?: ZipEntry };

function milliseconds(raw: unknown) {
  const stamp = Number(raw);
  return stamp < 1e11 ? stamp * 1000 : stamp;
}

// Daily reports encode a calendar date at UTC midnight. Raw samples without
// a recorded offset use the computer's local date, including its DST rules.
function dayStamp(time: number, zone: unknown, calendarDate = false, withTime = false) {
  if (!Number.isFinite(time) || time < 0 || time > 4102444799999) return '';
  const offset = Number(zone);
  const known = zone != null && zone !== '' && Number.isFinite(offset) && Math.abs(offset) <= 56;
  const minutes = calendarDate ? 0 : known ? offset * 15 : -new Date(time).getTimezoneOffset();
  return new Date(time + minutes * 60000).toISOString().slice(0, withTime ? 13 : 10);
}

function amount(raw: unknown) {
  if (typeof raw !== 'number' && (typeof raw !== 'string' || !raw.trim())) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

class XiaomiReport {
  private days = new Map<string, Map<string, SourceDay>>();
  private account = '';
  skipped = 0;

  private source(date: string, id: string) {
    if (!this.days.has(date)) this.days.set(date, new Map());
    const sources = this.days.get(date)!;
    if (!sources.has(id))
      sources.set(id, {
        samples: new Map(),
        daily: new Map(),
        sessions: new Map(),
        pulse: new Map(),
      });
    return sources.get(id)!;
  }

  // The account and device identifiers never leave this temporary worker.
  consume(names: string[], fields: string[]) {
    const field = (key: string) => fields[names.indexOf(key)]?.trim() || '';
    const key = field('key').toLowerCase();
    const tag = field('tag').toLowerCase();
    const daily = tag === 'daily_report';
    const workout = names.includes('category');
    if (names.includes('tag') && !daily) return;
    if (
      !workout &&
      !['steps', 'distance', 'calories', 'heart_rate', 'resting_heart_rate', 'sleep'].includes(key)
    )
      return;
    if (fields.length !== names.length || !field('time')) {
      this.skipped++;
      return;
    }
    const account = field('uid');
    if (account && this.account && account !== this.account) throw Error('accounts');
    if (account) this.account = account;

    let value;
    try {
      value = JSON.parse(field('value'));
    } catch {
      this.skipped++;
      return;
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      this.skipped++;
      return;
    }

    const start = milliseconds(field('time'));
    let stamp = start;
    if (workout) stamp = milliseconds(value.start_time ?? start);
    else if (!daily && key === 'sleep') stamp = milliseconds(value.wake_up_time ?? start);
    else if (key === 'resting_heart_rate' && value.date_time) stamp = milliseconds(value.date_time);
    const date = dayStamp(
      stamp,
      value.timezone,
      daily || (key === 'resting_heart_rate' && !!value.date_time),
    );
    if (!date) {
      this.skipped++;
      return;
    }
    const source = this.source(date, field('sid'));
    const target = workout ? source.sessions : daily ? source.daily : source.samples;
    function add(metric: string, raw: unknown, divisor = 1) {
      const number = amount(raw);
      if (number === undefined) return;
      if (metric === 'steps' && !daily && !workout)
        bin((source.hours ??= []), +dayStamp(stamp, value.timezone, false, true).slice(11), number);
      const previous = target.get(metric) || 0;
      target.set(
        metric,
        daily ? Math.max(previous, number / divisor) : previous + number / divisor,
      );
    }

    if (workout) {
      add('workouts', 1);
      const duration = amount(value.duration) ?? (milliseconds(value.end_time) - stamp) / 1000;
      add('minutes', duration, 60);
      add('steps', value.steps);
      add('km', value.distance, 1000);
      add('move', value.calories);
    } else if (key === 'steps') {
      add('steps', value.steps);
      add('stepDistance', value.distance, 1000);
      add('stepCalories', value.calories);
    } else if (key === 'distance') add('km', value.distance, 1000);
    else if (key === 'calories') add('move', value.calories);
    else if (key === 'sleep') {
      const minutes =
        amount(value.total_duration) ??
        amount(value.sleep_duration) ??
        (milliseconds(value.wake_up_time) - milliseconds(value.bedtime)) / 60000;
      if (minutes > 0 && minutes <= 1440) add('sleep', minutes, 60);
    } else if (!daily) {
      const bpm = amount(value.bpm);
      if (!bpm) return;
      const metric = key === 'heart_rate' ? 'heart' : 'rest';
      const pulse = source.pulse.get(metric) ?? { sum: 0, count: 0 };
      source.pulse.set(metric, { sum: pulse.sum + bpm, count: pulse.count + 1 });
    }
  }

  finish() {
    let multiple = false;
    const result = [];
    for (const [date, sources] of this.days) {
      const row: Record<string, string | number | number[]> = { date };
      const metrics = new Map<string, { priority: number; value: number }>();
      const pulse = new Map<string, { sum: number; count: number }>();
      for (const source of sources.values()) {
        // Prefer daily reports, then fine-grained records, then workout-only
        // estimates. Never add workout totals on top of a full day's activity.
        for (const [priority, values] of [
          source.sessions,
          source.samples,
          source.daily,
        ].entries()) {
          for (const [name, value] of values) {
            // A step sample can repeat data published in a dedicated stream.
            if (name === 'stepDistance' && values.has('km')) continue;
            const metric = name === 'stepCalories' ? 'move' : name === 'stepDistance' ? 'km' : name;
            const rank = name === 'stepCalories' ? 0 : priority + 1;
            const previous = metrics.get(metric);
            if (previous && previous.priority === rank) multiple = true;
            if (
              !previous ||
              rank > previous.priority ||
              (rank === previous.priority && value > previous.value)
            ) {
              metrics.set(metric, { priority: rank, value });
              if (metric === 'steps') {
                delete row.hours;
                if (source.hours?.length) row.hours = source.hours;
              }
            }
          }
        }
        for (const [name, item] of source.pulse) {
          const prior = pulse.get(name) ?? { sum: 0, count: 0 };
          pulse.set(name, { sum: prior.sum + item.sum, count: prior.count + item.count });
        }
      }
      for (const [name, { value }] of metrics) row[name] = value;
      for (const [name, { sum, count }] of pulse) row[name] = sum / count;
      if (metrics.size || pulse.size) result.push(row);
    }
    if (!result.length) throw Error('records');
    return { result, multiple, skipped: this.skipped };
  }
}

const crcTable = Array.from({ length: 256 }, (_, c) => {
  for (let bit = 0; bit < 8; bit++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

export async function readXiaomi(inputs: Input[]) {
  const report = new XiaomiReport();
  const total = inputs.reduce((sum, { entry, file }) => sum + (entry?.size ?? file.size), 0);
  let consumed = 0,
    last = 0;
  for (const { file, entry } of inputs) {
    let names: string[] = [];
    const parser = new CsvReader((fields) => {
      if (!names.length) {
        names = headerNames(fields);
        if (!isFitnessHeader(names)) throw Error('format');
      } else report.consume(names, fields);
    });
    const stream = entry ? (await openEntry(file, entry)).stream : file.stream();
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    let crc = -1,
      count = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      count += value.length;
      if (entry) {
        if (count > entry.size) throw Error('format');
        for (const byte of value) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
      }
      parser.push(decoder.decode(value, { stream: true }));
      consumed += value.length;
      if (Date.now() - last > 150) {
        postMessage({ progress: consumed / total });
        last = Date.now();
      }
    }
    if (entry && (count !== entry.size || ~crc >>> 0 !== entry.crc)) throw Error('format');
    parser.push(decoder.decode());
    parser.finish();
  }
  return report.finish();
}
