"""Monthly one-page report per site (clean enough to hand to a client) plus an
internal overview email for the owner."""

from __future__ import annotations

import html
import shutil
import statistics
import subprocess
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from . import mailer, store

REPORTS = store.DATA / "reports"
CHECK_INTERVAL_HOURS = 3   # keep in step with the cron in .github/workflows/site-health.yml


# ---------------------------------------------------------------- numbers

def month_bounds(month: str | None) -> tuple[date, date]:
    if month:
        first = datetime.strptime(month, "%Y-%m").date().replace(day=1)
    else:
        first = (date.today().replace(day=1) - timedelta(days=1)).replace(day=1)
    nxt = (first.replace(day=28) + timedelta(days=4)).replace(day=1)
    return first, nxt


def summarise(site: dict, rows: list[dict], first: date, nxt: date) -> dict:
    mine = [r for r in rows if r["site_id"] == site["id"] and first <= _day(r) < nxt]
    mine.sort(key=lambda r: r["checked_at"])
    total = len(mine)
    up_rows = [r for r in mine if r["up"] == "yes"]
    uptime = round(100 * len(up_rows) / total, 2) if total else None
    times = [int(r["response_ms"]) for r in up_rows if r["response_ms"]]
    psi_rows = [r for r in mine if r.get("mobile_performance")]

    last = mine[-1] if mine else {}
    latest_psi = psi_rows[-1] if psi_rows else {}
    first_psi = psi_rows[0] if psi_rows else {}
    return {
        "site": site,
        "month": first,
        "checks": total,
        "uptime": uptime,
        "incidents": incidents(mine),
        "median_ms": round(statistics.median(times)) if times else None,
        "ssl_expires": last.get("ssl_expires", ""),
        "ssl_days_left": _int(last.get("ssl_days_left")),
        "ssl_issuer": last.get("ssl_issuer", ""),
        "ssl_ok": bool(last.get("ssl_expires")),
        "mobile": {f: _num(latest_psi.get(f"mobile_{f}")) for f in store.PSI_FIELDS},
        "desktop": {f: _num(latest_psi.get(f"desktop_{f}")) for f in store.PSI_FIELDS},
        "mobile_start": _num(first_psi.get("mobile_performance")),
        "speed_trend": [_num(r.get("mobile_performance")) for r in psi_rows],
        "psi_runs": len(psi_rows),
    }


def incidents(rows: list[dict]) -> list[dict]:
    """Group consecutive failed checks into outages. Duration is between the first
    failed check and the first check that passed again, so it is an upper bound."""
    out, current = [], None
    for r in rows:
        if r["up"] != "yes":
            if current is None:
                current = {"start": r["checked_at"], "end": None, "reason": r.get("error", "")}
        elif current is not None:
            current["end"] = r["checked_at"]
            out.append(current)
            current = None
    if current is not None:
        out.append(current)
    for inc in out:
        if inc["end"]:
            delta = datetime.fromisoformat(inc["end"]) - datetime.fromisoformat(inc["start"])
            inc["hours"] = round(delta.total_seconds() / 3600, 1)
        else:
            inc["hours"] = None
    return out


def notes(s: dict) -> list[str]:
    """Plain-words findings for the client page. Only things the data supports."""
    out = []
    if s["checks"] == 0:
        return ["No checks were recorded for this month."]
    if not s["incidents"]:
        out.append("The site answered every check this month.")
    else:
        n = len(s["incidents"])
        out.append(f"The site failed to load {n} time{'s' if n > 1 else ''}; details are listed below.")
    d = s["ssl_days_left"]
    if d is not None:
        if d <= 21:
            out.append(f"The security certificate expires in {d} days. We are following up on renewal.")
        else:
            out.append("The security certificate (the padlock in the browser) is valid and renews automatically.")
    m = s["mobile"]["performance"]
    if m is not None:
        if m >= 90:
            out.append("Speed on phones is in Google's 'good' range.")
        elif m >= 50:
            out.append("Speed on phones is in Google's 'needs improvement' range; images and scripts are the usual causes.")
        else:
            out.append("Speed on phones is in Google's 'poor' range. This affects visitors and search ranking, and is worth fixing.")
        if s["mobile_start"] is not None and s["psi_runs"] > 1:
            change = m - s["mobile_start"]
            if abs(change) >= 5:
                out.append(f"Phone speed score {'rose' if change > 0 else 'fell'} by {abs(change)} points over the month.")
    seo = s["mobile"]["seo"]
    if seo is not None and seo < 90:
        out.append("Google's search checklist found basic issues (titles, descriptions or links) that are quick to fix.")
    acc = s["mobile"]["accessibility"]
    if acc is not None and acc < 90:
        out.append("Some parts are hard to use for people with poor eyesight (contrast or labels).")
    return out


# ---------------------------------------------------------------- html

def _band(score):
    if score is None:
        return "na"
    return "good" if score >= 90 else "ok" if score >= 50 else "bad"


def _fmt(v, suffix=""):
    return "–" if v is None else f"{v:g}{suffix}" if isinstance(v, float) else f"{v}{suffix}"


CSS = """
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Inter, system-ui, -apple-system, Segoe UI, sans-serif; color: #08090c; background: #fff;
       -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { width: 210mm; min-height: 297mm; padding: 16mm 16mm 12mm; display: flex; flex-direction: column; }
header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 1px solid #e3e5ea; padding-bottom: 7mm; }
.kicker { font-size: 9pt; letter-spacing: .08em; text-transform: uppercase; color: #6b7080; font-weight: 600; }
h1 { font-size: 23pt; margin: 2mm 0 1mm; letter-spacing: -0.02em; line-height: 1.1; }
.url { font-size: 10pt; color: #6b7080; }
.brand { text-align: right; font-size: 9pt; color: #6b7080; }
.brand b { display: block; font-size: 15pt; color: #08090c; letter-spacing: -0.02em; }
.brand b i { color: #e8a33d; font-style: normal; }
.tiles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4mm; margin: 8mm 0 6mm; }
.tile { border: 1px solid #e3e5ea; border-radius: 3mm; padding: 4.5mm; }
.tile .label { font-size: 8.5pt; color: #6b7080; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; }
.tile .value { font-size: 22pt; font-weight: 700; letter-spacing: -0.02em; margin: 2mm 0 1mm; }
.tile .sub { font-size: 8.5pt; color: #6b7080; line-height: 1.4; }
.good { color: #0f7b4c; } .ok { color: #b26a00; } .bad { color: #c0262d; } .na { color: #9aa0ad; }
h2 { font-size: 11pt; margin: 6mm 0 3mm; letter-spacing: -0.01em; }
ul.notes { margin: 0; padding-left: 5mm; font-size: 10pt; line-height: 1.55; }
table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
th { text-align: left; color: #6b7080; font-weight: 600; font-size: 8.5pt; text-transform: uppercase; letter-spacing: .05em; padding: 2mm 0; border-bottom: 1px solid #e3e5ea; }
td { padding: 2.2mm 0; border-bottom: 1px solid #f0f1f4; }
td.n { text-align: right; font-variant-numeric: tabular-nums; }
.score { display: inline-block; min-width: 9mm; text-align: center; font-weight: 700; }
.bars { display: flex; align-items: flex-end; gap: 1.2mm; height: 16mm; margin-top: 2mm; }
.bars span { flex: 1; background: #e8a33d; border-radius: .6mm .6mm 0 0; min-height: .6mm; }
.empty { color: #6b7080; font-size: 10pt; }
footer { margin-top: auto; padding-top: 5mm; border-top: 1px solid #e3e5ea; font-size: 8pt; color: #6b7080; line-height: 1.5;
         display: flex; justify-content: space-between; gap: 8mm; }
"""


def client_page(s: dict) -> str:
    site, e = s["site"], html.escape
    month = s["month"].strftime("%B %Y")
    m, d = s["mobile"], s["desktop"]
    up = s["uptime"]
    up_cls = "na" if up is None else "good" if up >= 99.5 else "ok" if up >= 98 else "bad"
    ssl_cls = "na" if s["ssl_days_left"] is None else "good" if s["ssl_days_left"] > 21 else "bad"
    ssl_value = ("–" if s["checks"] == 0 else
                 "Valid" if s["ssl_ok"] and (s["ssl_days_left"] or 0) > 0 else "Check")
    ssl_sub = (f"Until {_pretty(s['ssl_expires'])}" + (f" · {e(s['ssl_issuer'])}" if s["ssl_issuer"] else "")
               if s["ssl_expires"] else ("No data yet" if s["checks"] == 0 else "Could not be read"))

    tiles = f"""
    <div class="tiles">
      <div class="tile"><div class="label">Online</div>
        <div class="value {up_cls}">{_fmt(up, '%') if up is not None else '–'}</div>
        <div class="sub">{s['checks']} checks, every {CHECK_INTERVAL_HOURS} hours</div></div>
      <div class="tile"><div class="label">Security</div>
        <div class="value {ssl_cls}">{ssl_value}</div>
        <div class="sub">{ssl_sub}</div></div>
      <div class="tile"><div class="label">Phone speed</div>
        <div class="value {_band(m['performance'])}">{_fmt(m['performance'])}</div>
        <div class="sub">Google score out of 100</div></div>
      <div class="tile"><div class="label">Desktop speed</div>
        <div class="value {_band(d['performance'])}">{_fmt(d['performance'])}</div>
        <div class="sub">Google score out of 100</div></div>
    </div>"""

    note_items = "".join(f"<li>{e(n)}</li>" for n in notes(s))

    def row(label, key, fmt=lambda v: _fmt(v)):
        return (f"<tr><td>{label}</td><td class='n'><span class='score {_band(m[key]) if key in ('performance','accessibility','best_practices','seo') else ''}'>{fmt(m[key])}</span></td>"
                f"<td class='n'><span class='score {_band(d[key]) if key in ('performance','accessibility','best_practices','seo') else ''}'>{fmt(d[key])}</span></td></tr>")

    scores = f"""
    <table>
      <tr><th>Google check</th><th class='n' style='text-align:right'>Phone</th><th class='n' style='text-align:right'>Desktop</th></tr>
      {row('Speed', 'performance')}
      {row('Search basics (SEO)', 'seo')}
      {row('Easy to use for everyone', 'accessibility')}
      {row('Good practice and safety', 'best_practices')}
      {row('Main content shows in', 'lcp_s', lambda v: _fmt(v, ' s'))}
      {row('Layout stays still (lower is better)', 'cls')}
    </table>"""

    trend = [v for v in s["speed_trend"] if v is not None]
    bars = ""
    if len(trend) >= 2:
        bars = "<h2>Phone speed through the month</h2><div class='bars'>" + "".join(
            f"<span style='height:{max(v, 2)}%' title='{v}'></span>" for v in trend) + "</div>"

    tz = site.get("timezone", "UTC")
    tz_label = {"Asia/Kolkata": "India time", "Asia/Dubai": "UAE time"}.get(tz, tz)
    if s["incidents"]:
        inc_rows = "".join(
            f"<tr><td>{_pretty_time(i['start'], tz)}</td><td>{e(i['reason'] or 'No answer')}</td>"
            f"<td class='n'>{'under ' + _fmt(i['hours']) + ' h' if i['hours'] is not None else 'still down at month end'}</td></tr>"
            for i in s["incidents"])
        inc = f"<table><tr><th>When ({tz_label})</th><th>What we saw</th><th style='text-align:right'>Back within</th></tr>{inc_rows}</table>"
    else:
        inc = "<p class='empty'>No downtime recorded.</p>"

    resp = f"Typical response time: {s['median_ms']} ms. " if s["median_ms"] else ""
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<title>{e(site['name'])} · website health · {month}</title><style>{CSS}</style></head><body><div class="page">
<header><div><div class="kicker">Website health report · {month}</div><h1>{e(site['name'])}</h1>
<div class="url">{e(site['url'])}</div></div>
<div class="brand"><b>Orbelis<i>.</i></b>Website care</div></header>
{tiles}
<h2>This month in short</h2><ul class="notes">{note_items}</ul>
<h2>Google's checks (latest run)</h2>{scores}
{bars}
<h2>Downtime</h2>{inc}
<footer><div>{resp}We check that the site loads, that its security certificate is valid, and run Google's PageSpeed test every day.
Scores move a little from run to run; we watch the trend, not a single number.</div>
<div style="text-align:right;white-space:nowrap">Orbelis<br>orbelisstudio@gmail.com</div></footer>
</div></body></html>"""


def overview_email(summaries: list[dict], month: str, skipped: list[dict]) -> tuple[str, str]:
    lines = [f"Client site health, {month}", ""]
    rows_html = []
    for s in summaries:
        m, d = s["mobile"], s["desktop"]
        flag = []
        if s["incidents"]:
            flag.append(f"{len(s['incidents'])} outage(s)")
        if s["ssl_days_left"] is not None and s["ssl_days_left"] <= 30:
            flag.append(f"cert {s['ssl_days_left']}d")
        if m["performance"] is not None and m["performance"] < 50:
            flag.append("slow on phones")
        status = ", ".join(flag) or "all good"
        lines.append(f"- {s['site']['name']}: online {_fmt(s['uptime'], '%')}, speed phone {_fmt(m['performance'])} / "
                     f"desktop {_fmt(d['performance'])}, cert until {s['ssl_expires'] or '?'} -> {status}")
        rows_html.append(
            f"<tr><td style='padding:6px 12px 6px 0'><b>{html.escape(s['site']['name'])}</b></td>"
            f"<td style='padding:6px 12px'>{_fmt(s['uptime'], '%')}</td>"
            f"<td style='padding:6px 12px'>{_fmt(m['performance'])} / {_fmt(d['performance'])}</td>"
            f"<td style='padding:6px 12px'>{s['ssl_expires'] or '?'}</td>"
            f"<td style='padding:6px 0 6px 12px'>{html.escape(status)}</td></tr>")
    if skipped:
        lines += ["", "Not checked (no live URL in sites.json): " + ", ".join(x["name"] for x in skipped)]
    lines += ["", "Each client's one-page PDF is attached. Read it before forwarding; nothing was sent to any client."]
    text = "\n".join(lines)
    body = (f"<div style='font-family:Inter,Arial,sans-serif;color:#08090c'><h2 style='margin:0 0 12px'>Client site health, {month}</h2>"
            "<table style='border-collapse:collapse;font-size:14px'><tr style='color:#6b7080;text-align:left'>"
            "<th style='padding:6px 12px 6px 0'>Site</th><th style='padding:6px 12px'>Online</th>"
            "<th style='padding:6px 12px'>Speed phone / desktop</th><th style='padding:6px 12px'>Cert until</th>"
            "<th style='padding:6px 0 6px 12px'>Status</th></tr>" + "".join(rows_html) + "</table>")
    if skipped:
        body += "<p style='color:#6b7080'>Not checked (no live URL in sites.json): " + html.escape(", ".join(x["name"] for x in skipped)) + "</p>"
    body += "<p style='color:#6b7080'>Each client's one-page PDF is attached. Read it before forwarding; nothing was sent to any client.</p></div>"
    return text, body


# ---------------------------------------------------------------- output

def to_pdf(html_path: Path) -> Path | None:
    chrome = next((c for c in ("google-chrome", "chromium", "chromium-browser") if shutil.which(c)), None)
    if not chrome:
        return None
    pdf = html_path.with_suffix(".pdf")
    try:
        subprocess.run(
            [chrome, "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
             f"--print-to-pdf={pdf}", html_path.resolve().as_uri()],
            check=True, capture_output=True, timeout=120,
        )
        return pdf if pdf.exists() else None
    except (subprocess.SubprocessError, OSError):
        return None


def run(month: str | None, send: bool) -> int:
    first, nxt = month_bounds(month)
    label = first.strftime("%B %Y")
    rows = store.read_rows()
    sites = store.load_sites()
    skipped = [s for s in store.all_sites() if not (s.get("active") and s.get("url"))]
    outdir = REPORTS / first.strftime("%Y-%m")
    outdir.mkdir(parents=True, exist_ok=True)

    summaries, files = [], []
    for site in sites:
        s = summarise(site, rows, first, nxt)
        summaries.append(s)
        page = outdir / f"{site['id']}.html"
        page.write_text(client_page(s), encoding="utf-8")
        pdf = to_pdf(page)
        files.append(pdf or page)
        print(f"{site['name']}: {s['checks']} checks, online {s['uptime']}% -> {(pdf or page).name}")

    text, body = overview_email(summaries, label, skipped)
    (outdir / "overview.txt").write_text(text + "\n", encoding="utf-8")
    print(text)
    if send:
        print(mailer.send(f"Client site health · {label}", text, body, files))
    return 0


def _day(r) -> date:
    return datetime.fromisoformat(r["checked_at"]).date()


def _int(v):
    try:
        return int(v)
    except (TypeError, ValueError):
        return None


def _num(v):
    if v in (None, ""):
        return None
    f = float(v)
    return int(f) if f.is_integer() else f


def _pretty(iso: str) -> str:
    return datetime.fromisoformat(iso).strftime("%-d %b %Y") if iso else ""


def _pretty_time(iso: str, tz: str = "UTC") -> str:
    return datetime.fromisoformat(iso).astimezone(ZoneInfo(tz)).strftime("%-d %b, %H:%M")
