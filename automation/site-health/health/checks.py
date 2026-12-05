"""The three checks: is the site up, when does its certificate expire, how fast is it."""

from __future__ import annotations

import socket
import ssl
import time
from datetime import datetime, timezone
from urllib.parse import urlparse

import requests

USER_AGENT = "OrbelisSiteHealth/1.0 (+site maintenance check)"
PSI_ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed"
PSI_CATEGORIES = ("performance", "accessibility", "best-practices", "seo")


def check_http(url: str, timeout: float = 20.0, retries: int = 1) -> dict:
    """GET the page. A site counts as up when it answers 2xx/3xx and the final page is 2xx.

    One retry after a short pause, so a single dropped packet doesn't count as downtime.
    """
    last_error = ""
    for attempt in range(retries + 1):
        start = time.monotonic()
        try:
            resp = requests.get(
                url,
                timeout=timeout,
                allow_redirects=True,
                headers={"User-Agent": USER_AGENT},
            )
            elapsed_ms = round((time.monotonic() - start) * 1000)
            up = 200 <= resp.status_code < 300
            if up or attempt == retries:
                return {
                    "up": up,
                    "status": resp.status_code,
                    "response_ms": elapsed_ms,
                    "final_url": resp.url,
                    "error": "" if up else f"HTTP {resp.status_code}",
                }
            last_error = f"HTTP {resp.status_code}"
        except requests.RequestException as exc:  # DNS, timeout, refused, TLS
            last_error = _short_error(exc)
        if attempt < retries:
            time.sleep(5)
    return {"up": False, "status": 0, "response_ms": None, "final_url": "", "error": last_error}


def check_ssl(url: str, timeout: float = 15.0) -> dict:
    """Read the certificate the server presents and return its expiry date and days left."""
    host = urlparse(url).hostname or ""
    port = urlparse(url).port or 443
    try:
        ctx = ssl.create_default_context()
        with socket.create_connection((host, port), timeout=timeout) as sock:
            with ctx.wrap_socket(sock, server_hostname=host) as tls:
                cert = tls.getpeercert()
        expires = datetime.fromtimestamp(
            ssl.cert_time_to_seconds(cert["notAfter"]), tz=timezone.utc
        )
        issuer = dict(x[0] for x in cert.get("issuer", ())).get("organizationName", "")
        days_left = (expires - datetime.now(timezone.utc)).days
        return {
            "ssl_ok": True,
            "ssl_expires": expires.date().isoformat(),
            "ssl_days_left": days_left,
            "ssl_issuer": issuer,
            "ssl_error": "",
        }
    except (OSError, ssl.SSLError, ValueError, KeyError) as exc:
        return {
            "ssl_ok": False,
            "ssl_expires": "",
            "ssl_days_left": None,
            "ssl_issuer": "",
            "ssl_error": _short_error(exc),
        }


def check_pagespeed(url: str, strategy: str, api_key: str | None, timeout: float = 120.0) -> dict:
    """Run Google PageSpeed Insights (Lighthouse) for one strategy: 'mobile' or 'desktop'."""
    params = [("url", url), ("strategy", strategy)]
    params += [("category", c) for c in PSI_CATEGORIES]
    if api_key:
        params.append(("key", api_key))
    try:
        resp = requests.get(PSI_ENDPOINT, params=params, timeout=timeout)
        if resp.status_code != 200:
            msg = resp.json().get("error", {}).get("message", "") if _is_json(resp) else ""
            return {"psi_error": f"PSI HTTP {resp.status_code} {msg}".strip()[:200]}
        return parse_pagespeed(resp.json())
    except requests.RequestException as exc:
        return {"psi_error": _short_error(exc)}


def parse_pagespeed(data: dict) -> dict:
    lh = data.get("lighthouseResult", {})
    cats = lh.get("categories", {})
    audits = lh.get("audits", {})

    def score(key):
        s = cats.get(key, {}).get("score")
        return None if s is None else round(s * 100)

    def num(audit):
        v = audits.get(audit, {}).get("numericValue")
        return None if v is None else v

    lcp = num("largest-contentful-paint")
    cls = num("cumulative-layout-shift")
    tbt = num("total-blocking-time")
    return {
        "performance": score("performance"),
        "accessibility": score("accessibility"),
        "best_practices": score("best-practices"),
        "seo": score("seo"),
        "lcp_s": None if lcp is None else round(lcp / 1000, 2),
        "cls": None if cls is None else round(cls, 3),
        "tbt_ms": None if tbt is None else round(tbt),
        "psi_error": "",
    }


def _is_json(resp) -> bool:
    try:
        resp.json()
        return True
    except ValueError:
        return False


def _short_error(exc: Exception) -> str:
    text = f"{type(exc).__name__}: {exc}"
    return text[:200]
