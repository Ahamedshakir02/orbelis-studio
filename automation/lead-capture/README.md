# Orbelis lead capture

Every enquiry from the site's form lands in the **Leads** tab of the autopilot
sheet ("14 Orbelis social autopilot" in Drive > Documentation), and the visitor
gets an instant, honest confirmation email. A daily check marks leads as
replied, and can save day 3 and day 7 follow-ups as Gmail **drafts**. It never
sends a follow-up by itself.

**Why Apps Script:** it runs inside the Google account that already has the
inbox and the sheet, so there is no server, no API key and no bill. n8n or a
Worker would need hosting plus a Gmail OAuth app for the same result.

## How it fits together

```
Site form (EnquiryForm.jsx)  ->  Apps Script web app (Code.gs)
                                   |- new row in Leads (Came from = "Website form")
                                   |- automatic confirmation email to the visitor
                                   |- optional calendar invite to Shakir
Every day at 9 AM IST: dailyCheck()
   |- someone replied? Status = "Replied"   (the lead wrote back? "They wrote back")
   |- FOLLOW_UPS = on and still silent? draft on day 3, draft on day 7
```

The social autopilot's 8 columns stay exactly as they were. Website leads add
7 more columns to the right (Email to Auto-reply ID). The daily check only ever
touches rows whose "Came from" is "Website form".

**To stop the robot on a lead,** type one of these in Status: Replied, Won,
Lost, Closed, Not a fit, Spam, Call booked.

## Setup (about 10 minutes)

Use the **orbelisstudio@gmail.com** account, so the confirmation comes from the
address printed on the site and replies are seen in the same inbox.

1. **Share the sheet.** Open "14 Orbelis social autopilot" and share it with
   orbelisstudio@gmail.com as **Editor**.
2. **Create the script.** Signed in as orbelisstudio@gmail.com, open
   <https://script.google.com>, choose **New project** and name it
   "Orbelis lead capture". Replace the contents of `Code.gs` with this folder's
   `Code.gs`.
3. **Settings.** Click the gear (Project Settings):
   - Time zone: **(GMT+05:30) India Standard Time**.
   - Under **Script properties**, add:

     | Property | Value |
     | --- | --- |
     | `SHEET_ID` | `1bue3lBeWb4txqJVu8Vm2A_EOVtCryrlT3MxPlAo1maI` |
     | `FOLLOW_UPS` | `off` (turn `on` when enquiries are frequent) |
     | `NOTIFY_EMAIL` | your personal Gmail, to get a calendar invite per lead (optional) |
4. **Run setup.** Back in the editor pick `setup` in the function menu and press
   **Run**. Google asks for permission: Review permissions, choose the account,
   then Advanced > Go to Orbelis lead capture (unsafe) > Allow. This warning
   appears for every private script; it is your own code in your own account.
5. **Deploy.** Deploy > New deployment > type **Web app**. Execute as: **Me**.
   Who has access: **Anyone**. Deploy, then copy the URL ending in `/exec`.
6. **Connect the site.** In Vercel, project orbelis-studio > Settings >
   Environment Variables, add `VITE_FORM_ENDPOINT` = that `/exec` URL for
   Production and Preview. Redeploy.
7. **Test once** on the preview with your own email. Expect a new row in Leads
   and a confirmation email within a minute.

When you edit `Code.gs` later, use Deploy > Manage deployments > edit >
Version: New version, so the URL stays the same.

## What visitors receive

Subject: `We got your enquiry (Website or landing page) | Orbelis`

> Hi Asha,
>
> Thank you for writing to Orbelis. This is an automatic message to confirm that
> your enquiry reached us.
>
> We will read it properly and reply to you personally from this address. If
> something changes in the meantime, just reply to this email.
>
> What you sent us: (project, business, budget, message)
>
> If WhatsApp is easier, you can also reach us at https://wa.me/917510533289
>
> Orbelis
> Your own tech team, without the hiring.

No price, no dates, and it says plainly that it is automatic.

## Safety rails

- Follow-ups are drafts only. Sending one counts as your reply, so the day 7
  draft is skipped once you send the day 3 one.
- Day 3 drafts are only made between day 3 and 6, day 7 between day 7 and 13,
  so turning the switch on late does not nudge month-old leads.
- One confirmation per address per 24 hours, at most 40 a day (Gmail allows 100
  for a free account).
- Bot submissions that fill the hidden field are dropped silently. Text that
  starts like a formula is stored as plain text.
- No secrets in code: the only settings are in Script properties.

## Tests

`node --test automation/lead-capture/lead-capture.test.mjs` runs the pure parts of `Code.gs`
(validation, follow-up timing, email wording) under Node.
