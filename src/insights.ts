import type { summary } from './data';

type Day = { date: string; steps?: number; hours?: number[] };
type Translate = (en: string, cs: string) => string;
type Report = ReturnType<typeof summary>;
const oneDay = 86400000;

function monday(day: string) {
  const utc = new Date(day);
  return new Date(+utc - ((utc.getUTCDay() + 6) % 7) * oneDay).toISOString().slice(0, 10);
}

// A missing day interrupts a streak. Seasons use recorded days as the denominator.
export function insights(report: Report, history: Day[], t: Translate) {
  const { fmt, date, features, cards } = report;
  const { steps, km } = features;
  const rows: Day[] = steps?.list ?? [];
  const floors = cards.find((c) => c.k === 'floors');
  const seasons = t('Winter Spring Summer Autumn', 'Zima Jaro Léto Podzim')
    .split(' ')
    .map((name) => ({ name, sum: 0, count: 0 }));
  const weeks = new Map<string, number>(),
    months = new Map<string, number>();
  const hours = Array(24).fill(0);
  let run = 0,
    best = 0,
    last = -Infinity,
    club = 0,
    weekend = 0,
    weekendDays = 0,
    timedDays = 0;
  for (const d of rows) {
    const n = d.steps!;
    const time = Date.parse(d.date);
    run = n < 10000 ? 0 : time - last === oneDay ? run + 1 : 1;
    last = time;
    best = Math.max(best, run);
    if (n >= 20000) club++;
    if ([0, 6].includes(new Date(time).getUTCDay())) {
      weekend += n;
      weekendDays++;
    }
    const season = seasons[Math.floor((+d.date.slice(5, 7) % 12) / 3)];
    season.count++;
    season.sum += n;
    const week = monday(d.date),
      month = d.date.slice(0, 7);
    weeks.set(week, (weeks.get(week) || 0) + n);
    months.set(month, (months.get(month) || 0) + n);
    if (d.hours?.length && n > 0) {
      timedDays++;
      d.hours.forEach((v, i) => (hours[i] += v));
    }
  }
  const peak = (map: Map<string, number>) => [...map].sort((a, b) => b[1] - a[1])[0];
  const week = peak(weeks),
    month = peak(months);
  const timed = hours.reduce((a, b) => a + b, 0);
  const peakHour = hours.indexOf(Math.max(...hours));
  const night = timed ? hours.slice(20).reduce((a, b) => a + b, 0) / timed : 0;
  const total = steps?.total ?? 0,
    distance = km?.total ?? 0;
  const enoughTime = timedDays >= 7 && timed >= total / 2 && timed <= total * 1.05;
  const owl = enoughTime && night > 0.5;
  const badges: any[] = [];
  function medal(
    name: string,
    desc: string,
    value: number,
    goal: number,
    color: string,
    available: boolean,
    earned = value >= goal,
  ) {
    badges.push({ name, desc, value, goal, color, available, earned: available && earned });
  }
  medal(
    t('Millionaire', 'Milionář'),
    t('1 million steps', '1 milion kroků'),
    total,
    1e6,
    '#bdff43',
    !!steps,
  );
  medal(
    t('Unstoppable', 'K nezastavení'),
    t('30 days in a row at 10K+', '30 dní v řadě s 10 tis. kroky'),
    best,
    30,
    '#ff4979',
    !!steps,
  );
  medal(
    t('Marathon Walker', 'Maratonec'),
    t('42.195 km in one day', '42,195 km za den'),
    km?.peak.km ?? 0,
    42.195,
    '#4de9ff',
    !!km,
  );
  medal(
    t('Mountain Goat', 'Kamzík'),
    t('1,000 floors', '1 000 pater'),
    floors?.total ?? 0,
    1000,
    '#c7abff',
    !!floors,
  );
  medal(
    t('Night Owl', 'Noční sova'),
    t('Over half of timed steps from 20–24 h', 'Většina časovaných kroků od 20 do 24 h'),
    night * 100,
    50,
    '#92afff',
    enoughTime,
    owl,
  );
  medal(
    t('World Explorer', 'Světoběžník'),
    t('40,075 km in total', 'Celkem 40 075 km'),
    distance,
    40075,
    '#68f3bc',
    !!km,
  );
  medal(
    t('Club 20K', 'Klub 20K'),
    t('100 days at 20K+', '100 dní s 20 tis. kroky'),
    club,
    100,
    '#ffbb58',
    !!steps,
  );
  const earned = badges.filter((b) => b.earned);
  const milestones: { date: string; label: string }[] = [];
  let cumulative = 0,
    next = 1e6;
  const first = new Set([10000, 20000, 30000]);
  for (const d of [...history].sort((a, b) => a.date.localeCompare(b.date))) {
    const n = d.steps ?? 0;
    for (const threshold of first)
      if (n >= threshold) {
        milestones.push({
          date: d.date,
          label: t('First day with ', 'Poprvé alespoň ') + fmt(threshold) + t('+ steps', ' kroků'),
        });
        first.delete(threshold);
      }
    cumulative += n;
    // Bound work even for malformed, extremely large input.
    while (cumulative >= next && next <= 1e9) {
      milestones.push({ date: d.date, label: fmt(next) + t(' lifetime steps', ' kroků celkem') });
      next += 1e6;
    }
  }

  const facts: any[] = [];
  function fact(title: string, value: string, sub: string, color: string) {
    facts.push({ title, value, sub, color });
  }
  const unit = t(' steps', ' kroků');
  if (week)
    fact(
      t('Best week', 'Nejlepší týden'),
      fmt(week[1]) + unit,
      t('Week of ', 'Týden od ') + date(week[0]),
      '#baff42',
    );
  if (month)
    fact(
      t('Best month', 'Nejlepší měsíc'),
      fmt(month[1]) + unit,
      new Date(month[0] + '-01').toLocaleDateString(t('en-US', 'cs-CZ'), {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }),
      '#ffb85b',
    );
  if (km)
    fact(
      t('Longest day by distance', 'Nejdelší vzdálenost za den'),
      fmt(km.peak.km, 2) + ' km',
      date(km.peak.date),
      '#42dfed',
    );
  if (timed)
    fact(
      t('Peak hour', 'Nejaktivnější hodina'),
      peakHour + ':00 – ' + (peakHour + 1) + ':00',
      fmt(hours[peakHour]) +
        unit +
        t(' · timed days ', ' · dní s časem ') +
        timedDays +
        '/' +
        rows.length,
      '#c5adff',
    );
  const extra: any[] = [...facts];
  if (timed) extra.at(-1).series = hours;

  if (km)
    extra.push({
      title: t('Prague to Ostrava', 'Z Prahy do Ostravy'),
      value: fmt(distance / 278, 2) + '×',
      sub: t(
        'Your distance in straight-line trips of about 278 km.',
        'Tvoje vzdálenost v cestách dlouhých přibližně 278 km vzdušnou čarou.',
      ),
      color: '#58dcff',
      symbol: 'route',
    });
  if (earned.length)
    extra.push({
      title: t('Achievements unlocked', 'Získané úspěchy'),
      value: earned.length + ' / ' + badges.length,
      sub: earned.map((b) => b.name).join(' · '),
      color: '#ffbe63',
      symbol: 'star',
      recap: true,
    });
  const stats = [
    steps && fmt(total) + unit,
    km && fmt(distance, 2) + ' km',
    floors && fmt(floors.total) + t(' floors', ' pater'),
  ]
    .filter(Boolean)
    .join(' · ');

  // Deterministic rules ordered by specificity. Never classify sparse records.
  let personality;
  if (total > 0 && rows.length >= 14) {
    const profile = (art: string, value: string, sub: string, color: string, accent: string) => ({
      art,
      value,
      sub,
      color,
      accent,
      title: t('Your activity personality', 'Tvůj pohybový typ'),
      recap: true,
    });
    const weekdays = rows.length - weekendDays;
    if (owl)
      personality = profile(
        'moon',
        t('THE NIGHT OWL', 'NOČNÍ SOVA'),
        t('The streets quiet down. You pick up the pace.', 'Ulice utichnou. Ty zrychluješ.') +
          ' ' +
          fmt(night * 100, 1) +
          t('% of timed steps after 8 pm.', ' % časovaných kroků po 20. hodině.'),
        '#bea3ff',
        '#71eaff',
      );
    else if (distance >= 5000 || (km?.list.length >= 14 && distance / km.list.length >= 7))
      personality = profile(
        'compass',
        t('THE EXPLORER', 'PRŮZKUMNÍK'),
        t(
          'You turn everyday journeys into extraordinary distances.',
          'Z obyčejných cest děláš výjimečné výpravy.',
        ) +
          ' ' +
          fmt(total) +
          unit +
          ' · ' +
          fmt(distance) +
          ' km. ' +
          t('One pair of legs.', 'Jeden pár nohou.'),
        '#c4ff47',
        '#39ebd1',
      );
    else if (floors?.list.length >= 14 && floors.total / floors.list.length >= 15)
      personality = profile(
        'peak',
        t('THE CLIMBER', 'HOROLEZEC'),
        fmt(floors.total) +
          t(
            ' floors. You find a summit even on a city street.',
            ' pater. I v ulicích města si najdeš vrchol.',
          ),
        '#ffb459',
        '#ff477e',
      );
    else if (
      weekendDays >= 4 &&
      weekdays >= 8 &&
      weekend / weekendDays > (1.3 * (total - weekend)) / weekdays
    )
      personality = profile(
        'sun',
        t('WEEKEND HERO', 'VÍKENDOVÝ HRDINA'),
        t(
          'Your weekends average over 30% more steps than weekdays.',
          'O víkendech máš v průměru přes 30 % kroků navíc oproti všedním dnům.',
        ),
        '#ffda67',
        '#fa795f',
      );
    else if (best >= 7)
      personality = profile(
        'bolt',
        t('THE DYNAMO', 'VYTRVALEC'),
        fmt(best) +
          t(
            ' days at 10,000 steps or more. Back to back.',
            ' dní za sebou s alespoň 10 000 kroky.',
          ),
        '#ff6590',
        '#ffdc66',
      );
    else
      personality = profile(
        'wave',
        t('THE PACER', 'TEMPAŘ'),
        fmt(total / rows.length) +
          t(
            ' steps per recorded day. You set your own rhythm.',
            ' kroků za zaznamenaný den. Držíš si vlastní rytmus.',
          ),
        '#60deff',
        '#ad94ff',
      );
    extra.push(personality);
  }
  // Close with the rarest earned goals first, keeping the caption legible on a phone.
  const featured = [5, 6, 2, 1, 0, 3, 4]
    .map((i) => badges[i])
    .filter((b) => b.earned)
    .slice(0, 3);
  if (stats) {
    const wins = featured.map((b) => b.name).join(' · ');
    extra.push({
      title: earned.length
        ? fmt(earned.length) +
          t(
            earned.length === 1 ? ' achievement unlocked' : ' achievements unlocked',
            ' získaných úspěchů',
          )
        : t('Your highlights', 'Tvoje nejlepší momenty'),
      value:
        personality?.value ??
        fmt(report.days.length) +
          t(
            report.days.length === 1 ? ' day' : ' days',
            report.days.length === 1 ? ' den' : report.days.length < 5 ? ' dny' : ' dní',
          ),
      sub: [stats, wins].filter(Boolean).join('  •  '),
      color: '#ffda82',
      accent: personality?.color,
      art: 'trophy',
      summary: true,
    });
  }
  return { facts, extra, personality, seasons, badges, earned, milestones };
}
