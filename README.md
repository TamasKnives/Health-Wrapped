<div align="center">

<img src="./cover.svg" alt="Health Wrapped • Your year in motion" width="100%">

**[Open Health Wrapped](https://tamasknives.github.io/Health-Wrapped/)** &nbsp; · &nbsp; [Try a demo](#try-it-in-a-minute) &nbsp; · &nbsp; [Supported files](#bring-your-data) &nbsp; · &nbsp; [Privacy](#what-stays-on-your-device)

English & Čeština &nbsp; · &nbsp; iOS & Android exports &nbsp; · &nbsp; v1.9.1

</div>

What was your busiest day? How far did you walk since you got your first phone? Health Wrapped turns your activity history into a dashboard and a story you can watch, save and share.

> [!IMPORTANT]
> **Keep your health export private.** Open the app and use **Import** there. Never attach your export to a GitHub issue or commit it to a repository.

## Try it in a minute

Choose a platform to explore a fictional year. Select **Play my story** or try **Edit story → Quick recap** for a vertical video up to 15 seconds long. Use **Import** when you’re ready to explore your own data.

## Story updates in 1.9.1

**Edit story** sits beside **Play my story** and inside the player. Choose **Quick recap**, select your slides and soundtrack, then choose **Preview → Save video**. For Instagram, leave **MP4** selected. The browser builds the video locally, including AAC sound on browsers with H.264 but no native AAC encoder. WebM remains available.

The animation switch follows your device’s reduced-motion preference at first. Turn on **Animate story and video** for moving illustrations, number counters and the new trophy finale.

## New in 1.9

- **Discover your activity personality.** After 14 recorded step days, your patterns unlock one of six illustrated endings.
- **Collect seven achievements.** Explore your strongest weeks, seasonal averages, local distance comparisons and lifetime milestones.
- **Make the story yours.** Choose dates, slides and a soundtrack. Save one PNG or a 1080 × 1920 video in MP4 or WebM, depending on browser support.
- **Review before sharing.** Heart rate, sleep, headphone levels and calories start hidden in stories. Check every selected card, including the recap, for details you want to keep private.

## Bring your data

| Source | What to select |
| :--- | :--- |
| 🍎 **Apple Health** | Apple Health export ZIP or the main XML file |
| 🟢 **Google Fit** | [Takeout](https://takeout.google.com/) ZIP or daily activity metrics CSV |
| 🔵 **Google Health / Fitbit** | [Takeout](https://takeout.google.com/) ZIP, supported activity CSVs or older Fitbit JSON files |
| 🟣 **Health Connect** | ZIP containing the supported SQLite backup, the database itself or compatible NDJSON |
| 🟠 **Mi Fitness** | Xiaomi export ZIP or supported fitness, aggregated fitness and sport CSV files |

<details>
<summary><strong>My Google Takeout ZIP won’t open</strong></summary>

For Google Fit, keep the daily summary and dated interval CSVs together. A daily total takes precedence over overlapping intervals for each metric.

The outer filename only identifies a download. The app checks the files inside. Look for activity records in the Google Health, Fitbit or Fit folder.

- For multiple products, extract the archive locally and select just one product’s supported files.
- If the download has several parts, extract each locally first. Select related activity files together.
- For a nested ZIP, select the inner health archive. Extract encrypted files on your own device.
- If the issue persists, report the error code, browser and file-type counts from the diagnostic panel. Leave out personal filenames, account details and measurements.

</details>

<details>
<summary><strong>Why do some totals differ from my phone?</strong></summary>

Apps use different rules for overlapping devices, time zones and incomplete days. Some exports omit data. Compare a known day first. Year-over-year comparisons use matching recorded calendar days for each metric. A missing day is excluded. Total calories and active calories are separate measurements.

</details>

## What stays on your device

Your browser opens the selected files, processes them in a worker and builds the report in memory. The app has no analytics, sign-in or remote health database. The site host receives ordinary page requests, including your IP address. Getting an export from a cloud provider is a separate step.

- **For offline use**, download [the standalone HTML](./Health-Wrapped.html) using GitHub’s **Download raw file** button, disconnect and open it in your browser. All required assets, including music, are embedded.
- **Clear data** or reload to reset the app. Your original export and saved videos or images remain on disk. Keep them outside synced folders when privacy matters.
- **Before sharing**, review each slide. Movies and screenshots contain visible statistics.

## Source and license

Start with [index.html](./index.html), the [platform picker](./src/App.svelte) or the [dashboard](./src/Dashboard.svelte). The [developer guide](./GUIDE.md#reading-the-source) explains the importers, calculations and build.

**[Health Wrapped](https://github.com/TamasKnives/Health-Wrapped)** by **TamasKnives** is available under [CC BY-SA 4.0](./LICENSE) for original project material, including code, documentation and artwork. When sharing, credit the creator, link to the [license](https://creativecommons.org/licenses/by-sa/4.0/) and indicate changes. Share adaptations under the same or a compatible license.

[Third-party components](./THIRD-PARTY-NOTICES.txt) keep their own licenses. The project license does not apply to your personal health records.

---

<div align="center">

Built with Svelte, TypeScript, Canvas, sql.js and [Mediabunny](https://github.com/Vanilagy/mediabunny).<br>
An independent personal project. Unaffiliated with Apple, Google, Fitbit or Xiaomi.

</div>
