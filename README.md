# Review Request Kit

A free, browser-only kit that helps small businesses ask their customers for Google reviews — and reply to them politely.

**Live demo:** https://virabuilds.github.io/review-request-kit/

![Screenshot of the live demo](https://api.microlink.io?url=https%3A%2F%2Fvirabuilds.github.io%2Freview-request-kit%2F&screenshot=true&meta=false&embed=screenshot.url)

## What it does

1. **Business details form** — enter your business name and either your Google review link or your Google Place ID. The kit builds the official write-a-review link for you: `https://search.google.com/local/writereview?placeid=YOUR_ID`. Step-by-step guidance (Place ID Finder, Google Business Profile) is built into the page.
2. **Printable QR counter card** — a big QR code that opens your review link, with your business name and the wording “Enjoyed your visit? Scan to leave a review”. Five colour themes and three print sizes (A4 poster, A6 counter card, 90 × 54 mm business card). Print CSS hides the editor, so only the card prints. Test-scan before printing.
3. **Request message templates** — WhatsApp, SMS (short) and email (subject + body) in friendly / polite / short tones, with your business name and review link auto-filled. One-click copy buttons, plus `wa.me` / `sms:` / `mailto:` open buttons where they make sense (phone number optional).
4. **Reply templates** — three thank-you variants for 5-star reviews and three calm, professional variants for 1-star / negative reviews, with an optional customer-name field.
5. **Honest limits, in the UI and below** — nothing is sent automatically, no review gating, no incentives, no fake reviews.

Everything runs in your browser: no signup, no subscription, no backend. Your details autosave to `localStorage` on your own device, a clearly-marked sample business is prefilled so you can see how it works, and you can export / import your setup as JSON. Dark / light mode included. Works offline once loaded.

## Who it is for

Salons, clinics, cafés, barbers and any small business that lives on word of mouth — especially owners who have been quoted hundreds a month by review platforms (Birdeye and Podium are reported at roughly $299–$399/month on annual contracts) just to ask customers for reviews.

## How to use

1. Open the [live demo](https://virabuilds.github.io/review-request-kit/).
2. Replace the sample with your business name and your Google review link **or** Place ID (the page explains how to find it).
3. Pick a card theme and size, then **Print card**. Test-scan the printed QR with your phone before printing a batch.
4. Copy a WhatsApp / SMS / email template, or use an “Open” button to prefill a draft — then press send yourself.
5. When reviews arrive, copy a reply template and personalise it before posting.

## Honest limits

- **Sends nothing automatically.** Every message is copy-and-send by you; “Open” buttons only prefill a draft in your own app.
- **No review gating.** Ask every customer the same way. Never filter out unhappy customers, and never offer incentives for positive reviews — both break Google policy and can get reviews removed.
- **No fake reviews.** This kit only helps you ask real customers and reply politely.
- **Your data stays in your browser** (`localStorage`). Clearing site data erases it — use JSON export for a backup. Nothing is uploaded anywhere.
- **Test the QR before printing a batch** — Google can change how review links behave.
- This is a small free tool, not a review-management platform: no monitoring, no analytics, no multi-location dashboards.

## Run it yourself

It is a static site with no build step and no dependencies: `index.html`, `styles.css`, `app.js`. Open `index.html` in a browser, or serve the folder with any static host (GitHub Pages works as-is).

## License

MIT — see [LICENSE](LICENSE).

## Donate

If this kit saved you a subscription, tips are welcome:

- **TON:** `UQAdlJHWw-2wkhmYEQDVb-bfsNdwKEFfF5T4MtuBSw5GJrdD`
- **EVM:** `0xf38cAF0757B611fD625cA2c392b24D79025D62c9`
