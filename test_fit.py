"""Regression for a single Fit Takeout with both daily and intraday exports."""

from datetime import date, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED
import os, json
from playwright.sync_api import sync_playwright, expect

summary = (
    "Date,Calories (kcal),Distance (m),Step count\n2026-12-27,1900,3890,7123\n2026-12-26,0,,0\n"
)
interval = (
    "Start time,Calories (kcal),Distance (m),Step count\n09:00:00,20,100,200\n10:00:00,30,400,300\n"
)
with TemporaryDirectory() as folder, sync_playwright() as pw:
    path = Path(folder) / "takeout-synthetic.zip"
    with ZipFile(path, "w", ZIP_DEFLATED) as z:
        for i in range(2586):
            day = date(2026, 12, 27) - timedelta(days=i)
            z.writestr(
                f"Takeout/Fit/Metriky/{day}.csv",
                interval if i < 3 else interval.splitlines()[0] + "\n",
            )
        for i in range(3390):
            z.writestr(
                f"Takeout/Fit/Sessions/session{i}.json",
                '{"duration":10,"endTime":20,"startTime":10}',
            )
        for i in range(162):
            keys = ["dataPoints", "dataSource"]
            if i < 121 or i >= 156:
                keys += ["fitValue", "startTimeNanos"]
            if i < 121 or i in [156, 157, 158, 161]:
                keys += ["value"]
            if i in [156, 157, 158]:
                keys += ["count", "unit"]
            if i == 161:
                keys += ["timestamp"]
            z.writestr(f"Takeout/Fit/Raw/part{i}.json", json.dumps(dict.fromkeys(keys, 1)))
        z.writestr("Takeout/Fit/Souhrn.csv", summary)
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page()
    network = []
    errors = []
    p.on("request", lambda r: network.append(r.url) if r.url.startswith("http") else None)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.context.set_offline(True)
    p.goto(Path(os.getenv("APP", "Health-Wrapped.html")).resolve().as_uri())
    p.locator("input").set_input_files(path)
    if os.getenv("OLD"):
        expect(p.locator(".diagnostics")).to_contain_text("Recognized 2587", timeout=90000)
        print(p.locator("dialog").inner_text())
        assert p.get_by_text("mixed", exact=True).count()
    else:
        expect(p.locator(".val").first).to_have_text("7,623", timeout=90000)
        print(p.locator(".val").all_inner_texts())
        assert "Google Fit" in p.locator(".intro").inner_text()
        assert "4.89 km" in p.locator(".grid").first.inner_text()
        assert "1,950 kcal" in p.locator(".grid").first.inner_text()
        for i, layout in enumerate(
            [["summary", "interval"], ["interval", "summary"], ["interval"]]
        ):
            small = Path(folder) / f"takeout-order{i}.zip"
            with ZipFile(small, "w") as z:
                for key in layout:
                    if key == "summary":
                        z.writestr("Takeout/Fit/Daily activity metrics.csv", summary)
                    else:
                        z.writestr(
                            "Takeout/Fit/details.csv",
                            interval.replace("09:00", "2026-12-27 09:00").replace(
                                "10:00", "2026-12-27 10:00"
                            ),
                        )
            p.locator("input").set_input_files(small)
            expect(p.locator(".val").first).to_have_text("500" if i == 2 else "7,123")
        mixed = Path(folder) / "takeout-mixed.zip"
        with ZipFile(mixed, "w") as z:
            z.writestr("Takeout/Fit/Daily activity metrics.csv", summary)
            z.writestr("Takeout/Google Health/steps_2026.csv", "timestamp,steps\n2026-12-27,999")
        p.locator("input").set_input_files(mixed)
        p.get_by_text("mixed", exact=True).wait_for(timeout=5000)
        assert not network and not errors, (network, errors)
        print(
            "Fit daily precedence, gaps, file order, mixed-provider rejection and offline checks passed"
        )
    b.close()
