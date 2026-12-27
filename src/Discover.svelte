<script>
  import { reveal } from './portraits';
  export let insights, report, t, cz;
  const { personality, facts, earned, badges, milestones, seasons } = insights;
  const max = Math.max(1, ...seasons.map((s) => s.sum / (s.count || 1)));
  const fmt = report.fmt;
</script>

{#if personality}
  <section class="identity" style:--tone={personality.color}>
    <canvas width="500" height="500" use:reveal={personality}></canvas>
    <div>
      <small>{personality.title}</small>
      <h2>{personality.value}</h2>
      <p>{personality.sub}</p>
    </div>
  </section>
{/if}
{#if facts.length}
  <div class="row heading secondary"><h2>{t('Personal bests', 'Osobní rekordy')}</h2></div>
  <div class="records">
    {#each facts as item}
      <div style:--tone={item.color}>
        <small>{item.title}</small><b>{item.value}</b><span>{item.sub}</span>
      </div>
    {/each}
  </div>
  {#if seasons.some((s) => s.count)}
    <section class="seasonal">
      <h3>{t('Steps per recorded day', 'Kroky za zaznamenaný den')}</h3>
      {#each seasons as season, i}
        <div style:--tone={['#9acaff', '#baff44', '#ffbf62', '#ff718e'][i]}>
          <span>{season.name}</span><progress {max} value={season.sum / (season.count || 1)}
          ></progress><b>{season.count ? fmt(season.sum / season.count) : '—'}</b>
        </div>
      {/each}
    </section>
  {/if}
  <div class="row heading secondary">
    <h2>{t('Achievements', 'Úspěchy')}</h2>
    <span>{earned.length} / {badges.length}</span>
  </div>
  <div class="medals">
    {#each badges as badge, i}
      <div class:earned={badge.earned} style:--tone={badge.earned ? badge.color : '#92939e'}>
        <svg viewBox="-32 -32 64 64" aria-hidden="true">
          <circle r="29" fill="currentColor" opacity=".12" />
          <circle
            r="24"
            fill="none"
            stroke="currentColor"
            stroke-width="3"
            pathLength="100"
            stroke-dasharray={badge.earned
              ? '100 0'
              : Math.min(99, (100 * badge.value) / badge.goal) + ' 100'}
            transform="rotate(-90)"
          />
          <path
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="3"
            d={[
              'M-13 9V-9L0 6L13-9V9',
              'M2-14L-11 2H-1L-4 14L11-3H1Z',
              'M-9 13V-12Q-5-15 1-12T12-12V1Q6 4 1 1T-9 1',
              'M-15 9L-4-10L2 0L7-6L15 9Z',
              'M3-13A13 13 0 1 0 13 3A12 12 0 0 1 3-13Z',
              'M-14 0H14M0-14A14 14 0 1 0 0 14A14 14 0 1 0 0-14M0-14Q-11 0 0 14Q11 0 0-14',
              'M0-15L4-5L15-4L7 3L9 14L0 8L-9 14L-7 3L-15-4L-4-5Z',
            ][i]}
          />
        </svg>
        <div>
          <b>{badge.name}</b><span>{badge.desc}</span><small
            >{badge.earned
              ? t('Unlocked', 'Získáno')
              : !badge.available
                ? t('More data needed', 'Chybí data')
                : fmt(badge.value, i === 2 ? 3 : 1) +
                  (i === 4 ? '%' : '') +
                  ' / ' +
                  fmt(badge.goal, 3) +
                  (i === 4 ? '%' : '')}</small
          >
        </div>
      </div>
    {/each}
  </div>
{/if}
{#if milestones.length}
  <details class="milestones">
    <summary>{t('Milestones · all time', 'Milníky · celkem')} · {milestones.length}</summary>
    {#each milestones as point}
      <div>
        <span>{point.label}</span><time
          >{new Date(point.date).toLocaleDateString(cz ? 'cs-CZ' : 'en-GB', {
            timeZone: 'UTC',
          })}</time
        >
      </div>
    {/each}
  </details>
{/if}
