# CoffeeAsl

CoffeeAsl is being rebuilt in stages.

## Current stage: MVP evaluation

The site entry point is [`index.html`](./index.html), with styles in [`style.css`](./style.css) and application logic in [`script.js`](./script.js). To publish the preview, select `feat/store-foundation` and `/(root)` in **Settings → Pages → Deploy from a branch**. The expected Pages address is https://7hasan.github.io/CoffeeAsl/.

The MVP demonstrates:
- Product catalog and filters.
- YER/SAR product pricing.
- Single-currency cart behavior.
- Demo checkout and order status workflow.
- Product and stock management.
- Influencer discount codes.
- Coffee explorer recommendations based on available products.

**Important:** the MVP uses sample data stored in the current browser's localStorage. It is not a live store, does not send orders, and has no secure admin authentication. Do not enter real customer information.

## Backend decision

Google Sheets + Google Apps Script are proposed for the next phase, but will only be implemented after the MVP is reviewed and approved.

See [Technical Blueprint](./docs/TECHNICAL_BLUEPRINT.md).

## Development branch

Current work is isolated in `feat/store-foundation`. The `main` branch is intentionally left unchanged while the prototype is evaluated.
