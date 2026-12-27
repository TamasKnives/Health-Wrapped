# Health Wrapped 1.9.1

Open the published site or open Health-Wrapped.html directly in a modern desktop browser. No installation or server is needed. Select Import or drag a file onto the opening screen. The app detects Google Fit, Google Health/Fitbit, Apple Health, Health Connect and Mi Fitness. Choose a platform card to explore sample data first. Pick a year, open monthly cards or play your story. Arrow keys navigate, Space pauses, Escape closes. The single-slide download icon saves the current slide as a 1080 × 1920 PNG. CS switches to Czech.

## Version 1.6

Open Android and choose Google Fit or Google Health for two years of fictional readings. Switch between Android demos above the dashboard. For a real recap, click Import on the site or in the offline app. An Android phone does not need to stay connected.

### Google Fit and Google Health / Fitbit

Use an existing export or request a ZIP for a single product at [Google Takeout](https://takeout.google.com/). Takeout is a Google cloud service. For a transfer without cloud services, use an existing local export or the Health Connect offline exporter described below and copy it by USB. Store exports and generated images in a private folder with cloud sync turned off.

- Fit reads the daily activity metrics CSV in a ZIP or on its own. Supported columns cover steps, distance, total calories, Move Minutes, Heart Points and average heart rate. Individual workout tracks are ignored.
- Google Health reads dated steps, floors, distance (metres), calories, heart_rate, daily_resting_heart_rate and UserSleeps CSV files. Older Fitbit JSON files support steps, floors, calories, heart rate, resting heart rate, sleep and exercise. Keep original filenames. Legacy JSON distance is omitted because units vary.
- CSV takes precedence over legacy Fitbit JSON for the same day and metric. Within the same format, overlapping samples can inflate totals. Heart rate uses daily sample means. Sleep uses minutes asleep on the wake date. Zoned timestamps use the computer's time zone. Unzoned dates retain their calendar day. Total calories are separate from active energy.
- Import one provider at a time. For split or encrypted downloads, extract locally and select the supported files together. Each legacy JSON file must be at most 64 MiB. Layouts and localized headers can differ. The app can show a partial report. Verify a known day before relying on totals. Tests use fictional files.

## Publish on GitHub Pages

1. Extract the release archive. Upload its contents to the root of the repository on `main`. Keep `index.html`, `src/`, `assets/`, the offline build and notices together. Exclude all personal files and `node_modules/`.
2. In Settings → Pages select Deploy from a branch, `main` and `/(root)`. An existing root deployment needs no settings changes.
3. After publishing, open a demo and verify the story. For future releases rebuild with `npm run build` and commit the source and generated files together.

The website loads the page, its stylesheet and three scripts on the same origin. The standalone `Health-Wrapped.html` embeds all four resources. Both editions use the same components. Each visit fetches a fresh copy or uses your browser cache. Hosting services can log normal visits, including IP addresses. Publishing changes what code future visitors run, so protect the repository and review changes before deploying. Enable HTTPS. Avoid analytics, external scripts and embedding this app on other sites. For additional isolation use a trusted standalone copy or disconnect after loading the page and before selecting a file.

## Home and story downloads

Click the Health Wrapped name or icon to choose another platform. The app asks before discarding an imported session. Choose Play my story → Save video. The music control affects preview and export. Keep the tab visible until the download finishes. All slides are rendered locally at 1080 × 1920 with five seconds per slide. The app prefers MP4 with H.264 and AAC, then WebM with VP8 or VP9 and Opus. A real-time MediaRecorder fallback is available when supported. Try a recent desktop browser if encoding fails. The arrow icon still saves the current PNG. Keep files private.

## Supported imports

The platform picker and both dashboards accept the same files. Successful imports replace the current report. A failed import keeps your previous report. Selecting files from more than one provider is unsupported.

| Export | Files | Theme |
| --- | --- | --- |
| Google Fit | Takeout ZIP or daily activity metrics CSV | Android |
| Google Health / Fitbit | Takeout ZIP or supported CSV and JSON files | Android |
| Apple Health | Export ZIP or main Health XML | Apple |
| Google Health Connect | Backup ZIP, SQLite DB, supported NDJSON or exporter ZIP | Android |
| Xiaomi Mi Fitness | Xiaomi account export ZIP or supported CSV files | Android |

### Mi Fitness

Use your existing Mi Fitness account export. If the ZIP is password protected, extract it locally and select the supported CSV files from the same export together. The files may have a date and account prefix. Keep personal files out of the source tree. No account login is needed in Health Wrapped. Obtaining a download from Xiaomi is a separate cloud operation.

- **fitness_data.csv** contains timestamped measurements in a JSON Value column. Steps, distance, calories, heart rate, resting heart rate and sleep are supported where available.
- **aggregated_fitness_data.csv** provides daily_report summaries. Weekly and monthly summaries are ignored.
- **sport_record.csv** provides workout counts and minutes. Session totals are a fallback for missing activity data.
- The parser expects Key, Time and Value plus a source, account, update time, category or tag column. CSV parsing supports quoted JSON, doubled quotes, UTF-8 BOM, semicolons, tabs and commas. GPS tracks and account metadata are not needed.
- Seconds and milliseconds are accepted. Daily dates use the vendor's UTC calendar day. Raw records use Xiaomi's quarter-hour timezone field when present and the computer's time zone otherwise. Sleep uses the wake date and can include awake time.
- Daily totals take precedence over samples. For equal priority the largest device total wins. Overlapping records within a single source can still affect estimates. Calories are vendor estimates. Heart readings use daily sample means. Missing fields are omitted. Unsupported or incomplete data may give a partial recap.
- For troubleshooting, share only the generic error code and export type. Do not send health files, screenshots of records, file names with account IDs or passwords. A locked archive requires local extraction. A mixed archive requires selecting one export.

### Reading the source

| What you want to change | Where to start |
| --- | --- |
| HTML shell and security policy | [index.html](./index.html) |
| Platform picker and navigation | [App.svelte](./src/App.svelte) and [main.ts](./src/main.ts) |
| Dashboard, dialogs and story playback | [Dashboard.svelte](./src/Dashboard.svelte) |
| Colors, typography and responsive layout | [style.css](./src/style.css) |
| Demo data, metrics and comparisons | [data.ts](./src/data.ts), [highlights.ts](./src/highlights.ts) and [Highlights.svelte](./src/Highlights.svelte) |
| Hourly steps, medals and personality rules | [hours.ts](./src/hours.ts), [insights.ts](./src/insights.ts) and [Discover.svelte](./src/Discover.svelte) |
| Animated portraits and counters | [portraits.ts](./src/portraits.ts) |
| Detection, archive handling and parsing | [importer.ts](./src/importer.ts), [zip.ts](./src/zip.ts), [csv.ts](./src/csv.ts) and [layout.ts](./src/layout.ts) |
| Provider readers | [Apple](./src/reader.ts), [Health Connect](./src/android.ts), [Google Takeout](./src/takeout.ts) and [Mi Fitness](./src/xiaomi.ts) |
| Story visuals, audio and video export | [art.ts](./src/art.ts) and [story.ts](./src/story.ts) |
| Packaging and dependency credits | [build.mjs](./build.mjs) |

The browser runs the generated scripts in `assets/`. Edit the source and rebuild. The import worker reads selected files and sends daily summaries or limited diagnostics back to the interface. Audio and SQLite bytes live in a generated data file so they are available after disconnecting.

The synthetic Mi Fitness tests are based on the public schema examples at https://github.com/Gybra/open-health-archive/blob/main/viewer/tests/xiaomi_export.py. This release has not been validated on your particular device export.

## Privacy

The app reads selected files in your browser tab on both the website and local file URLs. It uses no remote assets, analytics, account, persistent browser storage or remote APIs. Its content security policy blocks connections. A temporary worker processes the file and returns daily aggregates including step counts grouped by hour. Clear data or reload to return to the sample. This releases app references, without secure memory erasure. Your export, extracted files and saved images remain on your device. Keep them outside cloud-backed folders and use a trusted browser without extensions that can read local files. For an independent check, disconnect from the internet before opening the file.

## Interpreting Apple Health results

The cover rings are artwork. The dashboard uses available records only. Bars are monthly totals or averages for the indicated metrics. Gray calendar cells have no record. Dates use the recorded start day, with no midnight splitting. Nights combine overlapping asleep intervals and assign segments ending at or after 18:00 to the next date. Daily heart and audio values are sample means, averaged equally across recorded days. Workout records are counted individually and may include duplicates. No medical interpretations are provided.

For cumulative quantities, use the largest total from a single named source for each day and metric. This can undercount separate activities or overcount duplicate samples within a source. Move and exercise use activity summaries when available. Move streaks require dated goals. Missing dates break streaks. Comparisons use only calendar dates with the same metric in both adjacent years. A missing reading is excluded from the comparison, never assumed to be zero. Totals and averages still use all available dates in the selected period. An export midyear gives a partial recap. The program reads common Apple Health XML tags and units, not every HealthKit type. For encrypted ZIPs or browser decompression errors extract the main XML first.

## Source

The project uses Svelte 5, TypeScript, CSS and esbuild. The build produces a static site and a standalone HTML file. Node 24 was used for development. Run npm ci and npm run build to rebuild. Dependency installation requires internet access. Private records are never needed for development. For the smoke test on Linux install ffprobe, Python Playwright and its Chromium browser, then run npm test. Alternatively set CHROME to the executable path. Tests only use synthetic data.

## Version 1.1

Choose All time in Overview to include the first through last supported record in the file, including records from older devices. Cards switch to yearly bars. Select a card for yearly values and comparison details, or choose a year above its heatmap to zoom in. Records can be absent before or after actual phone use.

Yearly cards compare the selected year to its predecessor. In All time, comparisons in the details and stories refer to the latest year and its predecessor. If the previous value was zero the change is shown in units. When no dates overlap the comparison is omitted. For sparse metrics such as workouts the comparison covers only dates with actual records in both years.

## Version 1.2

All time provides lifetime highlights. Choosing a year recalculates the entire dashboard for that year. Day by day ranks positive activity values in descending order. Earlier dates win ties. Steps are selected first when present. Choose a different activity to update both the list and calendar. Pick a row or calendar date to see its recorded values. Month choices come from dates in the export. Calendar intensity is relative to that month's maximum. A dash means no reading. Health averages alone never generate an activity ranking.

Distance comparisons divide walking and running distance by the following fixed reference lengths. They express equivalents, not routes actually traveled. No external resources are requested by the app.

- Marathon, 42.195 km (World Athletics, https://worldathletics.org/disciplines/middle-long-distance/marathon)
- Monza lap, 5.793 km (Formula 1, https://www.formula1.com/en/information/italy-autodromo-nazionale-monza.FiJN1jnQlRLeHqOxIt13m)
- Equator, 40,075 km (National Geographic, https://education.nationalgeographic.org/resource/equator/)
- Example ice rink, 60 metres

All-zero cards are listed under Hidden zero-only metrics. Days with explicit zeroes still count toward coverage. Under seven recorded days is flagged as limited in the detail view. Sparse average metrics stay out of stories. Badges reflect milestones reached in the selected period. Activity styles are playful labels based on at least 14 step days. Weekend versus weekday styles require at least 4 weekend and 8 weekday readings and a difference exceeding 25% of the lower mean. Otherwise the app looks for 10,000 steps on half of recorded days, then a standard deviation below 35% of the mean, then a variable pace. These are descriptive rules only.

## Version 1.3

The welcome screen offers two local experiences. Apple Health retains ZIP and XML imports, the original interface and the v1.2 analysis. Version 1.3 introduced the Google Health Connect preview. Version 1.4 adds local file imports. The segmented artwork is decorative. All exported demo stories are marked DEMO.

Use the Health Wrapped logo to switch platforms. Leaving an imported session requires confirming that its data can be cleared. Switching discards that dashboard. Reloading returns to the picker. No preferences or imported records are saved by the app. No installer, runtime dependencies or network connection are needed to open the built HTML file.

## Version 1.4 — Health Connect

Choose Android, then Import. There is no live phone connection. The app reads one file at a time and starts a fresh session on each successful import. Start with a ZIP to combine supported metrics.

1. Existing backup. Select Health Connect.zip with health_connect_export.db inside or the extracted SQLite database. The database is opened in memory using embedded sql.js and WebAssembly. A modern desktop browser and sufficient free RAM are required. The database limit is 384 MiB before compression. Encrypted archives require local extraction. Android's system backup workflow uses cloud storage. Avoid creating a cloud backup if you require fully local handling.
2. Offline export. A compatible third-party tool is Health Connect Data Exporter by maksimaitov (https://github.com/maksimaitov/health-connect-data-exporter). Review that project before installing. Its documented setup requires an Android build using Android Studio or Gradle. Export on the phone with the necessary read permissions. Use Share latest export to save the ZIP to an unsynced local destination, then transfer by USB. Avoid cloud destinations, messaging services and automatic folder sync. The app supports the exporter's steps, distance, active_calories, exercise_session, sleep_session, resting_heart_rate and heart_rate NDJSON files, packaged in its ZIP or one at a time. Use the separate Google Takeout or Mi Fitness reader for those exports.

Database mappings follow the public Health Connect v26 table layout. Future versions may differ. The app reads supported columns and produces day summaries. It does not query route, note or identity fields. Values can differ from Android's source-priority aggregation. Per metric it uses the largest source-app daily sum. Same-app overlap is possible. Samples for heart measures are averaged by day. Distances can include multiple sports. Sleep session duration includes awake periods and uses the local end date. Workout time includes pauses. The recorded offset determines the date, with UTC as a fallback. Only available records are summarized.

If an import fails, share only the Android version, export method and the displayed error code. HC-format indicates an unsupported archive, corrupt data or a database read issue. HC-records means no supported rows were read. HC-size is a size limit. HC-browser indicates a worker failure. Do not send the export or record contents. Clear data or reload to release the app session. Original files and downloaded images remain on disk.

The bundled HTML runs without external dependencies. Source builds require npm ci and npm run build. Tests use synthetic data only. SQLite format reference https://github.com/Gybra/open-health-archive/blob/main/viewer/tests/fixtures/health_connect_v26.sql

## Takeout layout scan in 1.8.2

If normal detection finds no provider in a Takeout archive, the worker checks bounded prefixes of CSV and JSON files in small batches, even outside familiar directories. This can take time on large archives. Recognized candidates are read locally. The report shows only counts and predefined field labels. A dash means no known labels. Never share raw files or record contents. Test data is synthetic. The scanner cannot infer a metric from a generic value and timestamp alone. Verify a known day before sharing.

## Google Fit daily and intraday files

Fit activity tables containing Start time, Step count, Distance (m) and Calories (kcal) are interval data. Time-only rows require a YYYY-MM-DD date in their filename. A daily value, including zero, takes precedence over interval sums for the same day and metric. Other dates and metrics can use interval data. Raw Fit JSON and session files are not added to these totals.


## Version 1.9

Select **Custom dates** for an inclusive range. Personal records and medals use the active period. A partial week or month can win if its recorded total is highest. Weeks start on Monday. Seasons use the northern calendar with winter from December to February. The milestone list always covers the entire import, including first days at 10,000, 20,000 and 30,000 steps and each million crossed. City distances are approximate straight lines. No location or map service is used.

**Edit story** controls the preview and both export formats. Choose Pulse, Afterglow or silence. Quick recap selects up to three five-second cards. For one statistic, clear the selection and tick a single card. Review the text shown under every title. Removing one card leaves other cards unchanged, so the same number may appear in a different comparison or summary. With no selections the story shows only the count of recorded days. MP4 requires compatible encoders. WebM may need local conversion before sharing on some social platforms.

### How the personality is chosen

A positive step total and at least 14 days with step records are required. The first matching rule wins. These labels are for fun.

1. Night Owl has over half of timed steps from 20:00 through 23:59. This needs at least seven timed days. Timed counts must cover at least half the total and cannot exceed it by more than 5%.
2. Explorer covers 5,000 km in the period or averages at least 7 km across 14 or more distance days.
3. Climber averages at least 15 floors across 14 or more floor days.
4. Weekend Hero averages over 30% more steps on weekends, with at least four weekend days and eight weekdays.
5. Dynamo has at least seven consecutive days with 10,000 steps or more.
6. Pacer celebrates the recorded daily average for everyone else with enough data.

Hours estimate activity by sample start time. The app keeps the selected source's timed readings separately from daily totals. Dated Fit intervals can inform peak hours when a daily summary supplies the total. Time zones, long intervals and coverage gaps can affect estimates. A date without times cannot supply a peak hour.

### Local processing

Open **Privacy & calculations** for the version, connection status reported by the browser and session size. No request is made to check connectivity or updates. Versioned CSS and scripts load on the hosted page. For a completely disconnected session use the standalone file. Tests use fictional records only. Run `npm test` after rebuilding to include the mobile recap, privacy and video checks.

## Version 1.9.1

- Open **Edit story** next to Play or inside the player. Under **Length**, pick Full story or Quick recap. Music, privacy filters, animation and format apply to this tab. Choose **Preview** to restart playback with the current selection.
- The player advances every five seconds and pauses when the tab is hidden. The animation setting starts off for people who prefer reduced motion. You can enable it independently in the editor. Tap the picture to advance. The download icon saves a PNG while **Save video** renders the selected slides.
- The primary MP4 path uses 1080 × 1920 H.264 at 30 fps. A bundled AAC encoder handles audio when the browser lacks a native AAC encoder. The worker and its WebAssembly bytes are embedded. The third-party notices include source, build and licensing details.
- If H.264 encoding is unavailable, the browser may produce WebM. You can explicitly pick WebM in the editor. A real-time recorder is available on browsers without compatible WebCodecs. Keep this tab visible during export. Full-motion encoding takes more time and memory than the 1.9.0 slideshow. For slower devices, choose Quick recap.
- The last card now uses a trophy. A separate personality portrait appears when enough data is available. The comparison grid retains the approximate Prague to Ostrava distance. Month names follow the selected language.
- The hosted entry point loads versioned CSS and scripts. Upload both folders and the root files from the same release. The generated offline HTML includes all required runtime assets. Keep personal imports and videos outside the repository.
