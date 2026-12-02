# ASL Coffee — Technical Blueprint

## Current prototype

The customer storefront is a responsive one-page experience in `index.html`, `style.css`, and `script.js`. The administration UI is a separate route in `admin.html`, `admin.css`, and `admin.js`.

### Customer experience
- Product collection, custom origin/availability filters, cart and local demo checkout.
- Product currency is admin-managed; no customer-facing currency filter.
- Four-step taste quiz: acidity, sweetness, flavor group, and body.
- Product matching uses structured `tasteProfile` values. Quiz responses are stored locally for prototype analytics.
- Square 1:1 campaign cards with CSS-built dimensional coffee artwork and carousel controls.
- Dark/light theme and PWA support.

### Separate administration preview
- Route: `/admin.html`.
- Overview metrics, best-selling products based on order line quantities, order status breakdown, inventory, discount codes, and taste-quiz answer analytics.
- The preview reads the same localStorage keys as the customer storefront on the same origin.

### Security limitation — do not treat preview as production
GitHub Pages is static hosting. The preview gate is not authentication and must not be represented as secure username/password protection. Never place credentials or password hashes in client-side JavaScript. Before production, deploy a backend authentication service that:
1. Verifies usernames/passwords server-side using a modern password hash (Argon2id or bcrypt).
2. Uses secure, HttpOnly, SameSite cookies and CSRF protection where applicable.
3. Enforces authorization on every admin API endpoint.
4. Applies rate limits, login throttling, audit logs, and secure password reset.
5. Keeps secrets and the admin allowlist outside the public repository.

## Google Sheets integration — future phase only

The quiz's current `tasteProfile` structure is ready to map to a central data source. In the next backend phase, Google Sheets may hold:
- Products: identity, price, currency, stock, active status, roast/process, flavor notes, and taste profile.
- QuizQuestions: question key, display text, option key, and labels.
- QuizMappings: answer combinations or weighted profile rules and their recommended product IDs.
- QuizResponses: timestamp, selected answers, result IDs, and consent/analytics metadata where appropriate.
- Orders and OrderItems: validated server-side price snapshots, quantities, status, and currency.

The browser must call a backend endpoint. Do not expose Google Apps Script credentials or write directly to Sheets from public JavaScript. Matching should be performed server-side against the latest published mapping, with a local fallback only for offline/demo mode.

## PWA
`manifest.webmanifest` and `sw.js` cache the storefront and admin preview shell. PWA offline support does not make localStorage shared or secure.

## Deploy
GitHub Pages branch: `feat/store-foundation`, folder `/(root)`.
