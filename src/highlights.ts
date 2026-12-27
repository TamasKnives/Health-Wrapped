import { colors } from './data';

export function highlights(cards: any[], fmt: Function, t: Function) {
  const distances: any[] = [],
    awards: any[] = [];
  const steps = cards.find((c) => c.k === 'steps');
  const km = cards.find((c) => c.k === 'km');
  const floor = cards.find((c) => c.k === 'floors');
  const activity = cards.filter((c) => !c.avg);
  for (const c of activity) {
    c.top = c.list
      .filter((d) => d[c.k] > 0)
      .sort((a, b) => b[c.k] - a[c.k] || a.date.localeCompare(b.date))
      .slice(0, 10);
  }

  // Translate the same recorded distance into familiar lengths.
  const show = (v: number) => (v > 0 && v < 0.01 ? '<' + fmt(0.01, 2) : fmt(v, v < 1 ? 2 : 1));
  if (km) {
    const equivalent = (
      name: string,
      ref: number,
      symbol: string,
      color: number,
      percent = false,
    ) => {
      const value = show((km.total / ref) * (percent ? 100 : 1)) + (percent ? '%' : '');
      distances.push({ name, value, symbol, color: colors[color], base: fmt(ref, 3) + ' km' });
    };
    equivalent(t('Marathon distances', 'Délek maratonu'), 42.195, 'run', 1);
    equivalent(t('Laps of Monza', 'Kol v Monze'), 5.793, 'flag', 0);
    equivalent(t('Around the equator', 'Obvodu rovníku'), 40075, 'world', 2, true);
    equivalent(t('60 m rink lengths', 'Délek 60m kluziště'), 0.06, 'rink', 3);
    equivalent(t('Prague – Ostrava · direct', 'Praha – Ostrava · vzdušně'), 278, 'world', 2);
    equivalent(t('Brno – Zlín · direct', 'Brno – Zlín · vzdušně'), 77, 'flag', 1);
  }

  function badge(name: string, value: string, color: number) {
    awards.push({ name, value, color: colors[color] });
  }

  // Use step history to select achievements and an activity style.
  let profile: any = null;
  if (steps) {
    const rows = steps.list,
      n = rows.length;
    const hits = (threshold: number) => rows.filter((d) => d.steps >= threshold).length;
    for (const limit of [10000, 20000, 30000]) {
      const count = hits(limit);
      if (count)
        badge(
          fmt(limit) + t('+ steps', '+ kroků'),
          fmt(count) + t(count === 1 ? ' day' : ' days', ' dní'),
          limit / 10000,
        );
    }
    if (steps.total >= 1e6)
      badge(
        t('Million-step milestones', 'Miliony kroků'),
        Math.floor(steps.total / 1e6) + ' × 1M',
        1,
      );
    let run = 0,
      streak = 0,
      last = 0;
    for (const d of rows)
      if (d.steps >= 10000) {
        const time = Date.parse(d.date);
        run = time - last === 86400000 ? run + 1 : 1;
        last = time;
        streak = Math.max(streak, run);
      }
    if (streak >= 2) badge(t('10K streak', 'Série 10 tisíc'), streak + t(' days', ' dní'), 0);
    if (n >= 14) {
      const weekends = rows.filter((d) => [0, 6].includes(new Date(d.date).getUTCDay()));
      const sum = weekends.reduce((s, d) => s + d.steps, 0);
      const we = sum / weekends.length,
        wd = (steps.total - sum) / (n - weekends.length);
      const ten = hits(10000),
        mean = steps.total / n;
      const spread = Math.sqrt(rows.reduce((s, d) => s + (d.steps - mean) ** 2, 0) / n) / mean;
      const pattern = weekends.length >= 4 && n - weekends.length >= 8;
      if (pattern && we > wd * 1.25)
        profile = {
          title: t('Weekend explorer', 'Víkendový průzkumník'),
          text: t(
            'You averaged ' + fmt(we) + ' steps on weekends and ' + fmt(wd) + ' on weekdays.',
            'O víkendech máš průměr ' + fmt(we) + ' kroků, ve všední dny ' + fmt(wd) + '.',
          ),
        };
      else if (pattern && wd > we * 1.25)
        profile = {
          title: t('Weekday regular', 'Všední dny v pohybu'),
          text: t(
            'You averaged ' + fmt(wd) + ' steps on weekdays and ' + fmt(we) + ' on weekends.',
            'Ve všední dny máš průměr ' + fmt(wd) + ' kroků, o víkendech ' + fmt(we) + '.',
          ),
        };
      else if (ten >= 0.5 * n)
        profile = {
          title: t('10K regular', 'Desítkář'),
          text: t(
            'You hit 10,000 steps on ' + ten + ' of ' + n + ' recorded days.',
            'Hranici 10 000 kroků máš za sebou v ' + ten + ' z ' + n + ' zaznamenaných dní.',
          ),
        };
      else if (spread < 0.35)
        profile = {
          title: t('Steady pacer', 'Stálé tempo'),
          text: t(
            'Your days followed a steady rhythm, averaging ' + fmt(mean) + ' steps.',
            'Tvoje denní počty jsou vyrovnané, průměrně ' + fmt(mean) + ' kroků.',
          ),
        };
      else
        profile = {
          title: t('Pace shifter', 'Proměnlivé tempo'),
          text: t(
            'You averaged ' +
              fmt(mean) +
              ' steps a day and reached ' +
              fmt(steps.peak.steps) +
              ' on your biggest day.',
            'Průměrně ' +
              fmt(mean) +
              ' kroků denně. Ve tvůj rekordní den to bylo ' +
              fmt(steps.peak.steps) +
              '.',
          ),
        };
    }
  }
  if (km?.total >= 1000)
    badge(
      t('1,000 km milestones', 'Tisíce kilometrů'),
      Math.floor(km.total / 1000) + ' × 1,000 km',
      2,
    );
  if (floor?.total >= 1000)
    badge(t('Climbing club', 'Klub schodařů'), fmt(floor.total) + t(' flights', ' pater'), 3);
  return { distances, profile, awards, activity, km, steps };
}
