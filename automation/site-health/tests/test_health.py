import json
from datetime import date
from pathlib import Path

import pytest

from health import checks, report, run, store


SITES = [{"id": "a", "name": "Site A", "url": "https://a.example/", "active": True}]


def row(ts, up=True, ms=300, mobile=80, desktop=95, days=60, err=""):
    return {
        "checked_at": ts, "site_id": "a", "url": "https://a.example/",
        "up": up, "status": 200 if up else 0, "response_ms": ms if up else None, "error": err,
        "ssl_ok": True, "ssl_days_left": days, "ssl_expires": "2027-02-01", "ssl_issuer": "Let's Encrypt",
        "mobile_performance": mobile, "desktop_performance": desktop, "mobile_seo": 100,
        "mobile_accessibility": 92, "desktop_seo": 100, "mobile_lcp_s": 2.4, "mobile_cls": 0.01,
    }


def test_parse_pagespeed():
    data = {"lighthouseResult": {
        "categories": {"performance": {"score": 0.87}, "seo": {"score": 1}, "accessibility": {"score": None}},
        "audits": {"largest-contentful-paint": {"numericValue": 2456.7}, "cumulative-layout-shift": {"numericValue": 0.0123}},
    }}
    out = checks.parse_pagespeed(data)
    assert out["performance"] == 87 and out["seo"] == 100 and out["accessibility"] is None
    assert out["lcp_s"] == 2.46 and out["cls"] == 0.012


def test_alerts_down_then_recover_once():
    state = {}
    a = run.find_alerts(SITES, [{**row("2026-11-01T00:00:00+00:00", up=False, err="Timeout"), "ssl_ok": False, "ssl_days_left": None}], state, date(2026, 11, 1))
    assert [x["short"] for x in a] == ["Site A is DOWN"]  # no cert alert while the site is down
    again = run.find_alerts(SITES, [{**row("2026-11-01T03:00:00+00:00", up=False), "ssl_days_left": None, "ssl_ok": False}], state, date(2026, 11, 1))
    assert again == []  # no repeat while still down
    back = run.find_alerts(SITES, [row("2026-11-01T06:00:00+00:00")], state, date(2026, 11, 1))
    assert [x["short"] for x in back] == ["Site A is back up"]


def test_ssl_alert_weekly_not_every_run():
    state = {}
    first = run.find_alerts(SITES, [row("t", days=10)], state, date(2026, 11, 1))
    assert len(first) == 1 and "10 days" in first[0]["short"]
    assert run.find_alerts(SITES, [row("t", days=10)], state, date(2026, 11, 3)) == []
    assert len(run.find_alerts(SITES, [row("t", days=3)], state, date(2026, 11, 8))) == 1


def test_csv_roundtrip_and_report(tmp_path, monkeypatch):
    hist = tmp_path / "history.csv"
    rows = [row(f"2026-11-{d:02d}T{h:02d}:17:00+00:00", mobile=70 + d % 20) for d in range(1, 31) for h in (0, 12)]
    rows[10] = row("2026-11-06T00:17:00+00:00", up=False, err="HTTP 502")
    rows += [row("2026-12-01T00:17:00+00:00")]  # next month, must be ignored
    store.append_rows(rows, hist)
    back = store.read_rows(hist)
    first, nxt = report.month_bounds("2026-11")
    s = report.summarise(SITES[0], back, first, nxt)
    assert s["checks"] == 60
    assert s["uptime"] == round(100 * 59 / 60, 2)
    assert len(s["incidents"]) == 1 and s["incidents"][0]["hours"] == 12.0
    page = report.client_page(s)
    assert "Site A" in page and "November 2026" in page and "HTTP 502" in page
    text, body = report.overview_email([s], "November 2026", [{"name": "Mr Eggy"}])
    assert "1 outage" in text and "Mr Eggy" in text


def test_month_bounds_december():
    assert report.month_bounds("2026-12") == (date(2026, 12, 1), date(2027, 1, 1))


def test_mailer_refuses_several_recipients(monkeypatch):
    from health import mailer
    monkeypatch.setenv("REPORT_TO", "a@x.com, b@y.com")
    monkeypatch.setenv("SMTP_USER", "u")
    monkeypatch.setenv("SMTP_PASSWORD", "p")
    assert "one address" in mailer.send("s", "t")


def test_sites_file_has_no_contact_details():
    raw = (store.ROOT / "sites.json").read_text()
    assert "@" not in raw  # nothing here can be used to email a client
