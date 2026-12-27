from playwright.sync_api import sync_playwright
from pathlib import Path
import zipfile

url = Path("Health-Wrapped.html").resolve().as_uri()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=__import__("os").getenv("CHROME"), args=["--no-sandbox"])
    p = b.new_page(viewport={"width": 1360, "height": 935})
    errors = []
    web = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("console", lambda msg: print(msg.text[:240]))
    p.on("request", lambda r: web.append(r.url) if r.url.startswith("http") else None)
    p.set_default_timeout(2200)
    p.context.set_offline(True)
    p.goto(url)
    p.locator("[data-platform=apple]").click()
    p.wait_for_timeout(1400)
    print(errors, p.locator("body").inner_text()[:250])
    p.screenshot(path="/tmp/web.png")
    p.set_viewport_size({"width": 390, "height": 844})
    p.screenshot(path="/tmp/mob.png")
    p.locator(".intro .primary").click()
    p.wait_for_timeout(800)
    p.screenshot(path="/tmp/story.png")
    with p.expect_download() as save:
        p.locator('[aria-label="Save PNG"]').click()
    assert save.value.path().stat().st_size > 10000
    p.keyboard.press("Escape")
    xml = "<HealthData>"
    for source, v in [("Phone", 1234), ("Watch", 670), ("Phone", 809)]:
        xml += f'<Record type="HKQuantityTypeIdentifierStepCount" sourceName="{source}" startDate="2026-01-05 10:00:00 +0100" value="{v}"/>'
    xml += '<ActivitySummary dateComponents="2026-01-05" activeEnergyBurned="476" activeEnergyBurnedGoal="450"/><Record type="HKQuantityTypeIdentifierDistanceWalkingRunning" unit="m" startDate="2026-01-05 10:00:00 +0100" value="2050"/></HealthData>'
    Path("/tmp/test.xml").write_text(xml)
    with zipfile.ZipFile("/tmp/test.zip", "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("apple_health_export/export.xml", xml)
    for ext in ["zip", "xml"]:
        p.locator("input").set_input_files("/tmp/test." + ext)
        p.wait_for_timeout(450)
        print(errors, p.locator("body").inner_text()[:400])
        assert "2,043" in p.locator("body").inner_text()
        assert "2.05" in p.locator("body").inner_text()
        p.locator(".card").first.click()
        p.keyboard.press("Escape")
        p.locator(".demo").click()
    assert not web and not errors
    print("passed")
    p.set_default_timeout(12000)
    p.locator(".lang").click()
    assert "Přehrát příběh" in p.locator("body").inner_text()
    p.locator('[aria-label="Year"]').select_option(label="2025")
    assert "2025" in p.locator(".hero .eyebrow").inner_text()
    p.locator(".lang").click()
    p.locator('[aria-label="Metric"]').select_option(label="Distance")
    p.locator(".import").click()
    p.keyboard.press("Escape")
    block = '<Record type="HKQuantityTypeIdentifierStepCount" sourceName="Phone" startDate="2026-01-05 10:00:00 +0100" value="1"/>'
    with zipfile.ZipFile("/tmp/big.zip", "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(
            "apple_health_export/export.xml", "<HealthData>" + block * 300000 + "</HealthData>"
        )
    p.locator("input").set_input_files("/tmp/big.zip")
    p.get_by_text("300,000", exact=True).first.wait_for()
    assert p.locator(".heat div").count() == 365
    p.reload()
    p.locator("[data-platform=apple]").click()
    assert "300,000" not in p.locator("body").inner_text()
    p.locator("input").set_input_files(
        {"name": "test.xml", "mimeType": "text/xml", "buffer": b"<HealthData>"}
    )
    p.get_by_text("Import failed").wait_for()
    assert not web and not errors
    print("Large ZIP, reset, invalid data and locale passed")
    p.reload()
    p.locator("[data-platform=apple]").click()
    p.locator('[aria-label="Year"]').select_option(label="All time")
    assert len(p.locator(".heat").all()) == 2
    assert p.locator(".card").first.locator(".bars i").count() == 2
    p.locator(".card").first.click()
    assert "365 matched days" in p.locator(".compare").inner_text()
    p.keyboard.press("Escape")
    p.locator(".lang").click()
    assert "Celkem" in p.locator(".hero .eyebrow").inner_text()
    p.locator(".lang").click()
    rows = [
        ("2024-02-29", 350),
        ("2025-01-03", 100),
        ("2025-01-04", 900),
        ("2026-01-03", 150),
        ("2026-01-05", 400),
    ]
    xml = (
        "<HealthData>"
        + "".join(
            f'<Record type="HKQuantityTypeIdentifierStepCount" sourceName="Phone" startDate="{day} 10:00:00 +0100" value="{n}"/>'
            for day, n in rows
        )
        + "</HealthData>"
    )
    p.locator("input").set_input_files(
        {"name": "test.xml", "mimeType": "text/xml", "buffer": xml.encode()}
    )
    p.get_by_text("+50%", exact=True).wait_for()
    assert p.locator(".val").first.inner_text().strip() == "550"
    p.locator(".intro .primary").click()
    p.keyboard.press("ArrowRight")
    p.keyboard.press("ArrowRight")
    print(p.locator(".scene").inner_text())
    assert "150 steps in 2026 versus 100 steps in 2025" in p.locator(".scene").inner_text()
    p.keyboard.press("Escape")
    p.locator('[aria-label="Year"]').select_option(label="All time")
    assert p.locator(".val").first.inner_text().strip() == "1,900"
    assert p.locator(".heat div").count() == 1096
    p.locator(".yearlink").first.click()
    assert p.locator(".val").first.inner_text().strip() == "350"
    assert p.locator(".change b").count() == 0
    assert not web and not errors, errors
    print("Lifetime, sparse matching, leap year and story tests passed")
    p.reload()
    p.locator("[data-platform=apple]").click()
    p.locator(".ranking").wait_for()
    assert p.locator(".rank").count() == 10
    p.locator(".rank").first.click()
    assert p.locator(".dayrow").count() > 3
    p.keyboard.press("Escape")
    p.locator('[aria-label="Rank by"]').select_option(label="Distance")
    assert "km" in p.locator(".rank").first.inner_text()
    p.locator('[aria-label="Previous month"]').click()
    assert p.locator(".dates button").count() == 30
    p.locator(".dates button").first.click()
    assert "2026-11-01" in p.locator("dialog").inner_text()
    p.keyboard.press("Escape")
    p.locator('[aria-label="Year"]').select_option(label="All time")
    p.locator(".equivalents").scroll_into_view_if_needed()
    p.screenshot(path="/tmp/mobile12.png", full_page=True)
    p.set_viewport_size({"width": 1340, "height": 920})
    p.screenshot(path="/tmp/full12.png", full_page=True)
    assert p.locator(".persona").is_visible()
    assert p.locator(".equiv").count() == 5
    assert p.locator(".trophies div").count() > 1

    def upload(rows):
        text = (
            "<HealthData>"
            + "".join(
                f'<Record type="HKQuantityTypeIdentifier{k}" sourceName="Phone" startDate="{d} 10:00:00 +0100" value="{v}"/>'
                for k, d, v in rows
            )
            + "</HealthData>"
        )
        p.locator("input").set_input_files(
            {"name": "test.xml", "mimeType": "text/xml", "buffer": text.encode()}
        )
        p.wait_for_timeout(450)

    upload(
        [
            ("AppleExerciseTime", "2024-02-01", 0),
            ("RestingHeartRate", "2024-02-02", 102),
            ("DistanceWalkingRunning", "2024-02-01", 7177.12),
        ]
        + [
            ("StepCount", "2024-02-" + str(i).zfill(2), 500 if i < 3 else 400 - i)
            for i in range(1, 30)
        ]
    )
    assert p.locator(".dates button").count() == 29
    assert p.locator(".card").count() == 3
    assert "Limited data" in p.locator(".card").last.inner_text()
    assert "1 February" in p.locator(".rank").first.inner_text()
    assert "170.1" in p.locator(".equiv").first.inner_text()
    assert "17.9%" in p.locator(".equiv").nth(2).inner_text()
    p.locator(".hidden summary").click()
    assert "Exercise" in p.locator(".hidden").inner_text()
    upload([("AppleExerciseTime", "2024-02-01", 0)])
    assert p.locator(".card").count() == 0 and "All readings" in p.locator("body").inner_text()
    upload([("RestingHeartRate", "2024-02-02", 102)])
    assert p.locator(".ranking").count() == 0
    p.locator(".intro .primary").click()
    assert "102" not in p.locator(".scene").inner_text()
    assert not web and not errors, errors
    print(
        "v1.2 offline highlights, rankings, calendar, labels, sparse stories and empty state passed"
    )
    p.goto(url)
    p.set_viewport_size({"width": 1360, "height": 940})
    p.wait_for_timeout(1150)
    p.screenshot(path="/tmp/choose.png")
    p.set_viewport_size({"width": 375, "height": 812})
    p.screenshot(path="/tmp/chooseM.png")
    p.locator("[data-platform=google]").click()
    p.wait_for_timeout(1300)
    p.screenshot(path="/tmp/googleM.png")
    assert ".db" in p.locator("input").get_attribute("accept")
    assert "Google Health Connect" in p.locator(".intro").inner_text()
    assert "Active energy" in p.locator(".grid").first.inner_text()
    p.set_viewport_size({"width": 1360, "height": 940})
    p.screenshot(path="/tmp/google.png")
    p.locator(".import").click()
    p.locator("dialog summary").filter(has_text="Health Connect").click()
    assert "health_connect_export.db" in p.locator("dialog").inner_text()
    p.keyboard.press("Escape")
    p.locator("[aria-label=Year]").select_option(label="All time")
    p.locator(".intro .primary").click()
    p.keyboard.press("ArrowRight")
    assert p.locator(".gstory").is_visible()
    assert "DEMO" in p.locator(".tools").inner_text()
    with p.expect_download() as save:
        p.locator('[aria-label="Save PNG"]').click()
    assert save.value.path().stat().st_size > 10000
    p.keyboard.press("Escape")
    p.locator(".rank").first.click()
    assert p.locator(".dayrow").count() > 3
    p.keyboard.press("Escape")
    p.locator(".lang").click()
    p.locator(".brand").click()
    assert "Vyber" in p.locator(".choice").inner_text()
    p.locator("[data-platform=apple]").click()
    p.locator(".lang").click()
    p.locator("input").set_input_files(
        {
            "name": "test.xml",
            "mimeType": "text/xml",
            "buffer": b'<HealthData><Record type="HKQuantityTypeIdentifierStepCount" sourceName="Phone" startDate="2026-01-05 10:00:00 +0100" value="87654321"/></HealthData>',
        }
    )
    p.get_by_text("87,654,321", exact=True).first.wait_for()
    p.locator(".brand").click()
    p.locator(".leave").click()
    p.locator("[data-platform=google]").click()
    assert "87,654,321" not in p.locator("body").inner_text()
    assert not web and not errors, errors
    print("Picker, demo, PNG, switching and privacy tests passed")
    import sqlite3, json, tempfile
    import datetime as dt

    p.goto(url)
    p.locator("[data-platform=google]").click()
    tmp = tempfile.TemporaryDirectory()
    folder = Path(tmp.name)
    path = folder / "health_connect_export.db"
    con = sqlite3.connect(path)
    con.executescript("""
 CREATE TABLE steps_record_table(start_time,start_zone_offset,app_info_id,count);
 CREATE TABLE distance_record_table(start_time,start_zone_offset,app_info_id,distance);
 CREATE TABLE active_calories_burned_record_table(start_time,start_zone_offset,app_info_id,energy);
 CREATE TABLE heart_rate_record_table(row_id,start_zone_offset,app_info_id);
 CREATE TABLE heart_rate_record_series_table(parent_key,epoch_millis,beats_per_minute);
 CREATE TABLE resting_heart_rate_record_table(time,zone_offset,app_info_id,beats_per_minute);
 CREATE TABLE sleep_session_record_table(start_time,end_time,end_zone_offset,app_info_id);
 CREATE TABLE exercise_session_record_table(start_time,end_time,start_zone_offset,app_info_id);
 """)
    ts = int(dt.datetime.fromisoformat("2025-12-31T23:45:00+00:00").timestamp() * 1000)
    con.executemany(
        "INSERT INTO steps_record_table VALUES(?,?,?,?)",
        [(ts, 3600, 1, 3456), (ts, 3600, 1, 2000), (ts, 3600, 2, 3456)],
    )
    con.execute("insert into distance_record_table values(?,3600,1,5040)", (ts,))
    con.execute("insert into active_calories_burned_record_table values(?,3600,1,289000)", (ts,))
    con.executescript(f"""
 INSERT INTO heart_rate_record_table VALUES(1,3600,1);
 INSERT INTO heart_rate_record_series_table VALUES(1,{ts},73),(1,{ts},77);
 INSERT INTO resting_heart_rate_record_table VALUES({ts},3600,1,61);
 INSERT INTO sleep_session_record_table VALUES({ts-28800000},{ts},3600,1);
 INSERT INTO exercise_session_record_table VALUES({ts},{ts+1800000},3600,1);
 """)
    con.commit()
    con.close()
    archive = folder / "Health Connect.zip"
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
        z.write(path, path.name)
    for f in [path, archive]:
        p.locator("input").set_input_files(f)
        p.wait_for_timeout(650)
        print(errors, p.locator("body").inner_text()[:460])
        assert "5,456" in p.locator(".val").first.inner_text()
        assert "2026" in p.locator(".eyebrow").first.inner_text()
        assert "Multiple sources" in p.locator("body").inner_text()
        assert [i.strip() for i in p.locator(".val").all_inner_texts()] == [
            "5,456",
            "5.04 km",
            "289 kcal",
            "1",
            "30 min",
            "8 h",
            "75 bpm",
            "61 bpm",
        ]
        p.locator(".demo").click()
    entry = dict(
        startTime="2025-12-31T23:45:00Z",
        startZoneOffset="+01:00",
        metadata={"dataOriginPackage": "test.app"},
    )
    nd = folder / "steps.ndjson"
    nd.write_text(json.dumps(dict(**entry, recordType="StepsRecord", count=31337)))
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
        z.write(nd, nd.name)
        z.writestr(
            "distance.ndjson",
            json.dumps(dict(**entry, recordType="DistanceRecord", meters=5560)) + "\n",
        )
        z.writestr(
            "active_calories.ndjson",
            json.dumps(dict(**entry, recordType="ActiveCaloriesBurnedRecord", kilocalories=244)),
        )
    for f in [nd, archive]:
        p.locator("input").set_input_files(f)
        p.get_by_text("31,337", exact=True).first.wait_for()
        assert "2026" in p.locator(".eyebrow").first.inner_text()
        if f == archive:
            assert (
                "5.56 km" in p.locator(".grid").first.inner_text()
                and "244 kcal" in p.locator(".grid").first.inner_text()
            )
        p.locator(".demo").click()
    p.locator("input").set_input_files(
        {"name": "test.db", "mimeType": "application/octet-stream", "buffer": b"not a database"}
    )
    p.get_by_text("HC-format").wait_for()
    assert not web and not errors, (errors, web)
    print(
        "Android imports, offsets, multiple sources, units, invalid input and offline checks passed"
    )

    # Mi Fitness fixtures contain synthetic values only.
    import csv, io, datetime as dt, json, tempfile

    tmp_mi = tempfile.TemporaryDirectory()
    out = Path(tmp_mi.name)
    day = int(dt.datetime(2026, 1, 1, tzinfo=dt.timezone.utc).timestamp())

    def make_csv(name, extra, rows):
        f = out / name
        with f.open("w", encoding="utf-8-sig", newline="") as stream:
            writer = csv.writer(stream)
            writer.writerow(["Uid", "Sid", "Key", "Time", "Value", "UpdateTime"] + extra)
            for uid, sid, key, time, value, *other in rows:
                writer.writerow([uid, sid, key, time, json.dumps(value), time] + other)
        return f

    samples = make_csv(
        "20260101_1_MiFitness_hlth_center_fitness_data.csv",
        [],
        [
            (1, 1, "steps", day + 600, dict(steps=3000, distance=2000, calories=44, timezone=0)),
            (1, 1, "steps", day + 1200, dict(steps=500, distance=400, calories=20, timezone=0)),
            (1, 1, "calories", day + 1200, dict(calories=125, timezone=0)),
            (1, 1, "heart_rate", day, dict(bpm=70, timezone=0)),
            (1, 1, "heart_rate", day + 12, dict(bpm=80, timezone=0)),
            (1, 1, "resting_heart_rate", day, dict(bpm=58, date_time=day)),
            (
                1,
                1,
                "sleep",
                day - 27700,
                dict(bedtime=day - 27700, wake_up_time=day + 1100, timezone=0),
            ),
            (1, 1, "steps", day + 86000, dict(steps=325, timezone=4)),
        ],
    )
    daily = make_csv(
        "aggregated_fitness_data.csv",
        ["Tag"],
        [
            (1, 1, "steps", day, dict(steps=4500, distance=2530), "daily_report"),
            (1, 2, "steps", day, dict(steps=4200, distance=2200), "daily_report"),
            (1, 1, "steps", day, dict(steps=88000), "weekly_report"),
        ],
    )
    sport = make_csv(
        "sport_record.csv",
        ["Category"],
        [
            (
                1,
                1,
                "walking",
                day,
                dict(start_time=day, duration=1200, steps=300, distance=250, timezone=0),
                "walking",
            )
        ],
    )
    mix = out / "renamed.zip"
    with zipfile.ZipFile(mix, "w", zipfile.ZIP_DEFLATED) as z:
        for f in [samples, daily, sport]:
            z.write(f, "nested/" + f.name)
        z.writestr("metadata.csv", "Uid,Sid,Name\n1,2,Watch")
    p.goto(url)
    p.set_default_timeout(4500)
    for files in [mix, [samples, daily, sport]]:
        p.locator("input").set_input_files(files)
        p.get_by_text("4,825", exact=True).first.wait_for()
        assert "Mi Fitness" in p.locator(".intro").inner_text()
        assert p.locator(".google").count() == 1
        values = [e.strip() for e in p.locator(".val").all_inner_texts()]
        print("Mi Fitness", values)
        assert values == ["4,825", "2.53 km", "125 kcal", "1", "20 min", "8 h", "75 bpm", "58 bpm"]
        assert "Multiple sources" in p.locator("body").inner_text()
        p.locator(".demo").click()
    p.locator("input").set_input_files(samples)
    p.get_by_text("3,825", exact=True).first.wait_for()
    assert "2.4 km" in p.locator(".grid").first.inner_text()
    apple = b'<HealthData><Record type="HKQuantityTypeIdentifierStepCount" sourceName="Phone" startDate="2026-01-05 10:00:00 +0100" value="3124"/></HealthData>'
    p.locator("input").set_input_files(
        dict(name="renamed.txt", mimeType="text/plain", buffer=apple)
    )
    p.get_by_text("3,124", exact=True).first.wait_for()
    assert p.locator(".google").count() == 0
    p.locator("input").set_input_files(mix)
    p.get_by_text("4,825", exact=True).first.wait_for()
    with zipfile.ZipFile(mix, "a") as z:
        z.writestr("export.xml", apple)
    p.locator("input").set_input_files(mix)
    p.get_by_text("mixed", exact=True).wait_for()
    p.keyboard.press("Escape")
    assert "4,825" in p.locator(".val").first.inner_text()
    assert not web and not errors, (errors, web)
    print("Mi Fitness ZIP, CSV, daily precedence, cross-platform and mixed archive tests passed")
