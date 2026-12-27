<script>
  import Dashboard from './Dashboard.svelte';
  import { draw, connect } from './art';
  let platform = '',
    cz = false;
  let initialFiles = [];
  let picker;

  let google = false;
  function autoImport(files) {
    if (!files.length || platform) return;
    initialFiles = Array.from(files);
    choose('apple');
  }
  $: t = cz ? (a, b) => b : (a, b) => a;
  function choose(value) {
    platform = value;
    google = ['google', 'fit', 'health'].includes(value);
    window.scrollTo(0, 0);
  }
</script>

<svelte:window
  on:dragover|preventDefault
  on:drop|preventDefault={(event) => autoImport(event.dataTransfer.files)}
/>
{#if platform}
  <div class:google>
    <Dashboard
      initialDemo={platform}
      bind:google
      bind:initialFiles
      bind:cz
      back={() => choose('')}
    />
  </div>
{:else}
  <div class="welcome">
    <header>
      <div class="wrap row">
        <button class="brand" on:click={() => choose('')}>
          <svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true"
            ><rect width="36" height="36" rx="12" fill="#fafafa" /><path
              d="M5 18h6l4-9 5 18 4-9h7"
              fill="none"
              stroke="#131416"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
            /></svg
          >Health Wrapped
        </button>
        <div class="grow"></div>
        <input
          hidden
          multiple
          bind:this={picker}
          type="file"
          accept=".zip,.xml,.csv,.db,.sqlite,.ndjson,.json"
          on:change={() => autoImport(picker.files)}
        />
        <button class="import" on:click={() => picker.click()}>{t('Import', 'Importovat')}</button>
        <button
          class="lang"
          on:click={() => {
            cz = !cz;
            document.documentElement.lang = cz ? 'cs' : 'en';
          }}>{cz ? 'EN' : 'CS'}</button
        >
      </div>
    </header>
    <div class="choice">
      <h1>{t('Choose your platform', 'Vyber si platformu')}</h1>
      <p>
        {t(
          'Drop an export here to detect its format, or choose a platform.',
          'Přetáhni sem export pro rozpoznání formátu nebo zvol platformu.',
        )}
      </p>
      <div class="platforms">
        {#each ['apple', 'google'] as key}
          {@const android = key === 'google'}
          <button class="platform" class:android data-platform={key} on:click={() => choose(key)}>
            <span class="showcase">
              <svg viewBox="0 0 500 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                {#if android}
                  {#each Array(9) as _, i}
                    <path
                      d={'M-30 ' +
                        (45 + i * 16) +
                        ' Q60 ' +
                        (-65 + i * 16) +
                        ' 175 ' +
                        (70 + i * 16) +
                        ' T530 ' +
                        (15 + i * 19)}
                      fill="none"
                      stroke={i < 4 ? '#b4ceff' : '#83d9bb'}
                      stroke-width="2"
                      opacity=".14"
                    />
                  {/each}
                {:else}
                  {#each Array(24) as _, i}
                    <ellipse
                      cx="250"
                      cy="125"
                      rx={159 + i * 9}
                      ry={76 + i * 5}
                      transform="rotate(-23 250 125)"
                      fill="none"
                      stroke={i < 12 ? '#f62952' : '#a9fa27'}
                      opacity=".21"
                    />
                  {/each}
                {/if}
              </svg>
              {#if android}<canvas width="1000" height="1000" use:connect></canvas>
              {:else}<canvas width="1000" height="1000" use:draw></canvas>{/if}
            </span>
            <span class="copy">
              <span class="tag">{android ? 'Android' : 'iOS'}</span>
              <strong>{android ? 'Google Fit & Health' : 'Apple Health'}</strong>
              <span class="description"
                >{t(
                  android
                    ? 'Google Fit, Google Health, Health Connect and Mi Fitness.'
                    : 'Use a ZIP or XML file, or start with sample data.',
                  android
                    ? 'Google Fit, Google Health, Health Connect a Mi Fitness.'
                    : 'Použij ZIP nebo XML, případně ukázková data.',
                )}</span
              >
              <span class="launch"
                >{android
                  ? t('Open Android', 'Otevřít Android')
                  : t('Open Apple Health', 'Otevřít Apple Health')}<svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"><path d="M3 12h17m-7-7 7 7-7 7" /></svg
                ></span
              >
            </span>
          </button>
        {/each}
      </div>
      <div class="demos">
        <span>{t('Try a demo', 'Vyzkoušej ukázku')}</span>
        <button data-demo="fit" on:click={() => choose('fit')}>Google Fit</button>
        <button data-demo="health" on:click={() => choose('health')}>Google Health</button>
      </div>
      <p class="offline">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"><path d="M6 10V7a6 6 0 0 1 12 0v3M4 10h16v12H4zM12 15v2" /></svg
        >{t(
          'Your export stays in this browser tab. No uploads or analytics.',
          'Export zůstává v této kartě. Bez odesílání dat a analytiky.',
        )}
      </p>
    </div>
  </div>
{/if}
