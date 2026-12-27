// Only fixed, known labels are allowed into the support summary.
// Unknown columns, record values and the original paths stay in the worker.
export const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');

const aliases: Record<string, string> = {
  datum: 'date',
  den: 'date',
  day: 'date',
  calendardate: 'date',
  localdate: 'date',
  cas: 'timestamp',
  casoverazitko: 'timestamp',
  datumacas: 'datetime',
  datumacaszacatku: 'starttime',
  caszahajeni: 'starttime',
  caszacatku: 'starttime',
  zacatek: 'starttime',
  timestampms: 'timestamp',
  timestampmillis: 'timestamp',
  timestamputc: 'timestamp',
  starttimemillis: 'starttime',
  starttimems: 'starttime',
  starttimeutc: 'starttime',
  startdatetime: 'starttime',
  endtimeutc: 'endtime',
  time: 'timestamp',
  kroky: 'steps',
  pocetkroku: 'stepcount',
  totalsteps: 'steps',
  stepscount: 'steps',
  stepstaken: 'steps',
  stepcountsteps: 'stepcount',
  stepssteps: 'steps',
  stepstotal: 'steps',
  vystoupanapatra: 'floors',
  patra: 'floors',
  floorsclimbed: 'floors',
  vzdalenostm: 'distancem',
  vzdalenostkm: 'distancekm',
  distancemeters: 'distancem',
  distanceinmeters: 'distancem',
  kaloriekcal: 'calorieskcal',
  kalorie: 'calories',
  tepovafrekvencebpm: 'bpm',
  heartratebpm: 'bpm',
  pocetminutspanku: 'minutesasleep',
  konecspanku: 'sleepend',
  hodnota: 'value',
  pocet: 'count',
};
export function field(text: string) {
  const key = normalize(text);
  return Object.hasOwn(aliases, key) ? aliases[key] : key;
}
export const dates = [
  'sleepend',
  'date',
  'timestamp',
  'starttime',
  'starttimestamp',
  'datetime',
  'dateofsleep',
  'endtime',
];
const labels = new Set([
  ...dates,
  'steps',
  'stepcount',
  'floors',
  'distance',
  'distancem',
  'distancekm',
  'calories',
  'calorieskcal',
  'minutesasleep',
  'beatsperminute',
  'bpm',
  'restingheartrate',
  'count',
  'value',
  'heartpoints',
  'moveminutescount',
  'fitvalue',
  'datapoints',
  'starttimenanos',
  'recordtype',
  'duration',
  'activitytype',
  'datasource',
  'source',
  'data',
  'interval',
  'samples',
  'metric',
  'unit',
  'type',
]);

const metrics: Record<string, string> = {
  steps: 'steps',
  stepcount: 'steps',
  stepsintraday: 'steps',
  kroky: 'steps',
  pocetkroku: 'steps',
  floors: 'floors',
  patra: 'floors',
  vystoupanapatra: 'floors',
  calories: 'calories',
  kalorie: 'calories',
  heartrate: 'heart_rate',
  tepovafrekvence: 'heart_rate',
  srdecnitep: 'heart_rate',
  restingheartrate: 'resting_heart_rate',
  dailyrestingheartrate: 'resting_heart_rate',
  klidovytep: 'resting_heart_rate',
  sleep: 'sleep',
  spanek: 'sleep',
  usersleeps: 'sleep',
  exercise: 'exercise',
  cviceni: 'exercise',
};
export function metricFromPath(path: string) {
  const parts = path
    .replace(/\\/g, '/')
    .replace(/\.(json|csv)$/i, '')
    .split('/')
    .reverse();
  for (const part of parts.slice(0, 3)) {
    const key = normalize(part.replace(/[0-9]+/g, ''));
    if (Object.hasOwn(metrics, key)) return metrics[key];
  }
}

export function headerFields(text: string) {
  return text
    .trimStart()
    .split(/[\r\n]/, 1)[0]
    .split(/[,;\t]/)
    .map(field);
}
export function jsonKeys(text: string) {
  return [...text.matchAll(/"([^"\\\r\n]{1,60})"\s*:/g)].map((match) => field(match[1]));
}

export function newScan() {
  return { csv: 0, json: 0, unreadable: 0, layouts: {} as Record<string, number> };
}
export function noteLayout(scan: ReturnType<typeof newScan>, type: 'csv' | 'json', keys: string[]) {
  scan[type]++;
  const signature =
    type.toUpperCase() +
    ' · ' +
    ([...new Set(keys.filter((key) => labels.has(key)))].sort().slice(0, 10).join(', ') || '—');
  scan.layouts[signature] = (scan.layouts[signature] || 0) + 1;
}
