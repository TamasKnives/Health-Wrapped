import { dates, headerFields, jsonKeys, metricFromPath, newScan, noteLayout } from './layout';
import { googleHeader, googlePath, readTakeout } from './takeout';
import { entries, openEntry, type ZipEntry } from './zip';
import { readApple } from './reader';
import { readAndroid } from './android';
import { readXiaomi } from './xiaomi';
import { headerNames, isFitnessHeader } from './csv';

type Provider = 'fit' | 'health' | 'apple' | 'google' | 'xiaomi';
const healthFiles =
  /(^|\/)(health_connect_export\.db|(steps|distance|active_calories|resting_heart_rate|heart_rate|exercise_session|sleep_session)\.ndjson)$/i;
const fitnessFiles = /(^|[_/])(aggregated_fitness_data|fitness_data|sport_record)(?:_\d+)?\.csv$/i;

// Check content as well as file names. A renamed download should still work.
function sniff(text: string): Provider | undefined {
  if (text.startsWith('SQLite format 3\0')) return 'google';
  if (/^\s*</.test(text) && /<HealthData\b|<!DOCTYPE HealthData/.test(text)) return 'apple';
  if (/^\s*\{/.test(text) && /"recordType"\s*:\s*"\w+Record"/.test(text)) return 'google';
  const header = text
    .split(/[\r\n]/, 1)[0]
    .replaceAll('"', '')
    .split(/[,;\t]/);
  if (isFitnessHeader(headerNames(header))) return 'xiaomi';
  return googleHeader(text);
}

async function preview(file: File, entry: ZipEntry, firstLine = true) {
  const { stream } = await openEntry(file, entry);
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let prefix = '';
  try {
    while (prefix.length < 16384 && (!firstLine || !prefix.includes('\n'))) {
      const { value, done } = await reader.read();
      if (done) break;
      prefix += decoder.decode(value.subarray(0, 16384), { stream: true });
    }
    return prefix;
  } finally {
    await reader.cancel();
  }
}

// Diagnostic counts never contain paths, account identifiers or record values.
let diagnostics:
  | {
      csv: number;
      json: number;
      nested: number;
      recognized: number;
      takeout: boolean;
      scan?: ReturnType<typeof newScan>;
    }
  | undefined;
async function detect(files: File[]) {
  const [file] = files;
  if (!file) throw Error('format');
  const archive = await entries(file);
  if (!archive) {
    const provider = sniff(await file.slice(0, 65536).text()) ?? googlePath(file.name);
    if (files.length > 1) {
      if (provider !== 'xiaomi' && provider !== 'health' && provider !== 'fit')
        throw Error('mixed');
      if (new Set(files.map((item) => item.name)).size !== files.length) throw Error('mixed');
      for (const other of files.slice(1)) {
        if ((sniff(await other.slice(0, 4096).text()) ?? googlePath(other.name)) !== provider)
          throw Error('mixed');
      }
    }
    if (!provider) throw Error(/\.(db|sqlite|ndjson)$/i.test(file.name) ? 'HC-format' : 'format');
    return { provider, inputs: files.map((file) => ({ file })) };
  }

  if (files.length !== 1) throw Error('mixed');
  const members = archive.filter((entry) => !entry.name.includes('__MACOSX') && entry.size > 0);
  diagnostics = {
    csv: members.filter((e) => /\.csv$/i.test(e.name)).length,
    json: members.filter((e) => /\.json$/i.test(e.name)).length,
    nested: members.filter((e) => /\.zip$/i.test(e.name)).length,
    recognized: 0,
    takeout: /^takeout-/i.test(file.name) || members.some((e) => /^takeout\//i.test(e.name)),
  };
  if (members.some((e) => e.flag & 1)) throw Error('locked');
  const candidates = new Set<Provider>();
  const inputs: { file: File; entry: ZipEntry }[] = [];
  let probes = 0;
  const pending: ZipEntry[] = [];
  const csvNames = new Set<string>();
  for (const entry of members) {
    const name = entry.name;
    const takeout = googlePath(name);
    if (takeout) {
      candidates.add(takeout);
      inputs.push({ file, entry });
    } else if (healthFiles.test(name)) candidates.add('google');
    else if (/\.xml$/i.test(name) && !/cda\.xml$/i.test(name) && !(entry.flag & 1)) {
      if (sniff(await preview(file, entry, false)) === 'apple') {
        if (candidates.has('apple')) throw Error('mixed');
        candidates.add('apple');
        inputs.push({ file, entry });
      }
    } else if (
      fitnessFiles.test(name) ||
      (/\.csv$/i.test(name) &&
        !(entry.flag & 1) &&
        probes++ < 32 &&
        sniff(await preview(file, entry)) === 'xiaomi')
    ) {
      const baseName = name.split('/').pop()!;
      if (csvNames.has(baseName)) throw Error('mixed');
      csvNames.add(baseName);
      candidates.add('xiaomi');
      inputs.push({ file, entry });
    } else if (/\.(csv|json)$/i.test(name)) pending.push(entry);
  }

  // Takeout folder names vary with product and language. Scan bounded prefixes
  // in small batches, including records that occur late in the directory.
  const onlyGoogle = [...candidates].every((p) => p === 'fit' || p === 'health');
  if (onlyGoogle && pending.length) {
    const scan = (diagnostics.scan = newScan());
    const fallback = diagnostics.takeout && candidates.size === 0;
    const queue = pending.filter(
      (e) =>
        fallback ||
        /(^|[\\/])(fit|google fit|zdraví|google zdraví|zdraví google|google health|fitbit|health|physical activity[^/]*|sleep[^/]*)[\\/]/i.test(
          e.name,
        ),
    );
    const batchSize = 12;
    let last = 0;
    for (let i = 0; i < queue.length; i += batchSize) {
      const batch = queue.slice(i, i + batchSize);
      const results = await Promise.all(
        batch.map(async (entry) => {
          const json = /\.json$/i.test(entry.name);
          let text: string;
          try {
            text = await preview(file, entry, !json);
          } catch {
            scan.unreadable++;
            return;
          }
          const keys = json ? jsonKeys(text) : headerFields(text);
          noteLayout(scan, json ? 'json' : 'csv', keys);
          if (!keys.some((k) => dates.includes(k))) return;
          const metric = metricFromPath(entry.name);
          const generic = keys.some((k) => k === 'value' || k === 'count');
          if (json) {
            if (
              metric &&
              (generic ||
                keys.includes('minutesasleep') ||
                keys.includes('duration') ||
                keys.includes('bpm'))
            )
              return 'health';
            if (
              keys.some((k) =>
                [
                  'steps',
                  'stepcount',
                  'minutesasleep',
                  'floors',
                  'distancem',
                  'calorieskcal',
                  'beatsperminute',
                ].includes(k),
              )
            )
              return 'health';
            return;
          }
          if (metric && generic && metric !== 'exercise' && metric !== 'sleep') return 'health';
          return googleHeader(text);
        }),
      );
      results.forEach((provider, j) => {
        if (provider) {
          candidates.add(provider);
          inputs.push({ file, entry: batch[j] });
        }
      });
      if (Date.now() - last > 150) {
        postMessage({ scanning: Math.min(i + batch.length, queue.length), total: queue.length });
        last = Date.now();
      }
    }
  }
  diagnostics.recognized = inputs.length;
  if (candidates.size > 1) throw Error('mixed');
  const [provider] = candidates;
  if (!provider) throw Error('format');
  return { provider, inputs };
}

async function importFiles(files: File[]) {
  const { provider, inputs } = await detect(files);
  try {
    const report =
      provider === 'fit' || provider === 'health'
        ? await readTakeout(inputs, provider)
        : provider === 'xiaomi'
          ? await readXiaomi(inputs)
          : provider === 'google'
            ? await readAndroid(files[0])
            : await readApple(files[0], 'entry' in inputs[0] ? inputs[0].entry : undefined);
    postMessage({ ...report, provider });
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    const reason = ['accounts', 'size', 'records', 'mixed'].includes(code) ? code : 'format';
    const prefix = { fit: 'GF', health: 'GH', apple: 'AH', google: 'HC', xiaomi: 'MI' }[provider];
    postMessage({ diagnostics, error: prefix + '-' + reason });
  }
}

// Never echo file names, raw values, database errors or account identifiers.
onmessage = ({ data }) =>
  importFiles(data).catch((error) => {
    const code = error?.message;
    postMessage({
      diagnostics,
      error: ['size', 'split', 'locked', 'mixed', 'HC-format'].includes(code) ? code : 'format',
    });
  });
