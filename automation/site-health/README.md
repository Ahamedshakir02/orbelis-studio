# Client site health

Not part of the website: nothing here is built or deployed by Vercel.

Checks every live client site and tells you before the client notices:

- **Online**: loads the home page every 3 hours (one retry, so a single blip isn't counted).
- **Security certificate**: days until the HTTPS certificate expires.
- **Speed and quality**: Google PageSpeed (phone and desktop) once a day: speed, SEO, accessibility, good practice, plus load time and layout shift.

What it sends, and to whom:

| When | What | To |
|---|---|---|
| Right away | A site goes down, comes back, or its certificate has 21 days or less (reminded weekly) | You only (`REPORT_TO`) |
| 1st of the month, 08:00 IST | Overview email with one A4 PDF per client attached | You only |

Nothing here can email or message a client. `REPORT_TO` must be a single address, and `sites.json` holds no contact details (a test enforces it). You read each PDF and forward it yourself.

## Files

```
automation/site-health/
  sites.json              the sites to check (set "active": false to pause one)
  health/checks.py        uptime, certificate and PageSpeed checks
  health/run.py           runs the checks, saves history, sends alerts
  health/report.py        monthly one-page report per site + overview email
  health/store.py         history CSV, alert state, optional Google Sheet mirror
  health/mailer.py        email to REPORT_TO only
.github/workflows/site-health.yml   the schedule
```

History (`history.csv`, `state.json`) and the monthly PDFs (`reports/YYYY-MM/`) are saved on a separate branch, **`site-health-data`**, which the workflow creates on its first run. That branch has its own `vercel.json` with deployments turned off, so the checks never commit to `main` and never start a website build. The PDFs are also kept for 90 days as a download on each report run.

## Setup (about 15 minutes)

1. **PageSpeed key** (free). Google Cloud Console → create or pick a project → *APIs & Services → Library* → enable **PageSpeed Insights API** → *Credentials → Create credentials → API key*. Restrict the key to the PageSpeed Insights API. Without a key Google's shared quota is usually used up and every speed check fails with "Quota exceeded".
2. **Gmail app password** for the account that sends the emails (e.g. orbelisstudio@gmail.com): Google Account → *Security* → turn on 2-Step Verification → *App passwords* → create one called "site health". Copy the 16 letters.
3. **Add the secrets** in GitHub: orbelis-studio repo → *Settings → Secrets and variables → Actions → New repository secret*:

   | Name | Value |
   |---|---|
   | `PAGESPEED_API_KEY` | the key from step 1 |
   | `SMTP_USER` | the Gmail address that sends |
   | `SMTP_PASSWORD` | the app password from step 2 |
   | `REPORT_TO` | your own email address (one address) |

4. **First run**: repo → *Actions → Client site health → Run workflow → check-with-pagespeed*. The run summary shows a table of every site.

### Optional: Google Sheet

The history is always saved in `history.csv` on the `site-health-data` branch. To also see it in a Google Sheet:

1. Google Cloud Console (same project) → enable **Google Sheets API** → *Credentials → Create credentials → Service account* → open it → *Keys → Add key → JSON*. A file downloads.
2. Make a Google Sheet with a tab named `History`, and share it (Editor) with the service account's email (ends in `iam.gserviceaccount.com`).
3. Add secrets `GOOGLE_SERVICE_ACCOUNT_JSON` (paste the whole JSON file) and `HEALTH_SHEET_ID` (the long id in the sheet's URL, between `/d/` and `/edit`).

## Run it yourself

```bash
cd automation/site-health
pip install -r requirements.txt
python -m health.run check --pagespeed     # needs PAGESPEED_API_KEY in the environment for speed
python -m health.run report --month 2026-12   # writes data/reports/2026-12/*.pdf (needs Chrome for PDF, else HTML)
python -m pytest -q
```

## Limits, honestly

- Checking every 3 hours means an outage shorter than that can be missed, and an outage's length is shown as "back within N hours" (an upper bound). For minute-by-minute monitoring add a free UptimeRobot monitor; this tool is the monthly proof of work.
- PageSpeed scores move a few points between runs. The report shows the latest run and the month's trend.
- GitHub's scheduled runs can start some minutes late.
