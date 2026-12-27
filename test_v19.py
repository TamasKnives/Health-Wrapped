"""Offline v1.9 regression checks with fictional records."""

import json, os, subprocess
from datetime import date, timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") else None)
    p.context.set_offline(True)
    p.set_default_timeout(4500)
    p.goto(Path("Health-Wrapped.html").resolve().as_uri())
    p.locator("[data-platform=apple]").click()

    def upload(style):
        rows = []
        for i in range(100):
            day = date(2026, 1, 1) + timedelta(days=i)
            steps = {
                "sun": 16000 if day.weekday() > 4 else 5000,
                "bolt": 11000,
                "compass": 20000,
            }.get(style, 7000)
            hour = 21 if style == "moon" else 11
            for k, v in [
                ("StepCount", steps),
                ("DistanceWalkingRunning", 43 if style == "compass" else 5),
                ("FlightsClimbed", 18 if style == "peak" else 11),
                ("HeartRate", 79),
            ]:
                rows.append(
                    f'<Record type="HKQuantityTypeIdentifier{k}" startDate="{day} {hour}:00:00 +0100" sourceName="A" value="{v}"/>'
                )
            rows.append(
                f'<Record type="HKQuantityTypeIdentifierStepCount" startDate="{day} 08:00:00 +0100" sourceName="B" value="35"/>'
            )
        xml = "<HealthData>" + "".join(rows) + "</HealthData>"
        p.locator("input[type=file]").set_input_files(
            {"name": "test.xml", "mimeType": "text/xml", "buffer": xml.encode()}
        )

    for style, title in [
        ("moon", "THE NIGHT OWL"),
        ("peak", "THE CLIMBER"),
        ("sun", "WEEKEND HERO"),
        ("bolt", "THE DYNAMO"),
        ("wave", "THE PACER"),
        ("compass", "THE EXPLORER"),
    ]:
        upload(style)
        expect(p.locator(".identity h2")).to_have_text(title)
        print(style, "ok")
    expect(p.locator(".medals .earned")).to_have_count(5)
    expect(p.locator(".records")).to_contain_text("11:00")
    expect(p.locator(".milestones div")).to_have_count(4)
    p.locator(".custom-dates").click()
    p.locator("input[type=date]").last.fill("2026-01-15")
    p.locator(".options .primary").click()
    expect(p.locator(".val").first).to_have_text("300,000")
    p.locator(".preferences button").last.click()
    expect(p.locator(".val").first).to_have_text("2,000,000")
    p.locator(".customize").click()
    expect(p.locator(".choices")).not_to_contain_text("heart rate")
    p.locator(".options input").first.uncheck()
    expect(p.locator(".choices")).to_contain_text("heart rate")
    p.locator(".options input").first.check()
    p.locator(".options select:not(.format)").first.select_option("short")
    p.locator(".options select:not(.format)").last.select_option("night")
    p.locator(".choices input").first.uncheck()
    p.locator(".options .primary").click()
    n = p.locator(".track div").count()
    assert n == 2, n
    for _ in range(n - 1):
        p.locator(".tap-next").tap()
    expect(p.locator(".scene strong")).to_have_text("THE EXPLORER")
    p.wait_for_timeout(1200)
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert p.evaluate(
        'document.querySelector("dialog").scrollHeight<=document.querySelector("dialog").clientHeight+1'
    )
    with p.expect_download(timeout=120000) as video:
        p.locator(".save-story").click()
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
                video.value.path(),
            ]
        )
    )
    assert abs(float(info["format"]["duration"]) - n * 5) < 0.2
    streams = {s["codec_type"]: s for s in info["streams"]}
    assert (streams["video"]["width"], streams["video"]["height"]) == (
        1080,
        1920,
    ) and "audio" in streams
    assert p.evaluate("localStorage.length+sessionStorage.length") == 0
    assert not errors, errors
    print("Offline mobile preview, dates, redaction, story selection and Full HD export passed")
    b.close()
