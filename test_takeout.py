"""Reproduce the reported archive size and late, localized activity layouts offline."""

import os
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED
from playwright.sync_api import sync_playwright, expect

with TemporaryDirectory() as folder, sync_playwright() as pw:
    path = Path(folder) / "takeout-synthetic.zip"
    with ZipFile(path, "w", ZIP_DEFLATED) as z:
        for i in range(2586):
            z.writestr(
                f"Takeout/Google Health/Other/file{i}.csv", "private-label,category\nsecret,unknown"
            )
        for i in range(3551):
            z.writestr(f"Takeout/Other/section{i}.json", '{"private-key":"sensitive"}')
        z.writestr(
            "Takeout/Zdraví Google/Aktivita/část-01.csv",
            "Časové razítko;Počet kroků\n27. 12. 2026 10:00;4312\n27. 12. 2026 11:00;250",
        )
        z.writestr(
            "Takeout/Zdraví Google/Kroky/2026-12-26.json",
            '[{"dateTime":"12/26/26 11:10:00","value":"700"}]',
        )
    b = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page()
    web = []
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: web.append(r.url) if r.url.startswith("http") else None)
    p.context.set_offline(True)
    p.goto(Path("Health-Wrapped.html").resolve().as_uri())
    p.locator("input").set_input_files(path)
    expect(p.locator(".val").first).to_have_text("5,262", timeout=60000)
    print("Late CSV and dated JSON found across all 6139 files")
    unknown = Path(folder) / "takeout-hidden.zip"
    with ZipFile(unknown, "w") as z:
        z.writestr("Takeout/My-private-files/patient-name.csv", "time,secret\n12:35,1234")
        z.writestr(
            "Takeout/My-private-files/patient-name.json",
            '{"date":"2026-12-01","secret":"sensitive"}',
        )
    p.locator("input").set_input_files(unknown)
    expect(p.locator(".layout-report")).to_contain_text("timestamp")
    report = p.locator("dialog").inner_text()
    assert not any(
        word in report
        for word in ["secret", "private-files", "1234", "patient-name", "sensitive", "2026-12-01"]
    ), report
    print(report)
    assert not web and not errors, (web, errors)
    b.close()
