/**
 * Orbelis lead capture. A Google Apps Script web app.
 *
 * What it does
 *   1. The site's enquiry form POSTs here. Each enquiry becomes one row in the
 *      "Leads" tab of the autopilot sheet, next to the social leads.
 *   2. The visitor gets one honest, automatic confirmation email from Orbelis.
 *      It says it is automatic and promises no price and no date.
 *   3. Optionally, a calendar invite lands on the owner's calendar.
 *   4. Once a day it checks each website lead. If someone has replied it marks
 *      the row "Replied". If FOLLOW_UPS is "on" and nobody has replied, it
 *      saves a follow-up as a Gmail DRAFT on day 3 and day 7. It never sends a
 *      follow-up by itself.
 *
 * Why Apps Script: it runs inside the Google account that already owns the
 * inbox and the sheet, so there is no server, no API key and no monthly bill.
 *
 * Settings live in Project Settings > Script properties, never in this file:
 *   SHEET_ID        required. The spreadsheet ID from the sheet's URL.
 *   FOLLOW_UPS      "on" or "off" (default off). The day 3 / day 7 switch.
 *   NOTIFY_EMAIL    optional. Added as a guest on a calendar event per lead.
 *   FROM_ALIAS      optional. A "Send mail as" address to send from.
 *
 * Run setup() once from the editor after setting SHEET_ID.
 */

var CONFIG = {
  tab: 'Leads',
  source: 'Website form',
  tz: 'Asia/Kolkata',
  brandName: 'Orbelis',
  site: 'https://orbelis.vercel.app',
  whatsapp: 'https://wa.me/917510533289',
  maxAutoRepliesPerDay: 40,
  dailyRunHour: 9, // in the script's time zone (set it to Asia/Kolkata)
};

// The autopilot's 8 columns stay first and untouched; ours follow them.
var HEADERS = [
  'Found (IST)', 'Name / account', 'Came from', 'What they asked', 'Our reply',
  'Calendar event', 'Next step', 'Status',
  'Email', 'Business', 'Project', 'Budget', 'Day 3 draft', 'Day 7 draft', 'Auto-reply ID',
];
var COL = {};
HEADERS.forEach(function (h, i) { COL[h] = i; });

// A Status Shakir types by hand that means "leave this lead alone".
var STOP_STATUSES = ['replied', 'they wrote back', 'won', 'lost', 'closed', 'not a fit', 'spam', 'call booked'];

/* ------------------------------------------------------------------ */
/* Pure helpers (also exercised by test/lead-capture.test.mjs)          */
/* ------------------------------------------------------------------ */

var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Trim, cap length, and stop a value from being read as a sheet formula. */
function clean(value, max) {
  var s = String(value == null ? '' : value).replace(/\r\n?/g, '\n').trim();
  if (s.length > max) s = s.slice(0, max) + '…';
  if (/^[=+\-@\t]/.test(s)) s = "'" + s;
  return s;
}

/** Returns { lead } or { error }. Mirrors the form's own validation. */
function parseEnquiry(raw) {
  var data;
  try { data = JSON.parse(raw || '{}'); } catch (e) { return { error: 'bad json' }; }
  if (data.company) return { spam: true }; // honeypot filled
  var lead = {
    name: clean(data.name, 120),
    email: clean(data.email, 200).toLowerCase(),
    business: clean(data.business, 120),
    project: clean(data.projectType, 120),
    budget: clean(data.budget, 80),
    blocker: clean(data.blocker, 500),
    message: clean(data.message, 4000),
  };
  if (!lead.name) return { error: 'name' };
  if (!EMAIL_RE.test(lead.email)) return { error: 'email' };
  if (lead.message.length < 12) return { error: 'message' };
  return { lead: lead };
}

function firstName(name) {
  var f = String(name || '').replace(/^'/, '').trim().split(/\s+/)[0] || '';
  return f.length > 1 ? f.charAt(0).toUpperCase() + f.slice(1) : 'there';
}

/** Whole days between two dates. */
function daysBetween(from, to) {
  return Math.floor((to.getTime() - from.getTime()) / 86400000);
}

/**
 * Which follow-up (if any) is due for a row. Windows stop a switch flipped on
 * late from drafting a nudge for a month-old enquiry.
 */
function followUpDue(ageDays, hasDay3, hasDay7) {
  if (ageDays >= 3 && ageDays < 7 && !hasDay3) return 'day3';
  if (ageDays >= 7 && ageDays < 14 && !hasDay7) return 'day7';
  return null;
}

function isStopped(status) {
  return STOP_STATUSES.indexOf(String(status || '').trim().toLowerCase()) !== -1;
}

function autoReplyText(lead) {
  return [
    'Hi ' + firstName(lead.name) + ',',
    '',
    'Thank you for writing to ' + CONFIG.brandName + '. This is an automatic message to confirm that your enquiry reached us.',
    '',
    'We will read it properly and reply to you personally from this address. If something changes in the meantime, just reply to this email.',
    '',
    'What you sent us:',
    '  Project: ' + (lead.project || '-'),
    '  Business: ' + (lead.business || '-'),
    '  Budget: ' + (lead.budget || '-'),
    lead.blocker ? '  Slowing you down: ' + lead.blocker : null,
    '',
    indent(lead.message),
    '',
    'If WhatsApp is easier, you can also reach us at ' + CONFIG.whatsapp,
    '',
    CONFIG.brandName,
    'Your own tech team, without the hiring.',
    CONFIG.site,
  ].filter(function (l) { return l !== null; }).join('\n');
}

function followUpText(kind, lead) {
  var hi = 'Hi ' + firstName(lead.name) + ',';
  var topic = lead.project ? 'your ' + lead.project.toLowerCase() + ' enquiry' : 'your enquiry';
  if (kind === 'day3') {
    return [hi, '',
      'Following up on ' + topic + '. We would like to understand it properly before suggesting anything.',
      '',
      'Would a free 20-minute call this week suit you? Send a time that works, or reply here with any detail you would like to add.',
      '', CONFIG.brandName].join('\n');
  }
  return [hi, '',
    'One last note about ' + topic + '. If the timing is not right, no problem at all, and we will not keep writing.',
    '',
    'If it is still on your mind, just reply and we will pick it up from there.',
    '', CONFIG.brandName].join('\n');
}

function indent(text) {
  return String(text).split('\n').map(function (l) { return '  ' + l; }).join('\n');
}

/* ------------------------------------------------------------------ */
/* Web app                                                              */
/* ------------------------------------------------------------------ */

function doPost(e) {
  var parsed = parseEnquiry(e && e.postData ? e.postData.contents : '');
  if (parsed.spam) return json({ ok: true });
  if (parsed.error) return json({ ok: false, error: parsed.error });

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var lead = parsed.lead;
    var sheet = leadsSheet();
    var now = new Date();
    var repeat = recentlyRepliedTo(sheet, lead.email, now);
    var replyNote = 'Not sent: same address wrote in the last 24 hours';
    var replyId = '';

    if (!repeat && underDailyCap(now)) {
      try {
        replyId = sendAutoReply(lead);
        replyNote = 'Auto-reply sent ' + fmt(now);
      } catch (err) {
        replyNote = 'Auto-reply FAILED: ' + String(err).slice(0, 120);
      }
    } else if (!repeat) {
      replyNote = 'Not sent: daily cap reached';
    }

    var calendarNote = maybeCalendarInvite(lead, now);
    var asked = lead.message + (lead.blocker ? '\n\nSlowing them down: ' + lead.blocker : '');
    var row = [];
    row[COL['Found (IST)']] = now;
    row[COL['Name / account']] = lead.name;
    row[COL['Came from']] = CONFIG.source;
    row[COL['What they asked']] = asked;
    row[COL['Our reply']] = replyNote;
    row[COL['Calendar event']] = calendarNote;
    row[COL['Next step']] = 'Reply personally';
    row[COL['Status']] = 'New';
    row[COL['Email']] = lead.email;
    row[COL['Business']] = lead.business;
    row[COL['Project']] = lead.project;
    row[COL['Budget']] = lead.budget;
    row[COL['Day 3 draft']] = '';
    row[COL['Day 7 draft']] = '';
    row[COL['Auto-reply ID']] = replyId;
    sheet.appendRow(row);
    return json({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

/** Opening the /exec URL in a browser shows this, which is a handy health check. */
function doGet() {
  return json({ ok: true, service: 'orbelis-lead-capture' });
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------------------------------------------ */
/* Daily check                                                          */
/* ------------------------------------------------------------------ */

function dailyCheck() {
  var followUpsOn = String(prop('FOLLOW_UPS') || 'off').toLowerCase() === 'on';
  var sheet = leadsSheet();
  var values = sheet.getDataRange().getValues();
  var now = new Date();

  for (var r = 1; r < values.length; r++) {
    var v = values[r];
    if (v[COL['Came from']] !== CONFIG.source) continue; // social leads are not ours
    if (isStopped(v[COL['Status']])) continue;
    var found = v[COL['Found (IST)']];
    var email = v[COL['Email']];
    if (!(found instanceof Date) || !email) continue;

    var age = daysBetween(found, now);
    if (age > 14) continue;
    var rowNo = r + 1;
    var known = [v[COL['Auto-reply ID']]];

    var contact = conversationSince(email, found, known);
    if (contact.weReplied) {
      setCell(sheet, rowNo, 'Status', 'Replied');
      setCell(sheet, rowNo, 'Next step', '');
      continue;
    }
    if (contact.theyWrote) {
      setCell(sheet, rowNo, 'Status', 'They wrote back');
      setCell(sheet, rowNo, 'Next step', 'Answer their email');
      continue;
    }
    if (!followUpsOn) continue;

    var due = followUpDue(age, !!v[COL['Day 3 draft']], !!v[COL['Day 7 draft']]);
    if (!due) continue;
    var lead = { name: v[COL['Name / account']], email: email, project: v[COL['Project']] };
    createDraft(email, 'Re: ' + subjectFor(lead), followUpText(due, lead));
    var col = due === 'day3' ? 'Day 3 draft' : 'Day 7 draft';
    setCell(sheet, rowNo, col, 'Draft saved ' + fmt(now));
    setCell(sheet, rowNo, 'Status', due === 'day3' ? 'Day 3 draft ready' : 'Day 7 draft ready');
    setCell(sheet, rowNo, 'Next step', 'Check Gmail drafts, edit, send');
  }
}

/**
 * Has anyone written since the enquiry? Messages we sent count as a reply
 * unless they are the auto-reply. A follow-up draft Shakir sends counts too,
 * which is right: sending it is his reply.
 */
function conversationSince(email, since, ignoreIds) {
  var after = Utilities.formatDate(new Date(since.getTime() - 86400000), CONFIG.tz, 'yyyy/MM/dd');
  var me = Session.getEffectiveUser().getEmail().toLowerCase();
  var alias = String(prop('FROM_ALIAS') || '').toLowerCase();
  var result = { weReplied: false, theyWrote: false };
  var threads = GmailApp.search('(to:' + email + ' OR from:' + email + ') after:' + after, 0, 20);
  threads.forEach(function (t) {
    t.getMessages().forEach(function (m) {
      if (m.getDate() < since || m.isDraft()) return;
      if (ignoreIds.indexOf(m.getId()) !== -1) return;
      var from = m.getFrom().toLowerCase();
      if (from.indexOf(email) !== -1) result.theyWrote = true;
      else if (from.indexOf(me) !== -1 || (alias && from.indexOf(alias) !== -1)) result.weReplied = true;
    });
  });
  return result;
}

/* ------------------------------------------------------------------ */
/* Gmail, Calendar, Sheet                                               */
/* ------------------------------------------------------------------ */

function subjectFor(lead) {
  return 'We got your enquiry' + (lead.project ? ' (' + lead.project + ')' : '') + ' | ' + CONFIG.brandName;
}

function mailOptions() {
  var opts = { name: CONFIG.brandName };
  var alias = prop('FROM_ALIAS');
  if (alias) opts.from = alias;
  return opts;
}

/** Sends the confirmation and returns its message ID, so the daily check can ignore it. */
function sendAutoReply(lead) {
  var draft = GmailApp.createDraft(lead.email, subjectFor(lead), autoReplyText(lead), mailOptions());
  var sent = draft.send();
  bumpDailyCount(new Date());
  return sent.getId();
}

function createDraft(to, subject, body) {
  GmailApp.createDraft(to, subject, body, mailOptions());
}

function maybeCalendarInvite(lead, now) {
  var guest = prop('NOTIFY_EMAIL');
  if (!guest) return '';
  try {
    var start = new Date(now.getTime() + 30 * 60000);
    var end = new Date(start.getTime() + 15 * 60000);
    CalendarApp.getDefaultCalendar().createEvent(
      'Reply to website lead: ' + lead.name.replace(/^'/, ''),
      start, end,
      { guests: guest, sendInvites: true,
        description: lead.email + '\n' + (lead.project || '') + '\n\n' + lead.message }
    );
    return 'Invite sent ' + fmt(start);
  } catch (err) {
    return 'Invite failed';
  }
}

function recentlyRepliedTo(sheet, email, now) {
  var values = sheet.getDataRange().getValues();
  for (var r = values.length - 1; r >= 1 && r >= values.length - 200; r--) {
    var v = values[r];
    if (v[COL['Email']] === email && v[COL['Found (IST)']] instanceof Date &&
        now - v[COL['Found (IST)']] < 86400000 && String(v[COL['Our reply']]).indexOf('Auto-reply sent') === 0) {
      return true;
    }
  }
  return false;
}

function dayKey(now) { return 'sent_' + Utilities.formatDate(now, CONFIG.tz, 'yyyyMMdd'); }
function underDailyCap(now) {
  return Number(PropertiesService.getScriptProperties().getProperty(dayKey(now)) || 0) < CONFIG.maxAutoRepliesPerDay;
}
function bumpDailyCount(now) {
  var p = PropertiesService.getScriptProperties();
  p.setProperty(dayKey(now), String(Number(p.getProperty(dayKey(now)) || 0) + 1));
}

function leadsSheet() {
  var id = prop('SHEET_ID');
  if (!id) throw new Error('Set the SHEET_ID script property first.');
  var sheet = SpreadsheetApp.openById(id).getSheetByName(CONFIG.tab);
  if (!sheet) throw new Error('No "' + CONFIG.tab + '" tab in that sheet.');
  return sheet;
}

function setCell(sheet, row, header, value) {
  sheet.getRange(row, COL[header] + 1).setValue(value);
}

function prop(key) { return PropertiesService.getScriptProperties().getProperty(key); }
function fmt(d) { return Utilities.formatDate(d, CONFIG.tz, 'd MMM, HH:mm'); }

/* ------------------------------------------------------------------ */
/* One-time setup                                                       */
/* ------------------------------------------------------------------ */

/**
 * Run once from the editor. Adds any missing headers (leaving the existing
 * eight alone), installs the daily 9 AM check, and asks for permissions.
 */
function setup() {
  var sheet = leadsSheet();
  var current = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  HEADERS.forEach(function (h, i) {
    if (current[i] !== h) {
      if (current[i]) throw new Error('Column ' + (i + 1) + ' is "' + current[i] + '", expected "' + h + '". Not changing it.');
      sheet.getRange(1, i + 1).setValue(h);
    }
  });
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'dailyCheck') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('dailyCheck').timeBased().everyDays(1).atHour(CONFIG.dailyRunHour).create();
  Logger.log('Ready. Follow-ups are ' + (prop('FOLLOW_UPS') || 'off') + '.');
}
