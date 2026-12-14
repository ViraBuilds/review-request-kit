# Review Request Kit

A free, browser-only kit that helps small businesses ask their customers for Google reviews — and reply to them politely.

Live demo: https://virabuilds.github.io/review-request-kit/

![Screenshot of the live Review Request Kit](https://api.microlink.io?url=https%3A%2F%2Fvirabuilds.github.io%2Freview-request-kit%2F&screenshot=true&meta=false&embed=screenshot.url)

## What it does

1. **Business details form** — enter your business name and either your Google review link or your Google Place ID. The kit builds the official write-a-review link for you: `https://search.google.com/local/writereview?placeid=YOUR_ID`. Step-by-step guidance (Place ID Finder, Business Profile) is built into the page.
2. **Printable QR counter card** — a big QR code that opens your review link, with your business name and the wording “Enjoyed your visit? Scan to leave a review”. Five colour themes and three print sizes (A4 poster, A6 counter card, 90 × 54 mm business card). Print CSS hides the editor, so only the card prints. Test-scan before printing.
3. **Request message templates** — WhatsApp, SMS (short) and email (subject + body) in friendly / polite / short tones, with your business name and review link auto-filled. One-click copy buttons, plus `wa.me` / `sms:` / `mailto:` open buttons where they make sense (phone number optional).
4. **Reply templates** — three thank-you variants for 5-star reviews and three calm, professional variants for 1-star / negative reviews, with an optional customer-name field.

Everything runs in your browser. There is no backend, no account, no tracking, and nothing is ever sent automatically — you copy, print and send everything yourself.

## Who it is for

Salons, barbers, clinics, cafés, plumbers, trainers — any small business that lives on word of mouth and cannot justify the reported ~$299–$399/month (Birdeye/Podium, annual contracts) that review platforms charge just to ask customers for reviews.

## How to use it

1. Open the [live demo](https://virabuilds.github.io/review-request-kit/) (or the page on your own GitHub Pages site — it works offline after the first load).
2. **Step 1** — type your business name, then paste your Place ID (recommended) or an existing review link. To find your Place ID, open Google's [Place ID Finder](https://developers.google.com/maps/documentation/javascript/examples/places-placeid-finder), search your business, click its card, and copy the `ChIJ…` string. Google's Business Profile “Get more reviews” share link also works — see [Google’s help page](https://support.google.com/business/answer/3474122).
3. **Step 2** — pick a colour theme and print size, then press **Print card** (enable “Background graphics” in the print dialog so colours come out). The QR is generated locally in your browser and encodes your review link — test-scan it with your phone before printing a batch.
4. **Step 3** — copy a WhatsApp / SMS / email message and send it to customers yourself, or use the “Open” buttons to prefill a draft in your own app.
5. **Step 4** — when reviews come in, copy a fitting reply. Never argue in public.

Your details autosave in your browser’s localStorage. Use **Export settings (JSON)** to back them up or move them to another device, and **Import settings** to restore them. “Load sample” restores the demo data; “Clear everything” wipes it.

## Honest limits

- **Nothing is sent automatically.** The kit builds text, links and a QR code — you copy, print and send everything yourself.
- **No review gating.** Every customer gets the same neutral ask, however their visit went. Filtering out unhappy customers is against Google policy.
- **No incentives.** Do not offer discounts, gifts or upgrades in exchange for reviews — and never only for positive ones.
- **No fake reviews.** Do not write reviews for your own business or ask friends and family to pose as customers.
- **Data stays in this browser** (localStorage). Clearing site data erases it — export a JSON backup.
- **Pricing comparisons** are publicly reported list prices; they change and vary by plan and region. This project is not affiliated with Google, Birdeye or Podium.
- **Google can change how review links work.** Test-scan the QR and click the links before you print or send anything.
- The QR encoder covers links up to ~271 characters (that is what Place ID links are for). `sms:` behaviour varies slightly between phones; if a draft opens empty, just paste the copied text.

## Privacy

No signup, no cookies, no analytics, no network requests after the page loads (system fonts, embedded QR encoder). Your business details never leave your device.

## Run your own copy (GitHub Pages)

1. Fork or download this repository.
2. Push `index.html`, `styles.css`, `app.js` to a GitHub repository (the ZIP already has them at the root).
3. In the repo: **Settings → Pages → Deploy from branch → main / root**.
4. Your kit is live at `https://YOUR-USERNAME.github.io/YOUR-REPO/`.

## For developers

- The QR encoder is embedded in `app.js` (between the `QR-CORE-START/END` markers), implementing byte-mode versions 1–10 with automatic mask selection, after the MIT-licensed `qrcode-generator` algorithm by Kazuhiko Arase. Block and alignment tables were verified against qrcode-generator 1.4.4, and the encoder is decode-tested with an independent decoder (jsQR).
- A tiny integration surface is exposed as `window.RRK`: `RRK.exportJSON()` returns the settings as a JSON string and `RRK.importJSON(text)` validates and applies one. It exists mainly for automated tests.

## Donate

If this kit saved you from a $299+/mo subscription, a small thank-you is appreciated:

- TON: `UQAdlJHWw-2wkhmYEQDVb-bfsNdwKEFfF5T4MtuBSw5GJrdD`
- EVM: `0xf38cAF0757B611fD625cA2c392b24D79025D62c9`

## License

[MIT](LICENSE) © 2026 ViraBuilds
