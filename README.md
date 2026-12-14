# Review Request Kit

A free, browser-only kit that helps small businesses ask their customers for Google reviews — and reply to them politely.

**Live demo:** https://virabuilds.github.io/review-request-kit/

![Review Request Kit live demo](https://api.microlink.io?url=https%3A%2F%2Fvirabuilds.github.io%2Freview-request-kit%2F&screenshot=true&meta=false&embed=screenshot.url)

## Why this exists

Review platforms charge a lot for a simple job. Birdeye is reported at about $299 per location per month and Podium at about $399 per month, typically on annual contracts (reported list prices — check their sites for current pricing). A salon, clinic, café or barber mostly needs three things: a QR card on the counter, a polite message to send after a visit, and a calm reply when a review lands. This kit does exactly that, in your browser, for free.

## What it does

1. **Your business & review link** — enter your business name plus a Google review link *or* a Google Place ID. From a Place ID the kit builds the official link `https://search.google.com/local/writereview?placeid=YOUR_PLACE_ID`. Step-by-step help for finding your Place ID or review link (Google Business Profile, Place ID Finder) is built into the page.
2. **Printable QR counter card** — a big QR code encoding your review link, your business name, and “Enjoyed your visit? Scan to leave a review”. Five colour themes, three print sizes (A4 poster, A6 counter card, 90 × 54 mm business card). Print CSS hides the editor so only the card prints.
3. **Copy-paste request messages** — WhatsApp, SMS (short) and email (subject + body) templates in friendly, polite and short tones. Your business name and review link are filled in automatically. Copy buttons, plus `wa.me`, `sms:` and `mailto:` open-links that prefill a draft in your own app.
4. **Review reply templates** — three thank-you replies for 5-star reviews and three calm, professional replies for 1-star / negative reviews, with an optional customer-name field. Copy, personalise, post.
5. **Honest limits, up front** — see below. They are also shown in the app itself.

## How to use it

1. Open the [live demo](https://virabuilds.github.io/review-request-kit/). A sample business is prefilled so you can see everything working — replace it with your own details.
2. Paste your Google review link, or your Place ID if you have it (the page explains how to find both).
3. Choose a card theme and size, then **Print card**. Test-scan the QR with your own phone before printing a batch.
4. Copy a WhatsApp / SMS / email template, or open a prefilled draft — and send it yourself.
5. When reviews arrive, copy a reply template and make it yours.

Your details autosave in your browser (`localStorage`) and survive reloads. You can also export/import them as JSON. Dark and light mode are included, and the page works offline once loaded.

## Honest limits

- **It sends nothing automatically.** Every message is copied and sent by you; “Open” buttons only prefill a draft in your app.
- **No review gating.** Ask every customer the same way. Never filter out unhappy customers and never offer incentives for positive reviews — both violate Google policy and can get reviews removed.
- **No fake reviews.** This kit only helps you ask real customers and reply politely.
- **No backend, no account.** Nothing is uploaded anywhere; your data never leaves your browser. Clearing site data erases it (export JSON for a backup).
- **Test the QR before printing a batch.** Google can change how review links behave.
- It is not a review-monitoring or analytics platform — just the asking and replying part, done simply.

## Who it is for

Small businesses that live on word of mouth: salons, barbers, clinics, cafés, tradespeople, and anyone who cannot justify hundreds a month to ask for reviews.

## For developers

Static site, no build step, no dependencies, no external requests: `index.html`, `styles.css`, `app.js`. The QR encoder is embedded in `app.js` (byte-mode QR, versions 1–10, automatic mask selection, after Kazuhiko Arase's MIT-licensed qrcode-generator algorithm) so the card works offline. Open `index.html` locally or deploy the folder to any static host (GitHub Pages works as-is).

## License

[MIT](LICENSE) © 2026 ViraBuilds

## Donate

If this kit saved you from a $299+/mo subscription, tips are welcome:

- **TON:** `UQAdlJHWw-2wkhmYEQDVb-bfsNdwKEFfF5T4MtuBSw5GJrdD`
- **EVM:** `0xf38cAF0757B611fD625cA2c392b24D79025D62c9`
