import { sampleHour, winningHours, clock } from './hours';
import { openEntry, type ZipEntry } from './zip';

// Map HealthKit identifiers to the keys used by the dashboard.
const keys: Record<string, string> = {
  StepCount: 'steps',
  DistanceWalkingRunning: 'km',
  FlightsClimbed: 'floors',
  ActiveEnergyBurned: 'move',
  AppleExerciseTime: 'exercise',
  AppleStandTime: 'standMin',
  HeartRate: 'heart',
  RestingHeartRate: 'rest',
  SleepAnalysis: 'sleep',
  HeadphoneAudioExposure: 'audio',
};
const days: any = Object.create(null);
const day = (d: string) => (days[d] ??= { date: d });
let multiple = false;
function readTag(tag: string) {
  const rec = tag.startsWith('<Record ');
  const key = rec
    ? keys[/\btype="HK(?:Quantity|Category)TypeIdentifier(\w+)"/.exec(tag)?.[1] || '']
    : '';
  if (rec && !key) return;
  const attr = (name: string) => {
    const i = tag.indexOf(' ' + name + '="');
    if (i < 0) return '';
    const j = i + name.length + 3;
    return tag.slice(j, tag.indexOf('"', j));
  };
  const start = attr('startDate'),
    end = attr('endDate'),
    date = (attr('dateComponents') || start).slice(0, 10);
  if (!/^(19|20)\d\d-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date))) return;
  const d = day(date);
  if (tag.startsWith('<ActivitySummary')) {
    for (const [a, b] of Object.entries({
      activeEnergyBurned: 'ring',
      activeEnergyBurnedGoal: 'goal',
      appleExerciseTime: 'exerciseRing',
      appleStandHours: 'stand',
    })) {
      if (attr(a) && Number.isFinite(+attr(a)))
        d[b] =
          +attr(a) *
          (a.startsWith('active') && attr('activeEnergyBurnedUnit') === 'kJ' ? 1 / 4.184 : 1);
    }
    return;
  }
  if (!rec) {
    d.workouts = (d.workouts || 0) + 1;
    d.minutes =
      (d.minutes || 0) + (+attr('duration') || 0) * (attr('durationUnit') === 's' ? 1 / 60 : 1);
    return;
  }
  const stamp = (s: string) => Date.parse(s.slice(0, 19).replace(' ', 'T') + s.slice(20));
  if (key === 'sleep') {
    if (!/Asleep/.test(attr('value'))) return;
    const s = stamp(start),
      e = stamp(end);
    if (e > s && e - s <= 86400000) {
      const wake = new Date(
        Date.parse(end.slice(0, 10)) + (+end.slice(11, 13) >= 18 ? 86400000 : 0),
      )
        .toISOString()
        .slice(0, 10);
      (day(wake).spans ??= []).push([s, e]);
    }
    return;
  }
  let v = +attr('value');
  if (!attr('value') || !Number.isFinite(v) || v < 0) return;
  const unit = attr('unit');
  if (key === 'km') v *= unit === 'mi' ? 1.609344 : unit === 'm' ? 0.001 : 1;
  if (key === 'move' && unit === 'kJ') v /= 4.184;
  if (['heart', 'rest', 'audio'].includes(key)) {
    d[key + 'Sum'] = (d[key + 'Sum'] || 0) + v;
    d[key + 'N'] = (d[key + 'N'] || 0) + 1;
    return;
  }
  const sources = ((d.sources ??= {})[key] ??= new Map());
  const source = attr('sourceName');
  if (key === 'steps' && (!end || stamp(end) - stamp(start) <= 3600000))
    sampleHour(d, source, clock(start), v);
  sources.set(source, (sources.get(source) || 0) + v);
  if (sources.size > 1) multiple = true;
}

// Scan the XML in chunks and keep incomplete tags for the next chunk.
export async function readApple(f: File, entry?: ZipEntry) {
  const { stream, size, crc } = entry
    ? await openEntry(f, entry)
    : { stream: f.stream(), size: undefined, crc: undefined };
  const reader = stream.getReader(),
    dec = new TextDecoder();
  let buf = '',
    bytes = 0,
    last = 0,
    closed = false,
    check = -1;
  const table = Array.from({ length: 256 }, (_, c) => {
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c;
  });
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (crc !== undefined)
      for (let i = 0; i < value.length; i++)
        check = table[(check ^ value[i]) & 255] ^ (check >>> 8);
    buf += dec.decode(value, { stream: true });
    const re = /<(?:Record|Workout|ActivitySummary)\s[^>]*>|<\/HealthData>/g;
    let m;
    while ((m = re.exec(buf)))
      if (m[0] === '</HealthData>') closed = true;
      else readTag(m[0]);
    buf = buf.slice(buf.lastIndexOf('>') + 1);
    if (buf.length > 4194304) throw Error();
    if (Date.now() - last > 150) {
      postMessage({ progress: bytes / (size || f.size) });
      last = Date.now();
    }
  }
  if (!closed || (size !== undefined && (size !== bytes || ~check >>> 0 !== crc))) throw Error();

  // Resolve competing sources and merge overlapping sleep intervals.
  const result = [];
  for (const d of Object.values(days) as any[]) {
    for (const [k, s] of Object.entries(d.sources || {}) as any) d[k] = Math.max(...s.values());
    const hours = winningHours(d, d.sources?.steps);
    if (hours?.length) d.hours = hours;
    delete d.sources;
    if (d.ring != null) d.move = d.ring;
    if (d.exerciseRing != null) d.exercise = d.exerciseRing;
    for (const k of ['heart', 'rest', 'audio']) if (d[k + 'N']) d[k] = d[k + 'Sum'] / d[k + 'N'];
    if (d.spans) {
      let prev = 0;
      d.sleep = 0;
      for (const [s, e] of d.spans.sort((a, b) => a[0] - b[0])) {
        d.sleep += Math.max(0, e - Math.max(prev, s)) / 3600000;
        prev = Math.max(prev, e);
      }
      delete d.spans;
    }
    if (Object.keys(d).length > 1) result.push(d);
  }
  if (!result.length) throw Error();
  return { result, multiple };
}
