# CoffeeAsl

CoffeeAsl is being rebuilt in stages.

## Current stage: MVP evaluation

Open [index.html](./index.html) on GitHub to review the interactive browser-only prototype.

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
