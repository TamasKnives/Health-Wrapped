<script>
  import { calendar } from './data';
  export let report, t, cz, openDay, months;
  const { distances, profile, awards, activity, steps, km } = report.features;
  const paths = {
    flag: 'M4 22V3m0 1q4-3 8 0t8 0v10q-4 3-8 0t-8 0M4 9q4-3 8 0t8 0M9 3v10m6-8v10',
    world: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
    rink: 'M7 5h10a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5v-4a5 5 0 0 1 5-5M12 5v14M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    run: 'M5 22l6-8 4 2v6M3 11l4-4 6 1-2 6M13 8l3 5h5M13 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  };
  const options = activity.length ? activity : report.cards;
  let metric = 0,
    month = '';
  const monthKeys = [...new Set(report.days.map((d) => d.date.slice(0, 7)))];
  $: stat = options[metric];
  $: if (stat) month = stat.list.at(-1).date.slice(0, 7);
  $: dates = calendar(+month.slice(0, 4)).filter((d) => d.startsWith(month));
  $: entries = new Map(stat.list.map((d) => [d.date, d[stat.k]]));
  $: values = dates.filter((d) => entries.has(d)).map((d) => entries.get(d));
  $: total = values.reduce((a, b) => a + b, 0) / (stat.avg ? values.length : 1);
  $: high = Math.max(1, ...values);
  $: pos = monthKeys.indexOf(month);
  const monthName = (s) => months[+s.slice(5) - 1] + ' ' + s.slice(0, 4);
  function display(v) {
    return v == null ? '—' : report.fmt(v, stat.p) + (stat.unit ? ' ' + stat.unit : '');
  }
</script>

{#if distances.length}
  <div class="row heading secondary">
    <h2>{t('How far did you go?', 'Jak daleko to bylo?')}</h2>
    <span>{km.value} km</span>
  </div>
  <div class="grid equivalents">
    {#each distances as item}
      <div class="equiv" style:--c={item.color}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"><path d={paths[item.symbol]} /></svg
        >
        <strong>{item.value}</strong><b>{item.name}</b><small
          >{t('Based on ', 'Základ ')}{item.base}</small
        >
      </div>
    {/each}
  </div>
{/if}
{#if profile || awards.length}
  <div class="stylebox">
    {#if profile}
      <div class="persona">
        <div class="eyebrow">{t('YOUR ACTIVITY STYLE', 'TVŮJ STYL POHYBU')}</div>
        <h2>{profile.title}</h2>
        <p>{profile.text}</p>
      </div>
    {/if}
    {#if awards.length}
      <div class="badges">
        <h2>{t('Achievements', 'Úspěchy')}</h2>
        <div class="trophies">
          {#each awards as a}<div style:--c={a.color}>
              <b>{a.value}</b><span>{a.name}</span>
            </div>{/each}
        </div>
      </div>
    {/if}
  </div>
{/if}
<section class="explore" style:--c={stat.color}>
  <div class="row heading secondary">
    <h2>{t('Day by day', 'Den po dni')}</h2>
    <div class="grow"></div>
    <select aria-label="Rank by" bind:value={metric}
      >{#each options as c, i}<option value={i}>{c.name}</option>{/each}</select
    >
  </div>
  <div class="twocol">
    {#if activity.length}
      <div class="ranking chart">
        <h2>{t('Top 10 days', 'Top 10 dní')}</h2>
        <p>{t('Ranked by ', 'Podle metriky ')}{stat.name.toLowerCase()}</p>
        {#each stat.top as d, i}
          <button class="rank" on:click={() => openDay(d.date)}>
            <span>{String(i + 1).padStart(2, '0')}</span>
            <span
              >{report.date(d.date)}<i style:width={(100 * d[stat.k]) / stat.peak[stat.k] + '%'}
              ></i></span
            >
            <strong>{display(d[stat.k])}</strong>
          </button>
        {/each}
      </div>
    {/if}
    <div class="calendar chart">
      <h2>{t('Monthly calendar', 'Měsíční kalendář')}</h2>
      <div class="row picker">
        <button
          aria-label="Previous month"
          disabled={pos <= 0}
          on:click={() => (month = monthKeys[pos - 1])}>‹</button
        >
        <select aria-label="Month" bind:value={month}
          >{#each monthKeys as m}<option value={m}>{monthName(m)}</option>{/each}</select
        >
        <button
          aria-label="Next month"
          disabled={pos >= monthKeys.length - 1}
          on:click={() => (month = monthKeys[pos + 1])}>›</button
        >
      </div>
      <div class="dates">
        {#each t('Mo Tu We Th Fr Sa Su', 'Po Út St Čt Pá So Ne').split(' ') as w}<span>{w}</span
          >{/each}
        {#each dates as day, i}
          {@const val = entries.get(day)}
          <button
            style:grid-column={i === 0 ? ((new Date(day).getUTCDay() + 6) % 7) + 1 : 'auto'}
            class:absent={val == null}
            style:--strength={(val == null ? 0 : 8 + (val / high) * 45) + '%'}
            title={day + ' · ' + display(val)}
            aria-label={day + ' · ' + display(val)}
            disabled={val == null}
            on:click={() => openDay(day)}
          >
            <span>{+day.slice(8)}</span><b>{val == null ? '—' : report.fmt(val, stat.p)}</b>
          </button>
        {/each}
      </div>
      <div class="calinfo">
        <b>{values.length ? display(total) : '—'}</b>
        {stat.name.toLowerCase()} · {values.length} / {dates.length}
        {t('days', 'dní')}
      </div>
      <p>
        {t(
          'Select a recorded date for the full day. A dash means no reading.',
          'Vyber den pro podrobnosti. Pomlčka označuje chybějící údaje.',
        )}
      </p>
    </div>
  </div>
</section>
