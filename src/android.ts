import { sampleHour, winningHours } from './hours';
import initSqlJs from 'sql.js/dist/sql-wasm-browser.js';
import { entries, openEntry } from './zip';

declare const SQLITE_BINARY: string;
const days = new Map<string, any>();
let multiple = false,
  missingOffset = false,
  skipped = 0;
function add(time: number, offset: any, source: any, k: string, value: number, end?: number) {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    !Number.isFinite(time) ||
    time < 0 ||
    time > 4102444799999
  )
    return;
  if (offset == null) {
    offset = 0;
    missingOffset = true;
  }
  if (typeof offset === 'string') {
    const m = /^([+-])(\d\d):(\d\d)$/.exec(offset);
    offset = m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 3600 + +m[3] * 60) : 0;
  }
  if (!Number.isFinite(offset) || Math.abs(offset) > 64800) return;
  const date = new Date(time + offset * 1000).toISOString().slice(0, 10);
  if (!days.has(date)) days.set(date, { date, by: new Map() });
  const d = days.get(date);
  if (k === 'heart' || k === 'rest') {
    d[k + 'Sum'] = (d[k + 'Sum'] || 0) + value;
    d[k + 'N'] = (d[k + 'N'] || 0) + 1;
    return;
  }
  if (!d.by.has(k)) d.by.set(k, new Map());
  const totals = d.by.get(k);
  if (k === 'steps' && (end == null || end - time <= 3600000))
    sampleHour(d, source, new Date(time + offset * 1000).getUTCHours(), value);
  totals.set(source, (totals.get(source) || 0) + value);
  if (totals.size > 1) multiple = true;
}

function session(sleep: boolean, start: number, end: number, zone: any, source: any) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return;
  if (sleep) add(end, zone, source, 'sleep', (end - start) / 3600000);
  else {
    add(start, zone, source, 'workouts', 1);
    add(start, zone, source, 'minutes', (end - start) / 60000);
  }
}

// Normalize NDJSON records from Health Connect Data Exporter.
function record(r: any) {
  const at = Date.parse(r.startTime || r.time),
    zone = r.startZoneOffset ?? r.zoneOffset,
    src = r.metadata?.dataOriginPackage;
  switch (r.recordType) {
    case 'StepsRecord':
      add(at, zone, src, 'steps', r.count, r.endTime ? Date.parse(r.endTime) : undefined);
      break;
    case 'DistanceRecord':
      if (r.meters != null) add(at, zone, src, 'km', r.meters / 1000);
      break;
    case 'ActiveCaloriesBurnedRecord':
      add(at, zone, src, 'move', r.kilocalories);
      break;
    case 'RestingHeartRateRecord':
      add(at, zone, src, 'rest', r.beatsPerMinute);
      break;
    case 'HeartRateRecord':
      for (const v of r.samples || [])
        add(Date.parse(v.time), zone, src, 'heart', v.beatsPerMinute);
      break;
    case 'ExerciseSessionRecord':
      session(false, at, Date.parse(r.endTime), zone, src);
      break;
    case 'SleepSessionRecord':
      session(true, at, Date.parse(r.endTime), r.endZoneOffset ?? zone, src);
      break;
  }
}

// Read supported tables from a Health Connect SQLite backup.
async function database(bytes: Uint8Array) {
  if (new TextDecoder().decode(bytes.subarray(0, 16)) !== 'SQLite format 3\0')
    throw Error('format');
  const SQL = await initSqlJs({
    wasmBinary: Uint8Array.from(atob(SQLITE_BINARY), (c) => c.charCodeAt(0)),
    printErr: () => {},
  });
  const db = new SQL.Database(bytes);
  try {
    db.run('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON; PRAGMA temp_store=MEMORY;');
    const tables = new Set(
      db
        .exec("SELECT name FROM sqlite_schema WHERE type='table' AND sql LIKE 'CREATE TABLE %'")[0]
        ?.values.map((r) => r[0]) || [],
    );
    // Identifiers in all queries are fixed by the app. No user-provided SQL.
    function read(table: string, columns: string, fn: Function, join = '') {
      if (!tables.has(table)) return;
      let st;
      try {
        st = db.prepare('SELECT ' + columns + ' FROM ' + table + ' ' + join);
        while (st.step()) fn(...st.get());
      } catch {
        skipped++;
      } finally {
        st?.free();
      }
    }
    const stepEnd =
      tables.has('steps_record_table') &&
      db
        .exec('PRAGMA table_info(steps_record_table)')[0]
        ?.values.some((column) => column[1] === 'end_time');
    for (const [table, column, key, scale] of [
      ['steps_record_table', 'count', 'steps', 1],
      ['distance_record_table', 'distance', 'km', 1000],
      ['active_calories_burned_record_table', 'energy', 'move', 1000],
      ['floors_climbed_record_table', 'floors', 'floors', 1],
    ] as const) {
      read(
        table,
        'start_time,start_zone_offset,app_info_id,' +
          column +
          (stepEnd && key === 'steps' ? ',end_time' : ''),
        (time, off, id, val, end) => {
          if (typeof val === 'number') add(time, off, id, key, val / scale, end);
        },
      );
    }
    read(
      'resting_heart_rate_record_table',
      'time,zone_offset,app_info_id,beats_per_minute',
      (t, o, id, v) => add(t, o, id, 'rest', v),
    );
    read(
      'heart_rate_record_series_table',
      's.epoch_millis,h.start_zone_offset,h.app_info_id,s.beats_per_minute',
      (t, o, id, v) => add(t, o, id, 'heart', v),
      's JOIN heart_rate_record_table h ON h.row_id=s.parent_key',
    );
    for (const sleep of [true, false]) {
      read(
        (sleep ? 'sleep' : 'exercise') + '_session_record_table',
        'start_time,end_time,' + (sleep ? 'end' : 'start') + '_zone_offset,app_info_id',
        (a, b, z, id) => session(sleep, a, b, z, id),
      );
    }
  } finally {
    db.close();
  }
}
const crcTable = Array.from({ length: 256 }, (_, c) => {
  for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

// Accept a backup database, an NDJSON file or a ZIP containing either.
export async function readAndroid(file: File) {
  const list = await entries(file);
  const db = list?.find((e) => /(^|\/)health_connect_export\.db$/i.test(e.name));
  const selected = !list
    ? [{ name: file.name, size: file.size }]
    : db
      ? [db]
      : list.filter(
          (e) =>
            /(^|\/)(steps|distance|active_calories|resting_heart_rate|heart_rate|exercise_session|sleep_session)\.ndjson$/i.test(
              e.name,
            ) && !e.name.includes('__MACOSX'),
        );
  if (!selected.length) throw Error('format');
  const total = selected.reduce((s, e) => s + e.size, 0);
  let done = 0,
    last = 0;
  for (const entry of selected) {
    const json = list
      ? /\.ndjson$/i.test(entry.name)
      : !(await file.slice(0, 16).text()).startsWith('SQLite format 3');
    if (!json && entry.size > 384 * 1024 * 1024) throw Error('size');
    const reader = (list ? (await openEntry(file, entry)).stream : file.stream()).getReader();
    const bytes = new Uint8Array(json ? 0 : entry.size),
      dec = new TextDecoder();
    let pos = 0,
      crc = -1,
      text = '';
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      const chunk = part.value;
      if (pos + chunk.length > entry.size) throw Error('format');
      if (list)
        for (let i = 0; i < chunk.length; i++) crc = crcTable[(crc ^ chunk[i]) & 255] ^ (crc >>> 8);
      if (json) {
        const lines = (text + dec.decode(chunk, { stream: true })).split('\n');
        text = lines.pop()!;
        if (text.length > 16777216) throw Error('size');
        for (const line of lines) if (line.trim()) record(JSON.parse(line));
      } else bytes.set(chunk, pos);
      pos += chunk.length;
      done += chunk.length;
      if (Date.now() - last > 150) {
        postMessage({ progress: (done / total) * 0.85 });
        last = Date.now();
      }
    }
    if (pos !== entry.size || (list && ~crc >>> 0 !== entry.crc)) throw Error('format');
    if (json) {
      text += dec.decode();
      if (text.trim()) record(JSON.parse(text));
    } else await database(bytes);
  }
  const result = [];
  for (const d of days.values()) {
    const row: any = { date: d.date };
    for (const [key, map] of d.by) row[key] = Math.max(...map.values());
    for (const key of ['heart', 'rest']) if (d[key + 'N']) row[key] = d[key + 'Sum'] / d[key + 'N'];
    const hours = winningHours(d, d.by.get('steps'));
    if (hours?.length) row.hours = hours;
    result.push(row);
  }
  if (!result.length) throw Error('records');
  return { result, multiple, missingOffset, skipped };
}
