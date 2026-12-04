# Quote helper (pilot build)

For a 3D printing shop that spends 10 to 15 minutes working out each quote.
Paste a customer's enquiry (or drop their STL file), and the helper works out
the price and the ready-by date from **the shop's own rate sheet**, then writes
the reply in the language the customer used: English, Malayalam or Manglish.
The owner presses **Send**, **Change price** or **Skip**. Nothing reaches a
customer without his tap.

This is the build for the **free pilot**: run the shop's last 5 real
enquiries through it and set each quote next to the price the owner actually
gave. It is not connected to Instagram or WhatsApp yet. In the pilot, Send
copies the reply so it can be pasted into the chat. Connecting the shop's
accounts is the paid build.

Runs on any computer with Node 20 or newer. No accounts, keys or other
services, and no packages to install.

## Try it with sample rates

    npm run demo          # then open http://localhost:3000
    npm run pilot:sample  # writes pilot/report.md and pilot/report.csv
    npm test              # 18 tests

The sample rates in `config/rates.sample.json` are made up. They are no real
shop's prices.

## Run the pilot for a real shop

1. **Rate sheet.** Copy `config/rates.template.json` to `config/rates.json` and
   fill in every `null` with the owner's numbers, on a call with him. The
   helper refuses to price anything while a number it needs is still missing,
   and the page lists what is left.
2. **His last 5 enquiries.** Copy `pilot/enquiries.example.json` to
   `pilot/enquiries.json`. For each one: the customer's message word for word,
   the date it came in, the total he quoted, and if he knows, the minutes it
   took him and whether it became an order. STL files go in `pilot/files/`.
3. **Run it:** `npm run pilot`. The report shows, for each enquiry, the
   helper's price, his price, the gap, and the reply it drafted. It also
   suggests a price multiplier if the helper is consistently above or below
   him. Change the rate, run again.
4. **Show him:** `npm start`, add the same enquiries on the page with the price
   he gave, and walk through them together. Each card shows how the price was
   worked out, line by line.

`config/rates.json`, `pilot/enquiries.json`, `pilot/files/` and the reports are
in `.gitignore`: a client's prices and his customers' messages never go to
GitHub.

## What it does, and the rules it keeps

| Rule | How |
|---|---|
| Prices come from his rates, never a guess. | Plain formulas in `src/price.js`. Every card shows the breakdown, line by line, and the lines always add up to the total. |
| No price from an unfilled sheet. | Any missing rate stops pricing and is named on the page. A material with no rate goes to the owner. |
| Missing details are asked for, not invented. | No size or quantity: the draft is a short question back to the customer, in their language. Photo-only enquiries ask for a photo with a ruler or a rough size. |
| Per piece × quantity = total, always. | Prices are evened out to a whole rupee per piece, including a total the owner types. |
| The owner decides. | Send, Change price or Skip on every card. A decided card cannot be sent twice. |
| It never speaks as a person. | Replies speak as the shop ("we") and never give a name. Tested in all three languages. |
| Rates change by typing. | "PLA 1300", "machine 40", "minimum 400", "rush 25", "multiplier 2.2". Waiting cards are redone with the new rate. |
| Estimates are marked. | Without a file the reply says it is an estimate; with one it says the final price follows a file check, with the advance he asks for. |

## How the price is worked out

    grams      = solid volume × (shell share + infill share) × material density
    per piece  = (material + machine time) × multiplier + finishing
    subtotal   = pieces × per piece × (1 − bulk discount) + setup + design,
                 never below the minimum order
    total      = subtotal (+ rush, if the deadline needs it) + courier,
                 evened out to a whole rupee per piece
    ready by   = print hours ÷ (printers × hours a day) + a day to pack
                 (+ design days), then courier days, skipping closed days

Without a file, the solid volume is estimated from the size: flat items fill
about 70% of their box, other shapes about 30%. With an STL file, the real
volume is measured. The same formula runs the public demo, so the two agree.

## Settings

| Name | Default | What it does |
|---|---|---|
| `QUOTE_RATES` | `config/rates.json` | The rate sheet. A path with "sample" in it is never written to. |
| `QUOTE_DATA` | `data/pilot.json` | Where the enquiries on the page are kept. |
| `PORT`, `HOST` | `3000`, `127.0.0.1` | Only this computer can open the page unless `HOST` is changed. |
| `OWNER_KEY` | none | If set, the page needs `?key=` with this value. Set it before opening the page to any network. |

## What it is not yet (the paid build)

- **Connected to his Instagram and WhatsApp.** Enquiries arrive by themselves,
  and Send replies from his own account. Each card goes to his WhatsApp with
  three buttons. Plan a week or two for Meta's app review.
- **A smarter reader.** The reader here is plain rules and gets the common
  shapes of message right; the owner corrects any field on the card. The paid
  build reads free-form messages more reliably, and the price stays in code.
- **Exact grams and hours from his slicer.** The STL is measured here, not
  sliced. The paid build runs files through his own slicer settings.
- **A real login and database.** Fine for one pilot on one computer as it is.

## Files

    config/rates.template.json   the rate sheet to fill in with the owner
    config/rates.sample.json     made-up rates for the demo and tests
    src/reader.js                reads size, quantity, material, deadline, language
    src/price.js                 the price maths and the ready-by date
    src/draft.js                 the reply, in English, Malayalam or Manglish
    src/stl.js                   measures STL files (binary and text)
    src/rates.js                 checks the rate sheet; "PLA 1300" commands
    src/quote.js                 one enquiry in, one card out
    src/pilot.js                 the side-by-side pilot report
    src/server.js                the owner's page and its API
    public/owner.html            the owner's page
    pilot/enquiries.example.json five made-up enquiries in the pilot format
    test/                        the tests
