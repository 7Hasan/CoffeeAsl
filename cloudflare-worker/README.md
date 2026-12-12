# ASL Coffee API — Cloudflare Worker (foundation)

This Worker is being introduced alongside the existing Apps Script API. It does not replace the live API until catalog, checkout, admin, uploads, backup, and push flows have been migrated and tested.

## Current scope

- `GET /health`: Worker health check.
- `GET /v1/catalog`: read-only public catalog from Google Sheets.
- Compatibility route `GET /api?action=publicCatalog` for a later frontend cutover.
- Google service-account authentication is server-side. No Google credential is shipped to GitHub Pages.

## Google Cloud setup required

1. Create or select a Google Cloud project.
2. Enable **Google Sheets API**.
3. Create a service account and generate a JSON key.
4. Share the existing ASL spreadsheet with the service account's `client_email` as **Viewer** for this read-only phase.
5. In Cloudflare Worker settings, add:
   - Secret: `GOOGLE_SERVICE_ACCOUNT_JSON` — paste the complete service-account JSON.
   - Variable: `GOOGLE_SHEETS_SPREADSHEET_ID` — already set in `wrangler.toml`.
   - Variable: `ALLOWED_ORIGIN` — `https://7hasan.github.io`.

Never commit the service-account JSON or private key to this repository.

## Local/deploy commands

From this directory:

```bash
npm install --save-dev wrangler
npx wrangler login
npx wrangler secret put GOOGLE_SERVICE_ACCOUNT_JSON
npx wrangler deploy
```

The repository does not contain a package manifest yet; run `npm init -y` first if deploying from a fresh local folder, then install Wrangler.

## Verify

- Open `https://YOUR-WORKER.workers.dev/health`.
- Open `https://YOUR-WORKER.workers.dev/v1/catalog`.
- The catalog response should contain `products`, `variants`, `images`, and `origins`.

## Migration safety

Do not remove Apps Script or OneSignal yet. The current Apps Script project also owns private Drive image uploads, payment receipts, admin sessions, backup tasks, and existing order stock reservation. These need explicit replacement designs and acceptance tests before cutover.

## Data access

The current catalog route is read-only. Admin writes and order submission will be added only after the existing sheet headers, base Apps Script router, Drive storage behavior, and admin authentication model are verified.

Cloudflare production branch deployment trigger
