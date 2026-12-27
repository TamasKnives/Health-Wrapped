"""Check playback with a reduced-motion preference and a single-day import."""

from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME"), args=["--no-sandbox"])
    p = browser.new_page(
        viewport={"width": 375, "height": 812}, has_touch=True, reduced_motion="reduce"
    )
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") else None)
    p.context.set_offline(True)
    p.goto(Path("Health-Wrapped.html").resolve().as_uri())
    p.locator("[data-platform=apple]").click()
    assert "Zlín" not in p.locator(".equivalents").inner_text()
    assert "Ostrava" in p.locator(".equivalents").inner_text()
    p.locator(".intro .primary").click()
    expect(p.locator(".storybody")).to_have_class("storybody still")
    p.locator(".edit-playing").click()
    p.locator(".motion").check()
    p.locator(".options .primary").click()
    p.wait_for_timeout(350)
    counter = p.locator(".scene strong")
    start = counter.inner_text()
    p.wait_for_timeout(450)
    assert start != counter.inner_text()
    p.locator('[aria-label="Pause / play"]').click()

    def current_frame():
        return p.locator(".motion-mark").evaluate("c=>c.toDataURL()")

    frozen = current_frame()
    p.wait_for_timeout(300)
    assert current_frame() == frozen
    p.locator('[aria-label="Pause / play"]').click()
    p.wait_for_timeout(1800)
    a = current_frame()
    p.wait_for_timeout(500)
    assert a != current_frame()
    p.keyboard.press("Escape")
    p.locator("input[type=file]").set_input_files(
        {
            "name": "test.xml",
            "mimeType": "text/xml",
            "buffer": b'<HealthData><Record type="HKQuantityTypeIdentifierStepCount" startDate="2026-01-03 12:00:00 +0100" value="14000"/></HealthData>',
        }
    )
    expect(p.locator(".records")).to_contain_text("January 2026")
    p.locator(".customize").click()
    expect(p.locator(".choices")).to_contain_text("1 day ·")
    expect(p.locator(".choices")).not_to_contain_text("1 days")
    p.keyboard.press("Escape")
    p.locator("header .lang").click()
    expect(p.locator(".records")).to_contain_text("leden 2026")
    assert not errors, errors
    print("Preview, pause, motion override, singular and translated month passed")
    browser.close()
