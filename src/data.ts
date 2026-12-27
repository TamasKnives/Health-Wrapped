import { highlights } from './highlights';

export function calendar(y: number) {
  const out = [];
  for (let i = Date.UTC(y, 0, 1); i < Date.UTC(+y + 1, 0, 1); i += 86400000)
    out.push(new Date(i).toISOString().slice(0, 10));
  return out;
}

// Create repeatable demo records for the two platform previews.
export function sample(google = false, demoType = 'google') {
  let seed = demoType === 'fit' ? 321 : demoType === 'health' ? 624 : google ? 443 : 105;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return [2025, 2026].flatMap((y) =>
    calendar(y).map((date, i) => {
      const steps = Math.round(
        (2000 + r() ** 1.5 * 15800) * (y === 2025 ? 0.84 : 1) * (1 - 0.18 * Math.cos(i / 58)),
      );
      const hours = Array(24).fill(0);
      const peak = demoType === 'health' ? 21 : google ? 8 : 17;
      hours[peak] = Math.round(steps * 0.52);
      hours[12] = Math.floor(steps * 0.26);
      hours[15] = steps - hours[peak] - hours[12];
      if (google && ['fit', 'health'].includes(demoType)) {
        const day = {
          date,
          hours,
          steps,
          km: steps * 0.00071,
          energy: Math.round(1550 + steps * 0.05 + r() * 210),
          heart: 65 + 15 * r(),
        };
        if (demoType === 'fit')
          return {
            ...day,
            exercise: Math.floor(steps / 205),
            points: Math.floor((steps / 300) * r()),
          };
        return {
          ...day,
          floors: Math.floor(steps / 1100 + r() * 3),
          rest: 54 + 9 * r(),
          sleep: 6 + r() * 3,
          ...(r() < 0.32 ? { workouts: 1, minutes: 25 + Math.floor(r() * 40) } : {}),
        };
      }
      if (google)
        return {
          date,
          hours,
          steps,
          km: steps * 0.000728,
          move: Math.round(steps * 0.046 + r() * 126),
          floors: Math.floor(steps / 1020 + r() * 4),
          sleep: 6 + r() * 3,
          heart: 68 + 12 * r(),
          rest: 55 + 10 * r(),
          ...(r() < 0.36 ? { workouts: 1, minutes: 20 + Math.floor(r() * 50) } : {}),
        };
      return {
        date,
        hours,
        steps,
        km: steps * 0.000692,
        move: Math.round(steps * 0.049 + r() * 180),
        goal: 480,
        floors: Math.floor(steps / 1150 + r() * 5),
        exercise: Math.floor(steps / 245),
        stand: Math.floor(7 + r() * 9),
        sleep: 6 + r() * 3,
        heart: 68 + 12 * r(),
        rest: 55 + 10 * r(),
        ...(r() < 0.32 ? { workouts: 1, minutes: 20 + Math.floor(r() * 50) } : {}),
      };
    }),
  );
}
export const colors = ['#ff3266', '#b6fa29', '#39e7fa', '#b89aff', '#ffac46'];

// A year of zero selects the complete recorded history.
export function summary(
  data: any[],
  year: number,
  cz: boolean,
  google = false,
  xiaomi = false,
  takeout = false,
) {
  const fmt = (n: number, p = 0) =>
    n.toLocaleString(cz ? 'cs-CZ' : 'en-US', { maximumFractionDigits: p });
  const date = (s: string) =>
    new Date(s).toLocaleDateString(cz ? 'cs-CZ' : 'en-GB', {
      day: 'numeric',
      month: 'long',
      year: year ? undefined : 'numeric',
      timeZone: 'UTC',
    });
  const t = (a: string, b: string) => (cz ? b : a);
  const days = data
    .filter((d) => !year || +d.date.slice(0, 4) === year)
    .sort((a, b) => a.date.localeCompare(b.date));
  const first = days[0].date,
    lastDate = days.at(-1).date;
  const span = year
    ? calendar(year).length
    : 1 + (Date.parse(lastDate) - Date.parse(first)) / 86400000;
  const timeline = Array.from(
    { length: 1 + +lastDate.slice(0, 4) - +first.slice(0, 4) },
    (_, i) => +first.slice(0, 4) + i,
  );
  const current = year || timeline.at(-1),
    previous = current - 1;
  const history = new Map(data.map((d) => [d.date, d]));
  const cards: any[] = [],
    hidden: string[] = [];
  // Compare exactly the calendar dates available in both years for this metric.
  function compare(list: any[], k: string, avg: boolean, p: number, unit: string) {
    let a = 0,
      b = 0,
      n = 0;
    for (const d of list) {
      if (+d.date.slice(0, 4) !== current) continue;
      const past = history.get(previous + d.date.slice(4));
      if (past?.[k] == null) continue;
      a += d[k];
      b += past[k];
      n++;
    }
    if (!n) return null;
    if (avg) {
      a /= n;
      b /= n;
    }
    const diff = a - b;
    const pct = b ? (diff / b) * 100 : 0;
    const signed = (v: number, places: number) =>
      Math.abs(v) < 1e-8
        ? '0'
        : (v > 0 ? '+' : '−') +
          (Math.abs(v) < 10 ** -places ? t('<0.1', '<0,1') : fmt(Math.abs(v), places));
    const delta = b
      ? signed(pct, 1) + '%'
      : signed(diff, 1) + (unit ? ' ' + unit : t(' total', ' celkem'));
    const coverage = n + t(n === 1 ? ' matched day' : ' matched days', ' shodných dní');
    const format = (v: number) => fmt(v, p) + (unit ? ' ' + unit : '');
    const values = previous + ' → ' + current + ' · ' + format(b) + ' → ' + format(a);
    return { a, b, n, delta, coverage, values, format };
  }

  // Use sums for cumulative metrics and daily means for averages.
  function metric(k: string, name: string, unit: string, c: number, avg = false, p = 0) {
    const list = days.filter((d) => d[k] != null);
    if (!list.length) return;
    const peak = list.reduce((a, b) => (a[k] >= b[k] ? a : b));
    const total = list.reduce((s, d) => s + d[k], 0);
    if (total === 0) {
      hidden.push(name);
      return;
    }
    const sparse = list.length < 7;
    const comparison = avg && sparse ? null : compare(list, k, avg, p, unit);
    const buckets = year
      ? Array.from({ length: 12 }, (_, i) => list.filter((d) => +d.date.slice(5, 7) === i + 1))
      : timeline.map((y) => list.filter((d) => +d.date.slice(0, 4) === y));
    const bars = buckets.map((g) =>
      g.length ? g.reduce((s, d) => s + d[k], 0) / (avg ? g.length : 1) : null,
    );
    const value = fmt(total / (avg ? list.length : 1), p);
    cards.push({
      sparse,
      comparison,
      k,
      name,
      unit,
      color: colors[c],
      list,
      peak,
      bars,
      value,
      p,
      avg,
      total,
      detail: avg
        ? list.length + t(list.length === 1 ? ' day recorded' : ' days recorded', ' dní se záznamy')
        : fmt(total / list.length, 1) + t(' per recorded day', ' za zaznamenaný den'),
    });
  }
  metric('steps', t('Steps', 'Kroky'), '', 1);
  metric('km', t('Distance', 'Vzdálenost'), 'km', 2, false, 2);
  metric(
    'move',
    xiaomi
      ? t('Calories', 'Kalorie')
      : google
        ? t('Active energy', 'Aktivní energie')
        : t('Move', 'Pohyb'),
    'kcal',
    0,
  );
  metric('energy', t('Total calories', 'Kalorie celkem'), 'kcal', 0);
  metric('points', t('Heart Points', 'Kardio body'), '', 3, false, 1);
  metric('floors', t('Flights climbed', 'Vystoupaná patra'), '', 3);
  metric(
    'exercise',
    google ? t('Move Minutes', 'Minuty pohybu') : t('Exercise', 'Cvičení'),
    'min',
    1,
  );
  metric('stand', t('Stand hours', 'Hodiny stání'), 'h', 2);
  metric('workouts', t('Workouts', 'Tréninky'), '', 4);
  metric('minutes', t('Workout time', 'Doba tréninku'), 'min', 4);
  metric(
    'sleep',
    google && !takeout
      ? t('Avg. sleep session time', 'Doba spánkových relací')
      : t('Avg. sleep', 'Průměrný spánek'),
    'h',
    3,
    true,
    2,
  );
  metric('heart', t('Avg. heart rate', 'Průměrný tep'), 'bpm', 0, true, 1);
  metric('rest', t('Resting heart rate', 'Klidový tep'), 'bpm', 0, true, 1);
  metric('audio', t('Headphone average', 'Průměr ve sluchátkách'), 'dB', 4, true, 1);
  metric('standMin', t('Standing time', 'Doba stání'), 'min', 2);
  const features = highlights(cards, fmt, t);

  // Build the story sequence from the same metrics used in the overview.
  const stories: any[] = [];
  function add(title: string, value: string, sub: string, c: number) {
    stories.push({ title, value, sub, color: colors[c] });
  }
  const steps = cards.find((d) => d.k === 'steps'),
    km = cards.find((d) => d.k === 'km');
  function contrast(card: any) {
    const pair = card?.comparison;
    if (!pair) return;
    const { a, b, delta, format, n } = pair;
    const noun = card.k === 'steps' ? t(' steps', ' kroků') : '';
    const subjects: any = {
      steps: t('You took', 'Počet kroků'),
      km: t('You covered', 'Vzdálenost'),
      move: xiaomi ? t('You recorded', 'Kalorie') : t('You burned', 'Aktivní energie'),
      exercise: t('You exercised for', 'Doba cvičení'),
      sleep: t('Your sleep averaged', 'Průměrný spánek'),
    };
    const sub = t(
      'On ' +
        n +
        (n === 1 ? ' matching date, ' : ' matching dates, ') +
        subjects[card.k].toLowerCase() +
        ' ' +
        format(a) +
        noun +
        ' in ' +
        current +
        ' versus ' +
        format(b) +
        noun +
        ' in ' +
        previous +
        '.',
      subjects[card.k] +
        ' za shodné dny (' +
        n +
        '). V roce ' +
        current +
        ' to bylo ' +
        format(a) +
        ', v roce ' +
        previous +
        ' pak ' +
        format(b) +
        '.',
    );
    add(card.name + ' · ' + previous + ' → ' + current, delta, sub, colors.indexOf(card.color));
  }
  if (!year)
    add(
      t('From the beginning.', 'Od začátku.'),
      fmt(days.length),
      t(
        days.length === 1 ? 'day with records from ' : 'days with records from ',
        'dní se záznamy od ',
      ) +
        date(first) +
        t(' to ', ' do ') +
        date(lastDate) +
        '.',
      1,
    );
  if (steps) {
    add(
      t('Every step counted.', 'Každý krok se počítá.'),
      steps.value,
      t('steps across ', 'kroků za ') +
        steps.list.length +
        t(steps.list.length === 1 ? ' recorded day.' : ' recorded days.', ' dní se záznamy.'),
      1,
    );
    stories.at(-1).opening = true;
    add(
      t('Your biggest day.', 'Tvůj rekordní den.'),
      fmt(steps.peak.steps),
      t('steps on ', 'kroků dne ') + date(steps.peak.date) + '.',
      0,
    );
    stories.at(-1).symbol = 'star';
    const ten = steps.list.filter((d) => d.steps >= 10000).length;
    if (ten)
      add(
        t('The 10K club.', 'Klub deseti tisíc.'),
        fmt(ten),
        t(
          ten === 1 ? 'day with at least 10,000 steps.' : 'days with at least 10,000 steps.',
          'dní s alespoň 10 000 kroky.',
        ),
        3,
      );
    contrast(steps);
  }
  if (km)
    add(
      t('You went the distance.', 'Pořádný kus cesty.'),
      km.value + ' km',
      t('That’s about ', 'To je asi ') +
        fmt(km.total / 42.195, 1) +
        t(' marathon distances.', ' délek maratonu.'),
      2,
    );
  if (km) stories.at(-1).symbol = 'route';
  contrast(km);
  if (km) {
    const [, monza, earth] = features.distances;
    add(
      t('At the Italian Grand Prix', 'Na Velké ceně Itálie'),
      monza.value,
      t(
        'laps of Monza at 5.793 km each. That’s your recorded distance on the grid.',
        'kol v Monze při délce okruhu 5,793 km. Tolik měří tvoje zaznamenaná vzdálenost.',
      ),
      0,
    );
    add(
      t('Around the world', 'Kolem světa'),
      earth.value,
      t('of the way around Earth at the equator.', 'obvodu Země podél rovníku.'),
      2,
    );
  }
  if (steps?.top.length === 10) {
    const ten = steps.top.reduce((a, d) => a + d.steps, 0);
    add(
      t('Your top 10 days', 'Tvých 10 nejlepších dní'),
      fmt(ten),
      t(
        'steps in just ten days. That’s ' +
          fmt((ten / steps.total) * 100, 1) +
          '% of your steps in this period.',
        'kroků za pouhých deset dní. To je ' +
          fmt((ten / steps.total) * 100, 1) +
          ' % všech kroků za toto období.',
      ),
      1,
    );
  }
  if (steps && steps.list.length >= 14) {
    const names = t(
      'Sunday Monday Tuesday Wednesday Thursday Friday Saturday',
      'Neděle Pondělí Úterý Středa Čtvrtek Pátek Sobota',
    ).split(' ');
    const means = names.map((_, i) => {
      const g = steps.list.filter((d) => new Date(d.date).getUTCDay() === i);
      return g.reduce((s, d) => s + d.steps, 0) / (g.length || 1);
    });
    const max = Math.max(...means);
    add(
      t('Your power day.', 'Tvůj silný den.'),
      names[means.indexOf(max)],
      fmt(max) +
        t(
          ' steps on average. Your most active weekday by recorded steps.',
          ' kroků v průměru. Nejaktivnější den týdne podle kroků.',
        ),
      4,
    );
  }
  const goals = days.filter((d) => d.goal > 0 && d.move != null);
  let streak = 0,
    last = 0,
    best = 0,
    count = 0;
  for (const d of goals)
    if (d.move >= d.goal) {
      count++;
      const time = Date.parse(d.date);
      streak = time - last === 86400000 ? streak + 1 : 1;
      best = Math.max(best, streak);
      last = time;
    }
  if (goals.length) {
    add(
      t('Move ring closed.', 'Kroužek Pohyb.'),
      count + ' / ' + goals.length,
      t('goal days completed. Longest streak of ', 'splněných cílů. Nejdelší série ') +
        best +
        t(best === 1 ? ' day.' : ' days.', ' dní.'),
      0,
    );
    stories.at(-1).sensitive = true;
  }
  for (const card of cards.filter((c) => !['steps', 'km'].includes(c.k) && !(c.sparse && c.avg))) {
    const start = stories.length;
    add(card.name, card.value + ' ' + card.unit, card.detail + '.', colors.indexOf(card.color));
    if (card.bars.filter(Number.isFinite).length > 1) stories.at(-1).series = card.bars;
    if (['move', 'exercise', 'sleep'].includes(card.k)) contrast(card);
    if (['heart', 'rest', 'sleep', 'audio', 'energy', 'move'].includes(card.k))
      for (const slide of stories.slice(start)) slide.sensitive = true;
  }
  if (features.profile)
    add(
      t('Your activity style', 'Tvůj styl pohybu'),
      features.profile.title,
      features.profile.text,
      3,
    );
  if (!stories.length)
    add(
      t('Your records', 'Tvoje záznamy'),
      fmt(days.length),
      t(
        days.length === 1
          ? 'recorded day. More data is needed for a recap.'
          : 'recorded days. More data is needed for a recap.',
        'dní se záznamy. Pro souhrn je potřeba více dat.',
      ),
      2,
    );
  if (google) {
    const material = ['#ffad9f', '#a9c8ff', '#85e3bd', '#cdbbff', '#ffda83'];
    for (const entry of [...cards, ...stories, ...features.distances, ...features.awards])
      entry.color = material[colors.indexOf(entry.color)] || material[0];
  }
  return { features, hidden, timeline, span, current, previous, days, cards, stories, fmt, date };
}
