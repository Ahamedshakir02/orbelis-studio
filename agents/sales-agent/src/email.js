// The sign-in code email, in the Orbelis look. Plain tables and inline styles so Gmail, Outlook and Apple Mail
// all show it the same, with a dark-mode block for the apps that honour it. No images, tracking or marketing.

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

export function codeEmail(code, { minutes = 5 } = {}) {
  const digits = String(code).replace(/\D/g, '')
  const spaced = digits.length === 8 ? `${digits.slice(0, 4)} ${digits.slice(4)}` : `${digits.slice(0, 3)} ${digits.slice(3)}`
  const subject = `${spaced} is your Orbelis inbox code`
  const text = [
    'orbelis.',
    '',
    'Your sign-in code for the Orbelis inbox:',
    '',
    `    ${spaced}`,
    '',
    `It works once and ends in ${minutes} minutes.`,
    '',
    "Didn't ask for this? Ignore it. Someone typed this address on the sign-in page, and they can't get in without this code.",
    '',
    'Orbelis · orbelis.co',
  ].join('\n')

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>${esc(subject)}</title>
<style>
  body{margin:0;padding:0}
  @media (prefers-color-scheme: dark){
    .bg{background:#0e0f14 !important}
    .card{background:#171922 !important;border-color:#262937 !important}
    .ink{color:#f2f3f7 !important}
    .muted{color:#a3a7b6 !important}
    .rule{border-color:#262937 !important}
  }
  @media (max-width:480px){ .pad{padding:28px 22px !important} .code{font-size:38px !important;letter-spacing:6px !important} }
</style></head>
<body class="bg" style="margin:0;padding:0;background:#f5f6fa">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(spaced)} works once and ends in ${minutes} minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="bg" style="background:#f5f6fa">
<tr><td align="center" style="padding:32px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="card" style="max-width:480px;background:#ffffff;border:1px solid #e7e8ee;border-radius:24px">
  <tr><td class="pad" style="padding:36px 36px 32px;font-family:Manrope,'Segoe UI',Helvetica,Arial,sans-serif">
    <p class="ink" style="margin:0;font-size:22px;font-weight:600;letter-spacing:-0.4px;color:#14161f">orbelis<span style="color:#ffc933">.</span><span class="muted" style="font-size:14px;font-weight:400;color:#5d6170;letter-spacing:0">&nbsp; inbox</span></p>
    <p class="ink" style="margin:28px 0 0;font-size:17px;line-height:1.5;color:#14161f">Here is your sign-in code.</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 0">
    <tr><td align="center" style="background:#2a45ff;border-radius:18px;padding:24px 12px">
      <span class="code" style="font-family:'SF Mono',Menlo,Consolas,'Courier New',monospace;font-size:44px;font-weight:700;letter-spacing:8px;color:#ffffff;white-space:nowrap">${esc(spaced)}</span>
    </td></tr>
    </table>
    <p class="muted" style="margin:16px 0 0;font-size:15px;line-height:1.5;color:#5d6170">It works once and ends in <strong class="ink" style="color:#14161f">${minutes} minutes</strong>.</p>
    <p class="muted rule" style="margin:28px 0 0;padding-top:20px;border-top:1px solid #e7e8ee;font-size:13px;line-height:1.55;color:#5d6170">Didn't ask for this? Ignore it. Someone typed this address on the sign-in page, and they can't get in without this code.</p>
  </td></tr>
  </table>
  <p class="muted" style="margin:18px 0 0;font-family:Manrope,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;color:#8a8e9c">Orbelis · <a href="https://orbelis.co" style="color:#8a8e9c;text-decoration:underline">orbelis.co</a></p>
</td></tr>
</table>
</body></html>`
  return { subject, html, text }
}
