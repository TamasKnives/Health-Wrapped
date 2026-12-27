import { CsvReader } from './csv';
import { openEntry, type ZipEntry } from './zip';

export type GoogleProvider = 'fit' | 'health';
type Input = { file: File; entry?: ZipEntry };
import { bin, clock } from './hours';
type Reading = { total: number; count: number; priority: number };
type Daily = Map<string, Reading>;

import { dates, field, headerFields, metricFromPath, normalize } from './layout';
const base = (path: string) => path.split('/').pop()!.toLowerCase();
const legacy =
  /^(steps|floors|calories|heart_rate|resting_heart_rate|sleep|exercise)(?:[-_]\d.*)?\.json$/i;
const healthCsv =
  /^(steps|distance|floors|calories|heart_rate|daily_resting_heart_rate|resting_heart_rate|user_sleeps|usersleeps|step_count|steps_intraday)(?:[-_]\d.*)?\.csv$/i;

export function googlePath(path: string): GoogleProvider | undefined {
  if (
    ['dennimetrikyaktivity', 'dennimetrikyaktivit', 'dailyactivitymetrics'].includes(
      normalize(base(path).replace(/\.csv$/i, '')),
    ) &&
    /\.csv$/i.test(path)
  )
    return 'fit';
  const name = base(path).replace(/[ -]+/g, '_');
  if (legacy.test(name) || healthCsv.test(name)) return 'health';
}

// Fit includes a daily table and one file of time intervals per day.
// A start time alone is also common in other providers' data.
function fitIntervals(names: string[]) {
  return ['starttime', 'calorieskcal', 'distancem', 'stepcount'].every((key) =>
    names.includes(key),
  );
}

export function googleHeader(text: string): GoogleProvider | undefined {
  const names = headerFields(text);
  if (fitIntervals(names)) return 'fit';
  if (!names.some((n) => dates.includes(n))) return;
  if (
    names.includes('date') &&
    !names.some((n) => ['timestamp', 'starttime', 'datetime'].includes(n)) &&
    names.some((n) =>
      [
        'stepcount',
        'moveminutescount',
        'heartpoints',
        'heartminutes',
        'distancekm',
        'distancem',
      ].includes(n),
    )
  )
    return 'fit';
  if (
    names.some((n) =>
      [
        'steps',
        'stepcount',
        'floors',
        'beatsperminute',
        'bpm',
        'calories',
        'calorieskcal',
        'distance',
        'distancem',
        'distancekm',
        'minutesasleep',
        'restingheartrate',
        'restingheartratebpm',
      ].includes(n),
    )
  )
    return 'health';
}

function number(value: unknown) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return;
  const n = Number(String(value).replace(',', '.'));
  if (Number.isFinite(n) && n >= 0) return n;
}

// Explicit instants are grouped in the computer's time zone. Daily dates
// and legacy records without offsets retain the calendar date in the file.
function localDay(value: string) {
  const raw = String(value || '').trim();
  if (/^\d{10}(?:\d{3})?$/.test(raw))
    return localDay(new Date(Number(raw) * (raw.length === 10 ? 1000 : 1)).toISOString());
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})(?:\s|$)/.exec(raw);
  const cz = /^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})(?:\s|$)/.exec(raw);
  let day = raw.slice(0, 10);
  if (us || cz) {
    const [, a, b, y] = (us || cz)!;
    day =
      (y.length === 2 ? '20' : '') +
      y +
      '-' +
      (us ? a : b).padStart(2, '0') +
      '-' +
      (us ? b : a).padStart(2, '0');
  } else if (raw.length > 10 && /(?:Z|[+-]\d\d:?\d\d)$/.test(raw)) {
    const instant = new Date(raw.replace(' ', 'T').replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
    if (!Number.isFinite(+instant)) return '';
    day = new Date(+instant - instant.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  if (!/^(19|20)\d\d-\d\d-\d\d$/.test(day) || !Number.isFinite(Date.parse(day))) return '';
  return new Date(day).toISOString().startsWith(day) ? day : '';
}

const checksumTable = Array.from({ length: 256 }, (_, c) => {
  for (let bit = 0; bit < 8; bit++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

export async function readTakeout(inputs: Input[], provider: GoogleProvider) {
  const days = new Map<string, Daily>();
  let skipped = 0,
    consumed = 0,
    last = 0;
  const total = inputs.reduce((s, i) => s + (i.entry?.size ?? i.file.size), 0);
  const timed = new Map<string, number[]>();
  const legacyHours = new Map<string, number[]>();
  // Use the same time zone as localDay for ISO timestamps with offsets.
  function timedSteps(target: Map<string, number[]>, date: string, stamp: string, raw: unknown) {
    const hour = /(?:Z|[+-]\d\d:?\d\d)$/.test(stamp) ? new Date(stamp).getHours() : clock(stamp);
    if (!Number.isFinite(hour)) return;
    if (!target.has(date)) target.set(date, []);
    bin(target.get(date)!, hour, number(raw) ?? 0);
  }
  const seen = new Set<string>();

  function add(date: string, key: string, raw: unknown, priority: number, divisor = 1) {
    const value = number(raw);
    if (!date || value === undefined) return;
    if (!days.has(date)) days.set(date, new Map());
    const metrics = days.get(date)!;
    const previous = metrics.get(key);
    // Higher priority wins for each metric and date, including explicit zeroes.
    // Fit daily values (3) replace summed intervals (2) in either file order.
    // Google Health CSV (2) likewise supersedes legacy JSON (1).
    if (previous && previous.priority > priority) return;
    if (!previous || previous.priority < priority || priority === 3) {
      metrics.set(key, { total: value / divisor, count: 1, priority });
    } else {
      previous.total += value / divisor;
      previous.count++;
    }
  }

  for (const { file, entry } of inputs) {
    const path = entry?.name ?? file.name;
    const name = base(path);
    const inferred = metricFromPath(path);
    // A steps folder and a heart-rate folder may each use the same date as the filename.
    const identity = (inferred ?? '') + '/' + name;
    if (seen.has(identity)) throw Error('mixed');
    seen.add(identity);
    const old = name.endsWith('.json')
      ? (legacy.exec(name.replace(/[ -]+/g, '_'))?.[1] ?? inferred ?? 'structured')
      : undefined;
    if (old && (entry?.size ?? file.size) > 64 * 1024 ** 2) throw Error('size');
    let headers: string[] = [];
    let intervals = false;
    // Some interval tables contain only clock times. Never invent a date.
    const datedName = name.match(/(?:^|[^0-9])((?:19|20)\d{2}-\d{2}-\d{2})(?!\d)/);
    const fileDay = datedName ? localDay(datedName[1]) : '';
    let json = '';
    const csv = new CsvReader((fields) => {
      if (!headers.length) {
        headers = fields.map(field);
        intervals = provider === 'fit' && fitIntervals(headers);
        return;
      }
      const get = (...names: string[]) => {
        for (const name of names) {
          const i = headers.indexOf(name);
          if (i >= 0 && fields[i]?.trim()) return fields[i];
        }
        return undefined;
      };
      const rawDate = (get(...dates) || '').trim();
      const clockOnly = /^\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:\s*[ap]m)?$/i.test(rawDate);
      const date = intervals && clockOnly ? fileDay : localDay(rawDate);
      if (!date) {
        skipped++;
        return;
      }
      const priority = provider === 'fit' && !intervals ? 3 : 2;
      const put = (key: string, value: unknown, divisor = 1) => {
        if (
          key === 'steps' &&
          (intervals || provider === 'health') &&
          Number.isFinite(clock(rawDate))
        ) {
          timedSteps(timed, date, rawDate, value);
        }
        add(date, key, value, priority, divisor);
      };
      if (provider === 'fit') {
        put('steps', get('stepcount', 'steps', 'pocetkroku', 'kroky'));
        put('km', get('distancem', 'vzdalenostm'), 1000);
        put('km', get('distancekm', 'vzdalenostkm'));
        put('energy', get('calorieskcal', 'kaloriekcal'));
        put('exercise', get('moveminutescount', 'moveminutes', 'minutypohybu', 'pocetminutpohybu'));
        put('points', get('heartpoints', 'heartminutes', 'kardiobody', 'bodyzakardio'));
        put(
          'heart',
          get('averageheartratebpm', 'averageheartratebpmcount', 'averageheartrate', 'prumernytep'),
        );
      } else {
        const key = normalize(inferred ?? name.replace(/[-_]\d.*|\.csv$/i, ''));
        const valueFor = (...keys: string[]) =>
          keys.includes(key) ? get('value', 'count') : undefined;
        put(
          'steps',
          get('steps', 'stepcount', 'kroky', 'pocetkroku') ??
            valueFor('steps', 'stepcount', 'stepsintraday'),
        );
        put('floors', get('floors', 'patra') ?? valueFor('floors'));
        put('energy', get('calories', 'calorieskcal', 'kaloriekcal') ?? valueFor('calories'));
        put(
          'km',
          get('distance', 'distancem', 'distancemeters', 'distanceinmeters', 'vzdalenostm') ??
            valueFor('distance'),
          1000,
        );
        put('km', get('distancekm'));
        put('sleep', get('minutesasleep'), 60);
        put('rest', get('restingheartrate', 'restingheartratebpm'));
        put(
          inferred === 'resting_heart_rate' || name.includes('resting') ? 'rest' : 'heart',
          get('beatsperminute', 'bpm', 'heartratebpm') ??
            valueFor('heartrate', 'restingheartrate', 'dailyrestingheartrate'),
        );
      }
    });
    const reader = (entry ? (await openEntry(file, entry)).stream : file.stream()).getReader();
    const decoder = new TextDecoder();
    let checksum = -1,
      length = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      consumed += value.length;
      if (entry) {
        if (length > entry.size) throw Error('format');
        for (const byte of value)
          checksum = checksumTable[(checksum ^ byte) & 255] ^ (checksum >>> 8);
      }
      const chunk = decoder.decode(value, { stream: true });
      if (old) json += chunk;
      else csv.push(chunk);
      if (Date.now() - last > 150) {
        postMessage({ progress: consumed / total });
        last = Date.now();
      }
    }
    if (entry && (length !== entry.size || ~checksum >>> 0 !== entry.crc)) throw Error('format');
    if (!old) {
      csv.push(decoder.decode());
      csv.finish();
      continue;
    }
    if (!json.trim()) {
      skipped++;
      continue;
    }
    const parsed = JSON.parse(json + decoder.decode());
    const rows = Array.isArray(parsed)
      ? parsed
      : (parsed?.sleep ??
        parsed?.activities ??
        parsed?.[old] ??
        parsed?.data ??
        parsed?.samples ??
        parsed?.records ??
        parsed?.steps ?? [parsed]);
    if (!Array.isArray(rows)) {
      skipped++;
      continue;
    }
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const fields = Object.fromEntries(Object.entries(row).map(([k, v]) => [field(k), v]));
      const date = localDay(
        String(
          row.dateOfSleep ??
            row.dateTime ??
            row.startTime ??
            row.date ??
            row.timestamp ??
            dates.map((k) => fields[k]).find((v) => v != null) ??
            '',
        ),
      );

      if (!date) {
        skipped++;
        continue;
      }
      if (old === 'structured') {
        timedSteps(
          legacyHours,
          date,
          String(row.dateTime ?? row.startTime ?? row.timestamp ?? ''),
          fields.steps ?? fields.stepcount,
        );
        add(date, 'steps', fields.steps ?? fields.stepcount, 1);
        add(date, 'floors', fields.floors, 1);
        add(date, 'sleep', fields.minutesasleep, 1, 60);
        add(date, 'heart', fields.bpm ?? fields.beatsperminute, 1);
        add(date, 'km', fields.distancem, 1, 1000);
        add(date, 'energy', fields.calorieskcal, 1);
        continue;
      }
      const value =
        row.value ??
        row[old] ??
        row.count ??
        fields.value ??
        fields.count ??
        fields[old] ??
        (old === 'steps' ? fields.stepcount : undefined);
      switch (old) {
        case 'sleep':
          add(date, 'sleep', row.minutesAsleep, 1, 60);
          break;
        case 'exercise':
          add(date, 'workouts', 1, 1);
          add(date, 'minutes', row.activeDuration ?? row.duration, 1, 60000);
          break;
        case 'heart_rate':
          add(date, 'heart', value?.bpm ?? value, 1);
          break;
        case 'resting_heart_rate':
          add(date, 'rest', value?.value ?? value?.bpm ?? value, 1);
          break;
        case 'calories':
          add(date, 'energy', value, 1);
          break;
        default:
          if (old === 'steps')
            timedSteps(
              legacyHours,
              date,
              String(row.dateTime ?? row.startTime ?? row.timestamp ?? ''),
              value,
            );
          add(date, old, value, 1);
      }
    }
  }
  const result = [];
  for (const [date, metrics] of days) {
    const row: Record<string, string | number | number[]> = { date };
    const hours = timed.get(date) ?? legacyHours.get(date);
    if (hours?.length) row.hours = hours;
    for (const [key, reading] of metrics)
      row[key] = reading.total / (['heart', 'rest'].includes(key) ? reading.count : 1);
    result.push(row);
  }
  if (!result.length) throw Error('records');
  return { result, skipped };
}
