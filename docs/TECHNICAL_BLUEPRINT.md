# CoffeeAsl — Technical Blueprint
Version: 1.1
Status: Target architecture — backend not yet approved
Branch: feat/store-foundation

## Current delivery gate: MVP first

The current deliverable is a responsive single-page storefront served from `index.html`, styled in `style.css` and powered by `script.js`. It includes a rotating image hero, custom filter popovers, scroll-to-section navigation, dark/light themes, and PWA manifest/service-worker files. The prototype uses sample data and localStorage; it is not a live order system.

**No production backend or database is connected in this stage.** Google Sheets and Google Apps Script are candidates for the next stage, subject to the owner's approval after MVP acceptance. Never enter real customer information into the prototype.

The supplied administrator email is reserved for later server-side allowlisting. It is not embedded in this public repository. A frontend-only admin screen is a demonstrator, not authentication or access control.

MVP validation must cover:
- Store/catalog browsing and filtering.
- Admin-managed product currency (YER/SAR); no customer-facing currency filter, and mixed-currency cart prevention.
- Cart quantity changes and stock checks.
- Test checkout and order creation in local browser data.
- Admin product add/edit/hide and inventory updates.
- Order status changes.
- Influencer discount-code creation and redemption counters.
- Explorer recommendations based only on active, available products.

## 1. Product scope

CoffeeAsl is both:
- A customer-facing specialty coffee storefront and catalog.
- A coffee discovery experience that recommends only active, available products.
- An administration area for products, inventory, orders, promotions, and influencer codes.

Currencies:
- Each product has exactly one selling currency: YER or SAR.
- Never add amounts in different currencies together.
- A cart/order must contain products in one currency only.
- Store monetary values as integer whole currency units for YER/SAR; avoid floating-point arithmetic for money in the production backend.
- No automatic exchange-rate conversion in the first release.

## 2. Target architecture after MVP approval

Frontend:
- GitHub Pages, static HTML/CSS/JavaScript modules.
- Customer pages: home/catalog, product details, cart/checkout, order confirmation, order lookup.
- Admin pages: login, dashboard, products, orders, inventory, discount codes.
- Admin UI is not a security boundary. Every admin operation must be authorized by the backend.

Backend candidate:
- Google Apps Script Web App as the API.
- Google Sheets as the initial data store, only after explicit MVP approval.
- Script Properties hold spreadsheet ID, allowed admin email(s), and configuration. Never put secrets in frontend files or Sheets.
- Public API actions are limited to reading published products and submitting/looking up permitted order data.
- Admin API actions require a verified Google Identity Services ID token and a server-side email allowlist check. Do not rely on a client-side password check or hidden admin URL.
- Use LockService around inventory/order writes and idempotency keys to reduce duplicate orders and overselling.
- Revalidate product status, price, currency, stock, and coupon rules on the server at checkout. Ignore client-submitted totals.

## 3. Repository structure target

```
/
  index.html
  manifest.webmanifest
  sw.js
  asl-icon.svg
  ASL_logo.png
  products.html
  product.html
  cart.html
  checkout.html
  order-success.html
  track-order.html
  admin/
    index.html
    products.html
    orders.html
    discounts.html
  assets/
    images/
    icons/
  css/
    tokens.css
    base.css
    layout.css
    components.css
    pages.css
    responsive.css
  js/
    app.js
    config.js
    api/
      client.js
      products.js
      orders.js
      admin.js
    modules/
      catalog.js
      cart.js
      checkout.js
      explorer.js
      theme.js
      admin-auth.js
      admin-products.js
      admin-orders.js
      admin-discounts.js
    utils/
      money.js
      storage.js
      validation.js
  docs/
    TECHNICAL_BLUEPRINT.md
    API_CONTRACT.md
```

The MVP has been integrated into the site's standard GitHub Pages entry point (`index.html`) and separated into HTML, CSS, and JavaScript files on `feat/store-foundation`. The `main` branch remains unchanged during evaluation.

## 4. Google Sheets data model (proposed)

Use separate sheets with stable header rows. IDs are immutable; do not use row numbers as IDs.

### Products
product_id, slug, name, short_description, description, origin_country, region, process, roast_level, tasting_notes, recommended_brew, weight_grams, price_amount, currency, stock_quantity, stock_status, image_url, is_published, created_at, updated_at

stock_status values: in_stock, out_of_stock, preorder, hidden.
If stock_quantity reaches zero, mark out_of_stock automatically unless an explicit preorder policy is enabled.

### Orders
order_id, idempotency_key, created_at, customer_name, phone, city, address_details, notes, currency, subtotal, discount_amount, delivery_fee, total, coupon_code, influencer_code, order_status, payment_status, source

order_status values: new, confirmed, preparing, shipped, delivered, cancelled.
payment_status values: unpaid, paid, refunded, not_applicable.

### OrderItems
order_item_id, order_id, product_id, product_name_snapshot, unit_price, currency, quantity, line_total

Keep snapshots so later product edits do not rewrite historical orders.

### Discounts
discount_id, code, discount_type, discount_value, currency, minimum_order_amount, starts_at, expires_at, usage_limit, usage_count, is_active, influencer_name, notes

discount_type: percentage or fixed.
Fixed discounts must use the same currency as the order. Percentage discounts are calculated server-side.

### Settings
setting_key, setting_value, updated_at
Use for public store settings only; secrets stay in Script Properties.

### AdminAudit
audit_id, created_at, admin_email, action, entity_type, entity_id, summary
Record product, stock, order-status, and coupon changes.

## 5. API actions (proposed; not implemented)

Public:
- GET_PRODUCTS
- GET_PRODUCT
- CREATE_ORDER
- GET_ORDER_STATUS (requires order ID plus customer phone verification; return minimal information)

Admin (verified Google ID token required and allowlisted):
- ADMIN_DASHBOARD
- ADMIN_LIST_ORDERS
- ADMIN_UPDATE_ORDER_STATUS
- ADMIN_LIST_PRODUCTS
- ADMIN_CREATE_PRODUCT
- ADMIN_UPDATE_PRODUCT
- ADMIN_SET_STOCK
- ADMIN_ARCHIVE_PRODUCT
- ADMIN_LIST_DISCOUNTS
- ADMIN_CREATE_DISCOUNT
- ADMIN_UPDATE_DISCOUNT
- ADMIN_TOGGLE_DISCOUNT

All actions return a consistent envelope:
```json
{ "ok": true, "data": {}, "error": null, "requestId": "..." }
```

## 6. Checkout and inventory rules (production target)

1. Customer adds products and quantities to a persistent cart.
2. Cart stores product IDs and quantities, not trusted prices.
3. API refreshes current product details before checkout.
4. A cart containing multiple currencies cannot be submitted as one order.
5. Customer enters name, phone, city, and delivery details.
6. Customer may apply a coupon; the server validates dates, limits, currency, minimum amount, and active status.
7. Server acquires a lock, rechecks stock, recalculates totals, writes order and item snapshots, decrements stock, increments coupon usage, and stores idempotency result.
8. Return an order reference and confirmation state.
9. Admin changes order status; customer can view limited status using order ID and phone verification.

If order creation fails, do not decrement stock or increment coupon usage. Use a clear error response and allow safe retry with the same idempotency key.

## 7. Admin capabilities (production target)

Dashboard:
- New orders, orders by status, total orders, low-stock products.
- Recent orders and quick status actions.

Products:
- Add, edit, publish/unpublish, archive, set stock quantity.
- Mark out of stock; do not delete products referenced by historical orders.
- Set price and currency per product (YER or SAR).
- Manage images by URL initially.

Orders:
- View order details and item snapshots.
- Update status and payment status.
- Search by order ID, customer phone, and date.
- Keep an audit record for status changes.

Discounts and influencer codes:
- Create unique code, percentage or fixed amount.
- Set start/end dates, minimum order, usage limit, active state.
- Attach influencer name/label.
- Store the code on each order to attribute performance.
- Dashboard reports usage and sales attributed to each code; do not expose customer phone numbers in influencer reports.

## 8. Security, privacy, and reliability

- HTTPS only.
- Verify Google ID tokens on the server and check the configured admin email allowlist.
- Never ship admin credentials, spreadsheet IDs intended as secrets, or API secrets in frontend JavaScript.
- Validate and normalize all input server-side; enforce lengths and allowed enum values.
- Escape user-provided text when rendering HTML.
- Rate-limit public order creation where feasible; use honeypot and minimum-submission-time checks as lightweight spam controls.
- Use request IDs, idempotency keys, LockService, and audit logs.
- Do not expose full order data through public status lookup.
- Restrict spreadsheet sharing to the store owner/admins.
- Apps Script and Sheets are a low-cost candidate backend, not an unlimited high-volume commerce database. Reassess quotas and migration needs as traffic grows.

## 9. MVP acceptance tests

- Responsive layout at 320px, 375px, tablet, and desktop without unintended horizontal scrolling.
- Product can be created with YER or SAR and renders with the correct currency.
- Mixed-currency cart is blocked with an understandable explanation.
- Out-of-stock product cannot be ordered.
- Cart quantity cannot exceed available stock.
- Test checkout creates one local demo order and decrements local demo stock.
- Coupon usage limit and influencer attribution are reflected in local demo data.
- Admin can add/edit/hide products, set stock, view demo orders, and change demo order status.
- Explorer only recommends active and available products.
- No real customer data is entered into localStorage prototype.
- Keyboard navigation, labels, focus visibility, and reduced-motion support work.

## 10. Delivery sequence

Phase 0 — MVP evaluation:
- Build and test the browser-only prototype.
- Collect owner feedback on workflows and UI.
- Correct the scope before committing to a backend.

Phase 1 — Backend decision and foundation:
- Approve Google Sheets + Apps Script or choose another backend.
- Modularize frontend, establish shared tokens/layout, and define API contract.
- Configure server-side admin identity allowlist without publishing the email in frontend files.

Phase 2 — Store:
- Catalog, product detail, real product data, availability, explorer based on actual products.

Phase 3 — Cart and orders:
- Persistent cart, checkout validation, server-side order creation, order confirmation and lookup.

Phase 4 — Admin:
- Secure admin authentication, dashboard, product/inventory management, order workflow.

Phase 5 — Promotions and quality:
- Discount/influencer codes, attribution reports, accessibility/performance tests, release checklist.

Do not merge to main, connect live orders, or publish a production API until MVP acceptance and backend approval are explicit.
