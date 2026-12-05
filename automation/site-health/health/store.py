"""History (CSV in the repo, optionally mirrored to a Google Sheet) and alert state."""

from __future__ import annotations

import csv
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# History lives on its own branch (site-health-data) so the 3-hourly saves never
# touch main or start a website build. The workflow checks it out and sets this.
DATA = Path(os.environ.get("HEALTH_DATA_DIR") or ROOT / "data")
HISTORY = DATA / "history.csv"
STATE = DATA / "state.json"

PSI_FIELDS = ("performance", "accessibility", "best_practices", "seo", "lcp_s", "cls", "tbt_ms")

COLUMNS = (
    ["checked_at", "site_id", "url", "up", "status", "response_ms", "error",
     "ssl_days_left", "ssl_expires", "ssl_issuer", "ssl_error"]
    + [f"mobile_{f}" for f in PSI_FIELDS]
    + [f"desktop_{f}" for f in PSI_FIELDS]
    + ["psi_error"]
)


def load_sites(path: Path | None = None) -> list[dict]:
    path = path or ROOT / "sites.json"
    sites = json.loads(path.read_text(encoding="utf-8"))["sites"]
    return [s for s in sites if s.get("active") and s.get("url")]


def all_sites(path: Path | None = None) -> list[dict]:
    path = path or ROOT / "sites.json"
    return json.loads(path.read_text(encoding="utf-8"))["sites"]


def append_rows(rows: list[dict], path: Path = HISTORY) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    new_file = not path.exists() or path.stat().st_size == 0
    with path.open("a", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=COLUMNS, extrasaction="ignore")
        if new_file:
            writer.writeheader()
        for row in rows:
            writer.writerow({k: _cell(row.get(k)) for k in COLUMNS})


def read_rows(path: Path = HISTORY) -> list[dict]:
    if not path.exists():
        return []
    with path.open(newline="", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def load_state(path: Path = STATE) -> dict:
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return {}


def save_state(state: dict, path: Path = STATE) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(state, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def _cell(value):
    if value is None:
        return ""
    if isinstance(value, bool):
        return "yes" if value else "no"
    return value


def mirror_to_sheet(rows: list[dict]) -> str:
    """Append the same rows to a Google Sheet when GOOGLE_SERVICE_ACCOUNT_JSON and
    HEALTH_SHEET_ID are set. Returns a short status line; never raises."""
    creds_json = os.environ.get("GOOGLE_SERVICE_ACCOUNT_JSON", "").strip()
    sheet_id = os.environ.get("HEALTH_SHEET_ID", "").strip()
    if not creds_json or not sheet_id:
        return "Google Sheet: not configured, skipped (CSV history is still saved)."
    try:
        from google.oauth2 import service_account
        from google.auth.transport.requests import AuthorizedSession

        creds = service_account.Credentials.from_service_account_info(
            json.loads(creds_json),
            scopes=["https://www.googleapis.com/auth/spreadsheets"],
        )
        session = AuthorizedSession(creds)
        tab = os.environ.get("HEALTH_SHEET_TAB", "History")
        base = f"https://sheets.googleapis.com/v4/spreadsheets/{sheet_id}/values"
        # Write the header once, when the tab is empty.
        head = session.get(f"{base}/{tab}!A1:A1", timeout=30)
        head.raise_for_status()
        values = []
        if not head.json().get("values"):
            values.append(list(COLUMNS))
        values += [[_cell(r.get(k)) for k in COLUMNS] for r in rows]
        resp = session.post(
            f"{base}/{tab}!A1:append",
            params={"valueInputOption": "USER_ENTERED", "insertDataOption": "INSERT_ROWS"},
            json={"values": values},
            timeout=30,
        )
        resp.raise_for_status()
        return f"Google Sheet: appended {len(rows)} rows."
    except Exception as exc:  # the sheet is a mirror; a failure must not stop the check
        return f"Google Sheet: FAILED ({type(exc).__name__}: {str(exc)[:150]})"
