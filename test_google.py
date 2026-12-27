"""Offline and Pages smoke tests using fictional readings only."""

from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os, zipfile
from playwright.sync_api import sync_playwright, expect

app = Path("Health-Wrapped.html").resolve()
with TemporaryDirectory() as folder, sync_playwright() as pw:
    root = Path(folder)
    fit = root / "renamed.csv"
    fit.write_text(
        "Date,Move Minutes count,Calories (kcal),Distance (m),Heart Points,Step count\n2026-01-02,43,2010,4230,17,7201"
    )
    fitzip = root / "fit.zip"
    with zipfile.ZipFile(fitzip, "w", zipfile.ZIP_DEFLATED) as z:
        z.write(fit, "Takeout/Fit/Daily activity metrics.csv")
    steps = root / "steps_2026-01-02.csv"
    steps.write_text(
        "timestamp,steps,data source\n2026-01-02T12:00:00Z,200,watch\n2026-01-02T12:05:00Z,4123,watch"
    )
    old = root / "steps-2026-01-02.json"
    old.write_text('[{"dateTime":"01/02/26 12:00:00","value":"9999"}]')
    sleep = root / "UserSleeps_2026.csv"
    sleep.write_text("sleep_end,minutes_asleep\n2026-01-02 08:00:00,480")
    health = root / "health.zip"
    with zipfile.ZipFile(health, "w", zipfile.ZIP_DEFLATED) as z:
        for f in (steps, sleep, old):
            z.write(f, "Takeout/Google Health/Physical Activity/" + f.name)
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = browser.new_page(has_touch=True, timezone_id="Europe/Prague")
    errors = []
    requests = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: requests.append(r.url) if r.url.startswith("http") else None)
    p.context.set_offline(True)
    p.goto(app.as_uri())
    expect(p.locator(".welcome .demos")).to_have_count(0)
    p.locator("[data-platform=google]").click()
    p.locator(".demos button").filter(has_text="Google Fit").click()
    expect(p.locator(".grid").first).to_contain_text("Heart Points")
    p.locator(".demos button").filter(has_text="Google Health").click()
    expect(p.locator(".intro")).to_contain_text("Google Health")

    def check(files, expected):
        p.locator("input").set_input_files(files)
        expect(p.locator(".val").first).to_have_text(expected[0])
        values = p.locator(".val").all_inner_texts()
        print(values)
        assert set(expected) <= set(values)

    for f in [fitzip, fit]:
        check(f, ["7,201", "4.23 km", "2,010 kcal", "17", "43 min"])
    # Force ZIP64 directory offsets without needing a multi-gigabyte fixture.
    from unittest.mock import patch

    renamed = root / "takeout-20261227T193606Z-1-001.zip"
    with patch.object(zipfile, "ZIP64_LIMIT", 32), zipfile.ZipFile(
        renamed, "w", zipfile.ZIP_DEFLATED
    ) as z:
        z.writestr(
            "Takeout/Google Health/Physical Activity_GoogleData/part-01.csv",
            "start_time,step_count\n2026-01-02T09:00:00Z,6031",
        )
        z.writestr(
            "Takeout/Google Health/Physical Activity_GoogleData/floors_2026.csv",
            "timestamp,value\n2026-01-02T09:00:00Z,12",
        )
    check(renamed, ["6,031", "12"])
    unknown = root / "takeout-unknown.zip"
    with zipfile.ZipFile(unknown, "w") as z:
        z.writestr("Takeout/Google Health/private-account.csv", "privatevalue\nsecret")
    p.locator("input").set_input_files(unknown)
    expect(p.locator(".diagnostics")).to_contain_text("CSV 1")
    assert (
        "private" not in p.locator("dialog").inner_text()
        and "secret" not in p.locator("dialog").inner_text()
    )
    p.keyboard.press("Escape")
    check(old, ["9,999"])
    check(health, ["4,323", "8 h"])
    check(old, ["9,999"])
    check([old, sleep, steps], ["4,323", "8 h"])
    p.locator("input").set_input_files([fit, steps])
    p.get_by_text("mixed", exact=True).wait_for(timeout=4000)
    p.keyboard.press("Escape")
    expect(p.locator(".val").first).to_have_text("4,323")
    assert not requests and not errors, (requests, errors)
    print("Offline imports and demos passed")
    with ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=".")
    ) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        p.context.set_offline(False)
        site = f"http://127.0.0.1:{server.server_port}/"
        p.goto(site)
        expect(p.locator("[data-platform=google]")).to_be_visible()
        expected = [
            site + path
            for path in [
                "",
                "src/style.css?v=1.9.1",
                "assets/media.js?v=1.9.1",
                "assets/importer.js?v=1.9.1",
                "assets/app.js?v=1.9.1",
            ]
        ]
        assert sorted(requests) == sorted(expected), requests
        requests.clear()
        p.set_viewport_size({"width": 390, "height": 844})
        expect(p.locator(".welcome .demos")).to_have_count(0)
        p.locator("[data-platform=google]").click()
        p.locator(".demos button").filter(has_text="Google Health").click()
        p.locator(".brand").click()
        expect(p.locator("[data-platform=apple]")).to_be_visible()
        check(fitzip, ["7,201", "4.23 km"])
        p.locator(".brand").click()
        expect(p.locator(".leave")).to_be_visible()
        p.keyboard.press("Escape")
        expect(p.locator(".val").first).to_have_text("7,201")
        p.locator(".intro .primary").click()
        total = p.locator(".track div").count()
        assert total > 1
        p.wait_for_timeout(900)
        title = p.locator(".scene h2").inner_text()
        p.locator(".tap-next").tap()
        expect(p.locator(".scene h2")).not_to_have_text(title)
        p.locator(".music").tap()
        expect(p.locator(".music")).to_have_attribute("aria-pressed", "false")
        p.locator(".music").tap()
        with p.expect_download(timeout=240000) as bundle:
            p.locator(".save-story").click()
        import subprocess, json

        assert bundle.value.suggested_filename.endswith((".webm", ".mp4"))
        info = json.loads(
            subprocess.check_output(
                [
                    "ffprobe",
                    "-v",
                    "error",
                    "-show_streams",
                    "-show_format",
                    "-of",
                    "json",
                    str(bundle.value.path()),
                ]
            )
        )
        assert abs(float(info["format"]["duration"]) - total * 5) < 0.2
        assert {stream["codec_type"] for stream in info["streams"]} == {"video", "audio"}
        if bundle.value.suggested_filename.endswith(".mp4"):
            codecs = {stream["codec_name"] for stream in info["streams"]}
            assert codecs == {"h264", "aac"}
        print(total, "slides exported with music", bundle.value.suggested_filename)
        p.keyboard.press("Escape")
        p.locator(".brand").click()
        p.locator(".leave").click()
        expect(p.locator("[data-platform=apple]")).to_be_visible()
        p.context.set_offline(True)
        check(health, ["4,323", "8 h"])
        assert p.evaluate("localStorage.length + sessionStorage.length") == 0
        assert not errors and not requests, (errors, requests)
        server.shutdown()
    print("Hosted import, logo, privacy, video and Takeout diagnostics passed")
    browser.close()
