<script>
  import { onMount, onDestroy } from 'svelte';
  import Discover from './Discover.svelte';
  import { insights } from './insights';
  import { numberFrame } from './portraits';
  import Highlights from './Highlights.svelte';
  import { summary, sample, calendar } from './data';
  import { draw, save, connect, previewMark } from './art';

  export let google = false;
  export let cz = false;
  export let back;
  export let initialFiles = [];
  export let initialDemo = 'google';
  import { saveStory, soundtrack } from './story';
  let exporting;
  let sound = true;
  let animated = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let webm = false;
  function editStory() {
    if (!sound) {
      track = 'silent';
      switchTrack();
    }
    slide = 0;
    elapsed = 0;
    modal = 'settings';
  }
  $: phase = animated ? elapsed / 5000 : 0;
  $: opening = animated ? 1 - (1 - Math.min(1, elapsed / 1650)) ** 3 : 1;

  let player;
  let track = 'pulse';
  let online = navigator.onLine;
  let range = null,
    from = '',
    to = '';
  let mode = 'full',
    hiddenSlides = [],
    protect = true;
  function resetChoices() {
    range = null;
    from = to = '';
    hiddenSlides = [];
    mode = 'full';
    protect = true;
  }
  function shortStory(slides) {
    const opening = slides.find((s) => s.opening) ?? slides[0];
    const ending = slides.find((s) => s.summary) ?? slides.at(-1);
    const middle =
      slides.find((s) => s.art && !s.summary) ?? slides.find((s) => s.recap) ?? slides[1];
    return [...new Set([opening, middle, ending].filter(Boolean))];
  }
  function chooseDates() {
    from = range?.from ?? report.days[0].date;
    to = range?.to ?? report.days.at(-1).date;
    modal = 'dates';
  }
  function applyDates() {
    range = { from, to };
    year = 0;
    index = slide = 0;
    hiddenSlides = [];
    close();
  }
  function switchTrack() {
    player?.pause();
    player = null;
    sound = track !== 'silent';
  }
  let diagnostics;
  let scanning;
  function syncMusic(active) {
    if (!active) {
      player?.pause();
      return;
    }
    player ??= soundtrack(track);
    player.play().catch((error) => {
      if (error.name !== 'AbortError') sound = false;
    });
  }
  $: syncMusic(modal === 'story' && sound && !paused);

  let completed = 0;
  let exportFailed = false;
  function home() {
    close();
    if (demo) back();
    else modal = 'leave';
  }
  async function downloadStory() {
    if (exporting) return;
    paused = true;
    exportFailed = false;
    completed = 0;
    const job = new AbortController();
    exporting = job;
    try {
      await saveStory(
        playlist,
        period,
        demo,
        google,
        xiaomi,
        takeout ? providerName : '',
        sound,
        track,
        animated,
        webm,
        job.signal,
        (n) => (completed = n),
      );
    } catch {
      if (!job.signal.aborted) exportFailed = true;
    } finally {
      if (exporting === job) exporting = null;
    }
  }
  const demoNames = { fit: 'Google Fit', health: 'Google Health', google: 'Health Connect' };
  let provider = google ? initialDemo : '';
  $: takeout = provider === 'fit' || provider === 'health';
  $: xiaomi = provider === 'xiaomi';
  $: providerName = takeout
    ? demoNames[provider]
    : xiaomi
      ? 'Mi Fitness'
      : google
        ? 'Google Health Connect'
        : 'Apple Health';

  // Imported records and the current overview live only in this component.
  let demo = true;
  let data = sample(google, provider);
  let year = 2026;
  let multiple = false;
  let selectedDay = '';
  let skipped = 0;
  let missingOffset = false;

  // Dialog, file picker and worker state.
  let modal = '';
  let problem = '';
  let progress = 0;
  let worker;
  let picker;
  let dialog;

  // Selected metric and story playback.
  let index = 0;
  let slide = 0;
  let paused = false;
  let elapsed = 0;
  let touch = 0;
  let swiped = false;

  onDestroy(close);

  const paths = {
    lock: 'M6 10V7a6 6 0 0 1 12 0v3M4 10h16v12H4zM12 15v2',
    import: 'M12 16V2m-6 6 6-6 6 6M3 14v7h18v-7',
    save: 'M12 2v14m-6-6 6 6 6-6M3 16v5h18v-5',
    close: 'M5 5l14 14M19 5 5 19',
    next: 'm9 5 7 7-7 7',
    prev: 'm15 5-7 7 7 7',
    steps:
      'M14 4a2 2 0 1 1 4 0 2 2 0 1 1-4 0M5 13l2-5 5-2 3 6 5 1M12 7l-2 7 5 3 1 5M10 14l-2 5-5 2',
    km: 'M6 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0M6 18h11a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h11',
    move: 'M13 2q-1 6-6 9c-6 5-1 12 5 11 8 0 11-9 5-14l-1 4Q16 6 13 2ZM12 14q-6 7 0 8 6-1 0-8',
    floors: 'M2 21h5v-5h5v-5h5V6h5M3 11l8-8M4 3h7v7',
    pulse: 'M2 12h5l3-9 4 18 3-9h5',
    play: 'M6 3l14 9-14 9Z',
    pause: 'M6 4h3v16H6zM15 4h3v16h-3z',
    info: 'M12 22a10 10 0 1 1 0-20 10 10 0 1 1 0 20M12 11v6M12 7v.5',
  };

  // Recalculate the visible report when the period, language or dataset changes.
  $: t = cz ? (a, b) => b : (a, b) => a;
  $: years = [...new Set(data.map((d) => +d.date.slice(0, 4)))].sort((a, b) => b - a);
  $: matching = data.filter((d) => d.date >= from && d.date <= to);
  $: report = summary(
    range ? data.filter((d) => d.date >= range.from && d.date <= range.to) : data,
    year,
    cz,
    google,
    xiaomi,
    takeout,
  );
  $: discovery = insights(report, data, t);
  $: allSlides = [...report.stories, ...discovery.extra].map((s, id) => ({ ...s, id, cz }));
  $: allowed = allSlides.filter((s) => !protect || !s.sensitive);
  $: candidates = mode === 'short' ? shortStory(allowed) : allowed;
  $: chosen = candidates.filter((s) => !hiddenSlides.includes(s.id));
  $: playlist = chosen.length
    ? chosen
    : [
        {
          title: t('Your records', 'Tvoje záznamy'),
          value: String(report.days.length),
          sub: t('Recorded days', 'Zaznamenané dny'),
          color: '#77dcca',
        },
      ];
  $: selected = report.days.find((d) => d.date === selectedDay);
  $: period = range ? range.from + ' – ' + range.to : year || t('All time', 'Celkem');
  $: labels = year ? months : report.timeline;
  $: records = new Map((card?.list || []).map((d) => [d.date, d]));
  $: card = report.cards[index] || report.cards[0];
  $: story = playlist[slide];
  $: months = (
    cz
      ? 'Led Úno Bře Dub Kvě Čvn Čvc Srp Zář Říj Lis Pro'
      : 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'
  ).split(' ');
  $: if (dialog) {
    if (modal && !dialog.open) dialog.showModal();
    if (!modal && dialog.open) dialog.close();
  }

  function openDay(day) {
    selectedDay = day;
    modal = 'day';
  }

  // Closing the dialog also cancels a running import.
  function close() {
    player?.pause();
    if (player) player.currentTime = 0;
    exporting?.abort();
    exporting = null;
    exportFailed = false;
    worker?.terminate();
    worker = null;
    modal = '';
  }

  function changeDemo(key) {
    if (!demo) return;
    resetChoices();
    data = sample(true, key);
    provider = key;
    index = slide = 0;
    selectedDay = '';
  }

  function reset() {
    close();
    selectedDay = '';
    skipped = 0;
    missingOffset = false;
    provider = google && ['fit', 'health'].includes(provider) ? provider : '';
    data = sample(google, provider);
    resetChoices();
    year = 2026;
    index = slide = 0;
    demo = true;
    multiple = false;
    if (picker) picker.value = '';
  }

  // A worker parses the selected file and returns daily aggregates.
  function read(files) {
    if (!files.length) return;
    close();
    progress = 0;
    diagnostics = null;
    scanning = null;
    problem = '';
    modal = 'busy';
    const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }));
    worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onerror = () => {
      close();
      modal = 'error';
    };
    worker.onmessage = ({ data: m }) => {
      if (m.scanning) {
        scanning = m;
        return;
      }
      scanning = null;
      if (m.progress != null) {
        progress = m.progress;
        return;
      }
      close();
      if (m.error) {
        diagnostics = m.diagnostics;
        problem = m.error;
        modal = 'error';
        return;
      }
      const ok = m.result.filter((d) => Object.keys(d).some((k) => !['date', 'goal'].includes(k)));
      if (!ok.length) {
        modal = 'error';
        return;
      }
      provider = m.provider;
      google = provider !== 'apple';
      selectedDay = '';
      resetChoices();
      data = ok;
      window.scrollTo(0, 0);
      skipped = m.skipped;
      missingOffset = m.missingOffset;
      multiple = m.multiple;
      demo = false;
      index = slide = 0;
      year = +ok
        .map((d) => d.date)
        .sort()
        .at(-1)
        .slice(0, 4);
    };
    worker.postMessage(Array.from(files));
  }

  // Story playback and keyboard navigation.
  function play() {
    slide = 0;
    elapsed = 0;
    paused = false;
    modal = 'story';
    syncMusic(sound && !paused);
  }

  function go(n) {
    if (exporting) return;
    if (slide + n >= playlist.length) {
      close();
      return;
    }
    slide = Math.max(0, slide + n);
    elapsed = 0;
  }

  onMount(() => {
    if (initialFiles.length) {
      read(initialFiles);
      initialFiles = [];
    }
    function visibility() {
      syncMusic(!document.hidden && modal === 'story' && sound && !paused);
    }
    document.addEventListener('visibilitychange', visibility);
    let lastTick = performance.now();
    let timer;
    function tick(now) {
      const delta = Math.min(100, now - lastTick);
      lastTick = now;
      if (modal === 'story' && !paused && !document.hidden) {
        elapsed += delta;
        if (elapsed >= 5000) go(1);
      }
      timer = requestAnimationFrame(tick);
    }
    timer = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(timer);
      document.removeEventListener('visibilitychange', visibility);
    };
  });
  function key(e) {
    if (modal !== 'story' || exporting) return;
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
    if (e.code === 'Space') {
      e.preventDefault();
      paused = !paused;
    }
  }
</script>

<svelte:window
  on:online={() => (online = true)}
  on:offline={() => (online = false)}
  on:pagehide={reset}
  on:keydown={key}
  on:dragover|preventDefault
  on:drop|preventDefault={(e) => read(e.dataTransfer.files)}
/>
{#snippet icon(k, size = 19)}
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={k === 'play' || k === 'pause' ? 'currentColor' : 'none'}
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"><path d={paths[k] || paths.pulse} /></svg
  >
{/snippet}
<input
  hidden
  type="file"
  multiple
  accept=".zip,.xml,.csv,.db,.sqlite,.ndjson,.json"
  bind:this={picker}
  on:change={() => {
    read(picker.files);
    picker.value = '';
  }}
/>
<header>
  <div class="wrap row">
    <button class="brand" on:click={home}>
      {#if google}<canvas width="1000" height="1000" use:connect></canvas>{:else}<canvas
          width="1000"
          height="1000"
          use:draw
        ></canvas>{/if}Health Wrapped
    </button>
    <div class="grow"></div>
    <button class="privacy" on:click={() => (modal = 'privacy')}
      >{@render icon('lock', 15)}{t('On device only', 'Pouze v zařízení')}</button
    >
    <button
      class="lang"
      on:click={() => {
        cz = !cz;
        document.documentElement.lang = cz ? 'cs' : 'en';
      }}>{cz ? 'EN' : 'CS'}</button
    >
    <button class="import" on:click={() => (modal = 'import')}
      >{@render icon('import', 17)}{t('Import', 'Importovat')}</button
    >
  </div>
</header>
<div class="wrap">
  {#if google && demo}
    <div class="demos" aria-label="Android demos">
      <span>{t('Demo data', 'Ukázková data')}</span>
      {#each Object.entries(demoNames) as [key, label]}
        <button aria-pressed={(provider || 'google') === key} on:click={() => changeDemo(key)}
          >{label}</button
        >
      {/each}
    </div>
  {/if}
  <section class="hero">
    {#if google}
      <svg class="streamers" viewBox="0 0 640 480" preserveAspectRatio="none" aria-hidden="true">
        {#each Array(13) as _, i}
          <path
            d={'M20 ' +
              (260 + 17 * i) +
              ' C180 ' +
              (80 + 16 * i) +
              ' 330 ' +
              (690 - 21 * i) +
              ' 660 ' +
              (-10 + 18 * i)}
            fill="none"
            stroke={i < 6 ? '#86debe' : '#9bbfff'}
            opacity=".17"
            stroke-width="2"
          />
        {/each}
      </svg>
      <canvas class="rings" width="1000" height="1000" use:connect></canvas>
    {:else}
      <svg class="waves" viewBox="0 0 700 500" preserveAspectRatio="none" aria-hidden="true">
        {#each Array(36) as _, i}<ellipse
            cx="410"
            cy="250"
            rx={240 + i * 11}
            ry={179 + i * 6}
            transform={'rotate(' + (-54 + i * 1.14) + ' 410 250)'}
            stroke={i < 13 ? '#ff205c' : i < 24 ? '#b4ef23' : '#1cdbf0'}
            stroke-opacity={0.42 - i * 0.009}
            fill="none"
          />{/each}
      </svg>
      <canvas class="rings" width="1000" height="1000" use:draw></canvas>{/if}
    <div class="intro">
      <div class="eyebrow">
        <span>{period}</span>
        {demo && !google ? 'HEALTH WRAPPED' : providerName}
      </div>
      <h1>
        {range
          ? t('Your days', 'Tvé dny')
          : year
            ? t('Your year', 'Tvůj rok')
            : t('Your life', 'Tvůj život')}<br /><em>{t('in motion.', 'v pohybu.')}</em>
      </h1>
      <div class="story-actions">
        <button class="primary" on:click={play}
          >{@render icon('play', 18)}{t('Play my story', 'Přehrát příběh')}</button
        >

        <button class="customize" on:click={editStory}
          >{t('Edit story', 'Upravit příběh')} · {playlist.length * 5} s</button
        >
      </div>
    </div>
  </section>
  <div class="preferences">
    <button class="custom-dates" on:click={chooseDates}
      >{range ? period : t('Custom dates', 'Vlastní období')}</button
    >
    {#if range}<button
        on:click={() => {
          range = null;
          hiddenSlides = [];
        }}>{t('All time', 'Celkem')}</button
      >{/if}
  </div>
  <div class="row heading">
    <h2>{t('Overview', 'Přehled')}</h2>
    {#if demo}<button class="demo" on:click={() => (modal = 'import')}
        >{t('Demo data', 'Ukázková data')}</button
      >{:else}<button class="demo" on:click={reset}>{t('Clear data', 'Vymazat data')}</button>{/if}
    <div class="grow"></div>
    <select
      aria-label="Year"
      value={range ? -1 : year}
      on:change={(e) => {
        year = Number(e.currentTarget.value);
        range = null;
        hiddenSlides = [];
        index = slide = 0;
      }}
      >{#if range}<option value={-1} disabled>{t('Custom', 'Vlastní')}</option>{/if}<option
        value={0}>{t('All time', 'Celkem')}</option
      >{#each years as y}<option value={y}>{y}</option>{/each}</select
    >
  </div>
  {#if !demo || !year}<p class="coverage">
      {report.days.length} / {report.span}
      {t('days with records', 'dní se záznamy')} · {report.date(report.days[0].date)} – {report.date(
        report.days.at(-1).date,
      )}
    </p>{/if}
  {#if skipped}<p class="limited">
      {t(
        'Some records could not be read. Totals may be incomplete.',
        'Některé záznamy nelze přečíst. Součty nemusí být úplné.',
      )}
    </p>{/if}
  {#if missingOffset}<p class="limited">
      {t(
        'UTC was used for records without a time zone.',
        'U záznamů bez časového pásma se používá UTC.',
      )}
    </p>{/if}
  {#if multiple}<p>
      {t(
        'Multiple sources detected. Daily totals are estimates.',
        'Více zdrojů dat. Denní součty jsou odhady.',
      )}
      <button class="link" on:click={() => (modal = 'privacy')}
        >{t('How it works', 'Jak to funguje')}</button
      >
    </p>{/if}
  {#if report.cards.some((c) => c.comparison)}
    <p class="explain">
      {report.current}
      {t('vs.', 'oproti')}
      {report.previous} · {t(
        'Changes use only dates recorded in both years for each metric.',
        'Změny vycházejí pouze ze dní se záznamem dané metriky v obou letech.',
      )}
    </p>
  {/if}
  <div class="grid">
    {#each report.cards as c, i}
      <button
        class="card"
        style:--c={c.color}
        on:click={() => {
          index = i;
          modal = 'detail';
        }}
      >
        <div class="row label">
          {@render icon(c.k, 21)}{c.name}
          <div class="grow"></div>
          <span>{@render icon('next', 16)}</span>
        </div>
        <div class="val">{c.value} <small>{c.unit}</small></div>
        {#if c.sparse && !(year && c.comparison)}
          <div class="change limited">
            {t('Limited data', 'Málo dat')} · {c.list.length}
            {t(c.list.length === 1 ? 'day' : 'days', 'dní')}
          </div>
        {:else if year && c.comparison}
          <div class="change">
            <b>{c.comparison.delta}</b>
            {t('vs.', 'oproti')}
            {report.previous}
          </div>
        {:else}
          <div class="change">
            {c.list.length}
            {t(c.list.length === 1 ? 'day recorded' : 'days recorded', 'dní se záznamy')}
          </div>
        {/if}
        <div class="bars">
          {#each c.bars as n, j}<i
              title={labels[j] + ': ' + (n == null ? '—' : report.fmt(n, c.p))}
              style:height={(n == null ? 0 : Math.max(4, (100 * n) / (Math.max(...c.bars) || 1))) +
                '%'}
            ></i>{/each}
        </div>
        <div class="range">
          <span>{labels[0]}</span><span>{labels.length > 1 ? labels.at(-1) : ''}</span>
        </div>
      </button>
    {/each}
  </div>
  {#if report.hidden.length}
    <details class="hidden">
      <summary
        >{t('Hidden zero-only metrics', 'Skryté nulové metriky')} ({report.hidden.length})</summary
      >
      <p>{report.hidden.join(' · ')}</p>
    </details>
  {/if}
  {#if card}
    {#key report}<Discover insights={discovery} {report} {t} {cz} /><Highlights
        {report}
        {t}
        {cz}
        {openDay}
        {months}
      />{/key}
    <section class="chart">
      <div class="row">
        <h2>{t('Daily activity', 'Denní aktivita')}</h2>
        <div class="grow"></div>
        <select aria-label="Metric" bind:value={index}
          >{#each report.cards as c, i}<option value={i}>{c.name}</option>{/each}</select
        >
      </div>
      <div class="scroll">
        {#each report.timeline as y}
          {#if !year}<button
              class="yearlink"
              on:click={() => {
                range = null;
                hiddenSlides = [];
                year = y;
                index = slide = 0;
              }}
              disabled={!years.includes(y)}>{y} {@render icon('next', 14)}</button
            >{/if}
          <div class="heat" style:--c={card.color}>
            {#each calendar(y) as d, i}
              {@const record = records.get(d)}
              <div
                title={report.date(d) +
                  ' · ' +
                  (record ? report.fmt(record[card.k], card.p) + ' ' + card.unit : '—')}
                style:grid-row={i === 0 ? ((new Date(d).getUTCDay() + 6) % 7) + 1 : 'auto'}
                style:background={record ? card.color : '#353538'}
                style:opacity={record?.[card.k] != null
                  ? 0.15 + (0.85 * record[card.k]) / (card.peak[card.k] || 1)
                  : 1}
              ></div>
            {/each}
          </div>
          <div class="months">
            {#each months as m}<span>{m}</span>{/each}
          </div>{/each}
      </div>
      <p>
        {card.list.length}
        {t(card.list.length === 1 ? 'day recorded' : 'days recorded', 'dní se záznamy')} · {t(
          'Highest',
          'Maximum',
        )}
        {report.fmt(card.peak[card.k], card.p)}
        {card.unit} · {report.date(card.peak.date)}
      </p>
    </section>
  {:else}<p>
      {t(
        'All readings in this period are zero. Try another year or All time.',
        'V tomto období jsou jen nulové hodnoty. Zkus jiný rok nebo Celkem.',
      )}
    </p>{/if}
  <footer>
    <button on:click={() => (modal = 'privacy')}
      >{@render icon('info', 16)}{t('Privacy & calculations', 'Soukromí a výpočty')}</button
    >
  </footer>
</div>
<dialog bind:this={dialog} on:cancel|preventDefault={close} class:story={modal === 'story'}>
  {#if modal === 'story'}
    <div
      class="storybody"
      class:paused
      class:still={!animated}
      style:--c={story.color}
      on:touchstart={(e) => {
        swiped = false;
        touch = e.touches[0].clientX;
      }}
      on:touchend={(e) => {
        const delta = e.changedTouches[0].clientX - touch;
        if (Math.abs(delta) > 45 && !e.target.closest('button')) {
          swiped = true;
          go(delta < 0 ? 1 : -1);
        }
      }}
    >
      <div class="track">
        {#each playlist as _, i}<div>
            <b style:width={(i < slide ? 100 : i > slide ? 0 : elapsed / 50) + '%'}></b>
          </div>{/each}
      </div>
      <div class="row tools">
        <strong>{period} {demo ? '· DEMO' : ''}</strong>
        <div class="grow"></div>
        <button
          class="music"
          aria-label={t('Music', 'Hudba')}
          title={t('Music in story and video', 'Hudba v příběhu a videu')}
          aria-pressed={sound}
          disabled={!!exporting}
          on:click={() => {
            if (track === 'silent') track = 'pulse';
            sound = !sound;
          }}
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            ><path d="M10 17V5l10-2v12M10 9l10-2" /><ellipse
              cx="7"
              cy="17"
              rx="3"
              ry="2.5"
            /><ellipse cx="17" cy="15" rx="3" ry="2.5" />{#if !sound}<path
                d="M2 2l20 20"
              />{/if}</svg
          >
        </button>
        <button disabled={!!exporting} aria-label="Pause / play" on:click={() => (paused = !paused)}
          >{@render icon(paused ? 'play' : 'pause')}</button
        >
        <button
          aria-label="Save PNG"
          title="Save PNG"
          on:click={() => {
            paused = true;
            save(story, period, slide, demo, google, xiaomi, takeout ? providerName : '');
          }}>{@render icon('save')}</button
        >
        <button aria-label="Close" on:click={close}>{@render icon('close')}</button>
      </div>
      <div class="story-export">
        <button class="edit-playing" disabled={!!exporting} on:click={editStory}
          >{t('Edit story', 'Upravit příběh')}</button
        >
        <button class="save-story" disabled={!!exporting} on:click={downloadStory}>
          {@render icon('save', 16)}
          <span aria-live="polite"
            >{exporting
              ? t('Keep open', 'Nezavírej') +
                ' ' +
                Math.floor((completed / playlist.length) * 100) +
                '%'
              : (webm ? 'WebM' : t('Save video', 'Uložit video')) +
                ' · ' +
                playlist.length * 5 +
                ' s'}</span
          >
        </button>
      </div>
      {#if exportFailed}<small role="alert"
          >{t(
            'Video encoding failed. Try muting music or using a recent desktop Chrome or Edge.',
            'Video se nepodařilo uložit. Zkus vypnout hudbu nebo použij aktuální Chrome či Edge na počítači.',
          )}</small
        >{/if}
      {#key slide}<div class="scene" class:finale={story.summary}>
          <button
            class="tap-next"
            aria-label={t('Advance slide', 'Další snímek')}
            on:click={() => {
              if (!swiped) go(1);
              swiped = false;
            }}
          ></button>
          <canvas
            width="1000"
            height="1000"
            class="gstory motion-mark"
            use:previewMark={{ story, index: slide, google, phase, opening }}
          ></canvas>
          <h2>{story.title}</h2>
          <strong style:font-size={'min(' + Math.min(16, 138 / story.value.length) + 'cqw, 9dvh)'}
            >{numberFrame(story.value, cz, opening)}</strong
          >
          <p>{story.sub}</p>
        </div>{/key}
      <div class="row controls">
        <button disabled={!slide} aria-label="Previous" on:click={() => go(-1)}
          >{@render icon('prev')}</button
        ><button class="story-home" on:click={home}>Health Wrapped</button><button
          aria-label="Next"
          on:click={() => go(1)}
          >{@render icon(slide === playlist.length - 1 ? 'close' : 'next')}</button
        >
      </div>
    </div>
  {:else}
    <button class="x" aria-label="Close" on:click={close}>{@render icon('close')}</button>
    {#if modal === 'dates'}
      <h2>{t('Custom dates', 'Vlastní období')}</h2>
      <div class="options">
        <label>{t('From', 'Od')}<input type="date" bind:value={from} /></label>
        <label>{t('Through', 'Do')}<input type="date" bind:value={to} /></label>
        <p>{matching.length} {t('recorded days', 'dní se záznamy')}</p>
        <button class="primary" disabled={!matching.length || !from || !to} on:click={applyDates}
          >{t('Apply', 'Použít')}</button
        >
      </div>
    {:else if modal === 'settings'}
      <h2>{t('Edit story', 'Upravit příběh')}</h2>
      <div class="options">
        <label
          >{t('Length', 'Délka')}<select bind:value={mode} on:change={() => (hiddenSlides = [])}
            ><option value="full">{t('Full story', 'Celý příběh')}</option><option value="short"
              >{t('Quick recap', 'Krátký souhrn')}</option
            ></select
          ></label
        >
        <label
          >{t('Music', 'Hudba')}<select
            bind:value={track}
            on:change={() => queueMicrotask(switchTrack)}
            ><option value="pulse">Pulse</option><option value="night">Afterglow</option><option
              value="silent">{t('Silent', 'Bez hudby')}</option
            ></select
          ></label
        >
        <label
          ><input type="checkbox" bind:checked={protect} />{t(
            'Hide sensitive slides',
            'Skrýt citlivé snímky',
          )}</label
        >
        <small
          >{t(
            'Hides heart rate, sleep, headphone levels and calories. Review the remaining details before sharing.',
            'Skryje tep, spánek, hlasitost sluchátek a kalorie. Před sdílením zkontroluj zbývající údaje.',
          )}</small
        >
        <label
          ><input class="motion" type="checkbox" bind:checked={animated} />{t(
            'Animate story and video',
            'Animovat příběh a video',
          )}</label
        >
        <label
          >{t('Video format', 'Formát videa')}<select class="format" bind:value={webm}
            ><option value={false}>MP4 · H.264</option><option value={true}>WebM</option></select
          ></label
        >
        <small
          >{t(
            'MP4 is preferred. Browsers without H.264 may save WebM instead.',
            'Přednost má MP4. Bez podpory H.264 se video může uložit jako WebM.',
          )}</small
        >
        <div class="story-selection">
          <button
            on:click={() =>
              (hiddenSlides = hiddenSlides.filter((id) => !candidates.some((s) => s.id === id)))}
            >{t('Select all', 'Vybrat vše')}</button
          >
          <button on:click={() => (hiddenSlides = allSlides.map((s) => s.id))}
            >{t('Clear selection', 'Zrušit výběr')}</button
          >
        </div>
        <div class="choices">
          {#each candidates as item}
            <label
              ><input
                type="checkbox"
                checked={!hiddenSlides.includes(item.id)}
                on:change={(e) =>
                  (hiddenSlides = e.currentTarget.checked
                    ? hiddenSlides.filter((id) => id !== item.id)
                    : [...hiddenSlides, item.id])}
              /><span>{item.title}<small>{item.value} · {item.sub}</small></span></label
            >
          {/each}
        </div>
        {#if !chosen.length}<small
            >{t('Only the day count will appear.', 'Zobrazí se jen počet dní.')}</small
          >{/if}
        <button class="primary" on:click={play}
          >{t('Preview', 'Náhled')} · {playlist.length * 5} s</button
        >
      </div>
    {:else if modal === 'leave'}
      <h2>{t('Switch platform?', 'Změnit platformu?')}</h2>
      <p>
        {t(
          'This clears the imported records from this tab. The original file stays on your device.',
          'Tím se vymažou záznamy v této kartě. Původní soubor zůstane v zařízení.',
        )}
      </p>
      <button
        class="primary leave"
        on:click={() => {
          reset();
          back();
        }}>{t('Clear and switch', 'Vymazat a přepnout')}</button
      >
    {:else if modal === 'import'}
      <h2>{t('Import health data', 'Import zdravotních dat')}</h2>
      <p>
        {t(
          'Choose one export or drop it here. The format is detected on this device.',
          'Vyber jeden export nebo ho sem přetáhni. Formát se rozpozná v tomto zařízení.',
        )}
      </p>
      <div class="formats">
        <details>
          <summary>Google Fit · ZIP / CSV</summary>
          <p>
            {t(
              'Select only Fit in Google Takeout. Open the ZIP or Daily activity metrics.csv.',
              'V Google Takeout vyber jen Fit. Otevři ZIP nebo Daily activity metrics.csv.',
            )}
          </p>
        </details>
        <details>
          <summary>Google Health / Fitbit · ZIP / CSV / JSON</summary>
          <p>
            {t(
              'Select Google Health or Fitbit in Takeout. Use a single archive or select supported activity, sleep and heart files together. Keep the original file names.',
              'V Takeout vyber Google Health nebo Fitbit. Otevři jeden archiv nebo společně vyber podporované soubory aktivity, spánku a tepu. Ponech původní názvy.',
            )}
          </p>
        </details>
        <details>
          <summary>Apple Health · ZIP / XML</summary>
          <p>
            {t(
              'On iPhone, open Health → Summary → Profile → Export All Health Data. Use the ZIP or the main XML file.',
              'Na iPhonu otevři Zdraví → Souhrn → Profil → Exportovat všechna zdravotní data. Použij ZIP nebo hlavní XML.',
            )}
          </p>
        </details>
        <details>
          <summary>Health Connect · ZIP / DB / NDJSON</summary>
          <p>
            {t(
              'Use an existing backup or health_connect_export.db (up to 384 MiB). Scheduled Android backup uses cloud storage. For offline transfers use the ZIP or a supported NDJSON file from Health Connect Data Exporter by maksimaitov.',
              'Použij existující ZIP nebo health_connect_export.db (do 384 MiB). Plánovaná záloha Androidu využívá cloud. Offline lze použít ZIP nebo podporovaný NDJSON z Health Connect Data Exporter od maksimaitov.',
            )}
          </p>
        </details>
        <details>
          <summary>Mi Fitness · ZIP / CSV</summary>
          <p>
            {t(
              'Choose the Xiaomi Mi Fitness ZIP, or select the fitness_data, aggregated_fitness_data and sport_record CSV files from one export together. Extract password-protected archives locally first. Xiaomi account downloads use Xiaomi’s cloud.',
              'Vyber ZIP z Mi Fitness nebo společně soubory CSV fitness_data, aggregated_fitness_data a sport_record z jednoho exportu. Zaheslované archivy nejprve rozbal místně. Stažení z účtu Xiaomi využívá cloud Xiaomi.',
            )}
          </p>
        </details>
      </div>
      <button class="primary" on:click={() => picker.click()}
        >{@render icon('lock', 16)}{t('Choose local file', 'Vybrat místní soubor')}</button
      >
    {:else if modal === 'busy'}
      <h2>{t('Reading on device', 'Načítání v zařízení')}</h2>
      {#if scanning}<p>
          {t('Checking file layouts', 'Kontrola formátů souborů')} · {scanning.scanning} / {scanning.total}
        </p>{/if}
      <progress max="1" value={scanning ? scanning.scanning / scanning.total : progress}
      ></progress><button on:click={close}>{t('Cancel', 'Zrušit')}</button>
    {:else if modal === 'error'}
      <h2>{t('Import failed', 'Import se nezdařil')}</h2>
      {#if problem === 'split' || problem === 'size'}
        <p>
          {t(
            'Extract all parts on your computer, then select the supported health files together.',
            'Rozbal všechny části v počítači a vyber podporované soubory společně.',
          )}
        </p>
      {:else if problem === 'locked'}
        <p>
          {t(
            'Extract the password-protected archive on your device. Choose the supported files inside.',
            'Rozbal zaheslovaný archiv na zařízení. Vyber podporované soubory uvnitř.',
          )}
        </p>
      {:else if problem.endsWith('mixed') || problem === 'MI-accounts'}
        <p>
          {t(
            'Select files from just one account and one export at a time.',
            'Vyber soubory pouze z jednoho účtu a jednoho exportu.',
          )}
        </p>
      {:else if problem.endsWith('-size')}
        <p>
          {t(
            'A record is too large or the database exceeds 384 MiB.',
            'Záznam je příliš velký nebo databáze překračuje 384 MiB.',
          )}
        </p>
      {:else if diagnostics?.takeout && !diagnostics.recognized}
        <p>
          {t(
            'The ZIP opened, but no supported activity layout matched. Check the report below before trying another file.',
            'ZIP se otevřel, ale formát aktivity se nepodařilo rozpoznat. Zkontroluj přehled níže.',
          )}
        </p>
      {:else}
        <p>
          {t(
            'No supported records could be read. Try the original export or extract the supported files locally.',
            'Nepodařilo se načíst podporované záznamy. Zkus původní export nebo místně rozbal podporované soubory.',
          )}
        </p>
      {/if}
      <p>{problem || 'browser'}</p>
      {#if diagnostics}
        <p class="diagnostics">
          {t('ZIP contents', 'Obsah ZIP')} · CSV {diagnostics.csv} · JSON {diagnostics.json} · ZIP {diagnostics.nested}
          · {t('Recognized', 'Rozpoznáno')}
          {diagnostics.recognized}
        </p>
        {#if diagnostics.scan}
          {@const scan = diagnostics.scan}
          <details class="layout-report" open>
            <summary>{t('Layout report', 'Přehled formátů')} · 1.9.1</summary>
            <p>
              CSV {scan.csv} · JSON {scan.json} · {t('Unreadable', 'Nečitelné')}
              {scan.unreadable}
            </p>
            {#each Object.entries(scan.layouts)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 8) as [key, count]}
              <div>{count} × {key}</div>
            {/each}
            <p>
              {t(
                'Only known field labels and counts are shown. A dash means no known labels.',
                'Pouze známé názvy polí a počty. Pomlčka znamená neznámá pole.',
              )}
            </p>
          </details>
        {/if}
        {#if diagnostics.nested}<p>
            {t(
              'Extract the archive locally and select the inner health ZIP.',
              'Rozbal archiv lokálně a vyber vnitřní ZIP se zdravotními údaji.',
            )}
          </p>
        {:else if diagnostics.takeout}<p>
            {t(
              'For Takeout, try one product at a time. If split, extract all parts locally and select the supported activity files together.',
              'V Takeoutu vyber vždy jeden produkt. U rozděleného archivu rozbal všechny části lokálně a vyber podporované soubory aktivity společně.',
            )}
          </p>{/if}
      {/if}
      <button class="primary" on:click={() => (modal = 'import')}
        >{t('Try again', 'Zkusit znovu')}</button
      >
    {:else if modal === 'privacy'}
      <h2>{t('On device only', 'Pouze v zařízení')}</h2>
      <div class="status">
        v1.9.1 · {online
          ? t('Browser online', 'Prohlížeč online')
          : t('Browser offline', 'Prohlížeč offline')}<br />{t(
          'Local processing · No saved records',
          'Místní zpracování · Bez ukládání záznamů',
        )}<br />{data.length}
        {t('days in this tab', 'dní v této kartě')}
      </div>
      <p>
        {t(
          'Hourly estimates use sample start times. Daily totals alone cannot show an hour. Night Owl needs at least seven timed days and coverage of at least half the steps. Weekly totals start on Monday. Personalities are playful descriptions based on at least 14 recorded step days.',
          'Odhady hodin vycházejí ze začátků měření. Denní součty nestačí. Noční sova vyžaduje alespoň sedm dní s časy a pokrytí alespoň poloviny kroků. Týden začíná v pondělí. Pohybový typ je hravý popis podle nejméně 14 dní s kroky.',
        )}
      </p>
      <p>
        {t(
          'Files are read in this tab. The web host sees page visits, but the app sends no health records and saves nothing in browser storage. Clear data or reload to reset. Keep exports and saved stories out of synced folders.',
          'Soubory se čtou v této kartě. Hosting vidí návštěvu stránky, aplikace zdravotní data neodesílá ani neukládá do úložiště prohlížeče. Obnovení stránky vymaže relaci. Export a příběhy ukládej mimo synchronizované složky.',
        )}
      </p>
      {#if takeout}
        <p>
          {t(
            'Fit uses daily summaries. Google Health prefers CSV over JSON for matching dates and metrics. Timestamps with offsets use your device time zone. Calories include resting energy. Missing files mean partial results.',
            'Fit využívá denní souhrny. Google Health upřednostňuje CSV před JSON pro stejný den a metriku. Časy s posunem se převádějí do pásma zařízení. Kalorie zahrnují klidový výdej. Při chybějících souborech jsou výsledky neúplné.',
          )}
        </p>
      {:else if xiaomi}
        <p>
          {t(
            'Mi Fitness daily reports take priority, followed by samples and workout estimates. For equal priority the largest device total wins. Dates without offsets use this computer’s time zone. Sleep may include awake time. Calories are Xiaomi estimates.',
            'Přednost mají denní souhrny Mi Fitness, potom měření a odhady tréninků. Při shodné prioritě se použije nejvyšší součet ze zařízení. Chybějící pásmo nahradí pásmo počítače. Spánek může zahrnovat bdění. Kalorie jsou odhady Xiaomi.',
          )}
        </p>
      {:else if google}
        <p>
          {t(
            'Totals use the largest daily value summed per source app and metric. Dates use the recorded start offset, or UTC if missing. Sleep is session duration by end date, including awake time. Workout time includes pauses. Heart values average daily sample means. Distance may include other activities.',
            'Pro každou metriku se používá nejvyšší denní součet z jedné aplikace. Datum vychází z místního začátku nebo UTC. Spánek zahrnuje i bdění a počítá se podle konce. Trénink zahrnuje pauzy. Tep je průměr denních průměrů. Vzdálenost může zahrnovat další aktivity.',
          )}
        </p>
      {:else}
        <p>
          {t(
            'Totals use the recorded start date and largest source total per metric per day. Activity summaries take priority for Move and exercise. Results can differ from Fitness. Cover rings are decorative.',
            'Součty používají datum začátku a nejvyšší denní součet z jednoho zdroje pro každou metriku. Pohyb a cvičení upřednostňují souhrny. Výsledky se mohou lišit od Kondice. Kroužky jsou dekorativní.',
          )}
        </p>
        <p>
          {t(
            'Averages weight recorded days equally. Sleep combines overlapping asleep intervals by night, split at 6 pm by end time. Audio is a sample average, not a noise dose. Gray squares mean no record.',
            'Průměry váží zaznamenané dny stejně. Spánek slučuje překryvy podle noci s hranicí v 18 h podle konce úseku. Zvuk je průměr vzorků. Šedá znamená chybějící záznam.',
          )}
        </p>
      {/if}
      <p>
        {t(
          'All-zero metrics are hidden. Fewer than seven days counts as limited coverage. Activity styles use at least 14 days of steps. Rankings use positive daily values, with earlier dates first for ties.',
          'Nulové metriky jsou skryté. Méně než sedm dní znamená málo dat. Styl pohybu vychází alespoň ze 14 dní kroků. Pořadí vychází z kladných hodnot, při shodě rozhoduje dřívější datum.',
        )}
      </p>
    {:else if modal === 'day' && selected}
      <h2>{report.date(selectedDay)}</h2>
      <p>{selectedDay}</p>
      {#each report.cards as c}
        {#if selected[c.k] != null}
          <div class="dayrow">
            <span>{c.name}</span><b style:color={c.color}
              >{report.fmt(selected[c.k], c.p)} {c.unit}</b
            >
          </div>
        {/if}
      {/each}
    {:else if modal === 'detail' && card}
      <h2 style:color={card.color}>{card.name} · {period}</h2>
      <p>{card.detail}</p>
      {#if card.sparse}<p class="limited">
          {t(
            'Fewer than seven days recorded. These readings may not represent the whole period.',
            'Méně než sedm dní se záznamy. Hodnoty nemusí vystihovat celé období.',
          )}
        </p>{/if}
      {#if card.comparison}
        <div class="compare">
          <b style:color={card.color}>{card.comparison.delta}</b> · {card.comparison.coverage}<br
          />{card.comparison.values}
        </div>
      {/if}
      {#each labels as m, i}<div class="month">
          <span>{m}</span>
          <div>
            <b
              style:background={card.color}
              style:width={(100 * card.bars[i]) / (Math.max(...card.bars) || 1) + '%'}
            ></b>
          </div>
          {card.bars[i] == null ? '—' : report.fmt(card.bars[i], card.p) + ' ' + card.unit}
        </div>{/each}
      <p>
        {t('Highest', 'Maximum')} · {report.date(card.peak.date)} · {report.fmt(
          card.peak[card.k],
          card.p,
        )}
        {card.unit}
      </p>
    {/if}
  {/if}
</dialog>
