"""Email to the studio owner only. There is deliberately no way to email a client."""

from __future__ import annotations

import os
import smtplib
from email.message import EmailMessage
from pathlib import Path


def owner_address() -> str:
    return os.environ.get("REPORT_TO", "").strip()


def send(subject: str, text: str, html: str | None = None, attachments: list[Path] = ()) -> str:
    to = owner_address()
    user = os.environ.get("SMTP_USER", "").strip()
    password = os.environ.get("SMTP_PASSWORD", "").strip()
    if not (to and user and password):
        return "Email: not configured (REPORT_TO, SMTP_USER, SMTP_PASSWORD), skipped."
    if "," in to or ";" in to:
        return "Email: REPORT_TO must be one address (the owner's), skipped."

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"Orbelis site health <{user}>"
    msg["To"] = to
    msg.set_content(text)
    if html:
        msg.add_alternative(html, subtype="html")
    for path in attachments:
        path = Path(path)
        if not path.exists():
            continue
        maintype, subtype = ("application", "pdf") if path.suffix == ".pdf" else ("text", "html")
        msg.add_attachment(path.read_bytes(), maintype=maintype, subtype=subtype, filename=path.name)

    host = os.environ.get("SMTP_HOST", "smtp.gmail.com")
    port = int(os.environ.get("SMTP_PORT", "465"))
    try:
        with smtplib.SMTP_SSL(host, port, timeout=60) as smtp:
            smtp.login(user, password)
            smtp.send_message(msg)
        return f"Email: sent '{subject}'."
    except (smtplib.SMTPException, OSError) as exc:
        return f"Email: FAILED ({type(exc).__name__}: {str(exc)[:150]})"
