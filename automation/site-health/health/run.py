"""Entry point.

    python -m health.run check               uptime + SSL for every site, alerts on change
    python -m health.run check --pagespeed   the same plus PageSpeed (mobile and desktop)
    python -m health.run report [--month YYYY-MM] [--send]
"""

from __future__ import annotations

import argparse
import os
import sys
from datetime import date, datetime, timezone

from . import checks, mailer, report, store

SSL_WARN_DAYS = 21          # warn three weeks before a certificate expires
SSL_REPEAT_DAYS = 7         # then remind once a week, not every run


def run_check(with_pagespeed: bool) -> int:
    sites = store.load_sites()
    api_key = os.environ.get("PAGESPEED_API_KEY", "").strip() or None
    now = datetime.now(timezone.utc).replace(microsecond=0)
    rows = []
    for site in sites:
        row = {"checked_at": now.isoformat(), "site_id": site["id"], "url": site["url"]}
        row.update(checks.check_http(site["url"]))
        row.update(checks.check_ssl(site["url"]))
        if with_pagespeed:
            errors = []
            for strategy in ("mobile", "desktop"):
                result = checks.check_pagespeed(site["url"], strategy, api_key)
                if result.get("psi_error"):
                    errors.append(f"{strategy}: {result['psi_error']}")
                for field in store.PSI_FIELDS:
                    row[f"{strategy}_{field}"] = result.get(field)
            row["psi_error"] = "; ".join(errors)
        rows.append(row)
        print(_line(site, row))

    store.append_rows(rows)
    print(store.mirror_to_sheet(rows))

    state = store.load_state()
    alerts = find_alerts(sites, rows, state, now.date())
    store.save_state(state)
    if alerts:
        subject = "Site alert: " + "; ".join(a["short"] for a in alerts)
        body = "\n\n".join(a["text"] for a in alerts)
        body += "\n\nThis email goes only to you. Nothing was sent to any client."
        print(mailer.send(subject[:180], body))
    _step_summary(sites, rows, alerts)
    return 0


def find_alerts(sites, rows, state, today: date) -> list[dict]:
    """Compare this run with the last one. Alert on down, back up, and certificates
    close to expiry. Updates `state` in place."""
    by_id = {s["id"]: s for s in sites}
    alerts = []
    for row in rows:
        site = by_id[row["site_id"]]
        prev = state.setdefault(row["site_id"], {})
        was_up = prev.get("up", True)
        if was_up and not row["up"]:
            prev["down_since"] = row["checked_at"]
            alerts.append({
                "short": f"{site['name']} is DOWN",
                "text": f"{site['name']} ({site['url']}) did not load at {row['checked_at']} UTC.\n"
                        f"Reason: {row['error'] or 'no answer'}.\nCheck it before the client notices.",
            })
        elif not was_up and row["up"]:
            alerts.append({
                "short": f"{site['name']} is back up",
                "text": f"{site['name']} is loading again ({row['checked_at']} UTC). "
                        f"It was down since {prev.get('down_since', 'the previous check')}.",
            })
            prev.pop("down_since", None)
        prev["up"] = bool(row["up"])

        days = row.get("ssl_days_left")
        cert_problem = (days is not None and days <= SSL_WARN_DAYS) or (row["up"] and not row.get("ssl_ok"))
        if cert_problem:
            last = prev.get("ssl_alerted_on")
            if not last or (today - date.fromisoformat(last)).days >= SSL_REPEAT_DAYS:
                prev["ssl_alerted_on"] = today.isoformat()
                if days is not None:
                    what = f"expires in {days} days ({row['ssl_expires']})"
                else:
                    what = f"could not be read: {row.get('ssl_error')}"
                alerts.append({
                    "short": f"{site['name']} certificate {('expires in %d days' % days) if days is not None else 'problem'}",
                    "text": f"The HTTPS certificate for {site['name']} ({site['url']}) {what}.\n"
                            "Most hosts (Vercel, Wix) renew on their own; if this repeats next week, "
                            "check the domain's DNS and the host's domain settings.",
                })
        else:
            prev.pop("ssl_alerted_on", None)
    return alerts


def _line(site, row) -> str:
    up = "UP  " if row["up"] else "DOWN"
    ssl = f"cert {row['ssl_days_left']}d" if row.get("ssl_days_left") is not None else f"cert ? {row.get('ssl_error','')}"
    psi = ""
    if "mobile_performance" in row:
        psi = f" | speed mobile {row.get('mobile_performance')} desktop {row.get('desktop_performance')}"
        if row.get("psi_error"):
            psi += f" ({row['psi_error']})"
    ms = f"{row['response_ms']}ms" if row.get("response_ms") is not None else row.get("error", "")
    return f"{up} {site['name']:<32} {ms:<10} {ssl}{psi}"


def _step_summary(sites, rows, alerts) -> None:
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if not path:
        return
    names = {s["id"]: s["name"] for s in sites}
    lines = ["| Site | Up | Response | Cert days | Mobile speed | Desktop speed |", "|---|---|---|---|---|---|"]
    for r in rows:
        lines.append(
            f"| {names[r['site_id']]} | {'yes' if r['up'] else '**no**'} | {r.get('response_ms') or '-'} ms | "
            f"{r.get('ssl_days_left') if r.get('ssl_days_left') is not None else '-'} | "
            f"{r.get('mobile_performance') if r.get('mobile_performance') is not None else '-'} | "
            f"{r.get('desktop_performance') if r.get('desktop_performance') is not None else '-'} |"
        )
    if alerts:
        lines += ["", "**Alerts:** " + "; ".join(a["short"] for a in alerts)]
    with open(path, "a", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="health")
    sub = parser.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("check")
    c.add_argument("--pagespeed", action="store_true")
    r = sub.add_parser("report")
    r.add_argument("--month", help="YYYY-MM, default: last month")
    r.add_argument("--send", action="store_true", help="email the summary to REPORT_TO")
    args = parser.parse_args(argv)
    if args.cmd == "check":
        return run_check(args.pagespeed)
    return report.run(args.month, args.send)


if __name__ == "__main__":
    sys.exit(main())
