# ASL checkout and payment receipt setup

This document completes the order and payment-proof flow used by the storefront. Checkout recalculates prices and stock on Apps Script; customers cannot choose or submit their own unit prices.

## What this adds

- Customer submits contact and delivery details with a required JPG, PNG, or WebP payment receipt.
- Apps Script validates the current product, variant, price, currency, and stock against Google Sheets.
- The receipt is stored in a private Google Drive folder named `ASL_PRIVATE_PAYMENT_RECEIPTS`. It is not made public and has no public sharing link.
- The `Orders` and `OrderItems` sheets are created automatically if missing.
- The requested stock is reserved when the order is accepted and the order enters `pending_payment_review`.
- Admin can view the private receipt and update the order status. Cancelling an order releases its reserved stock.

## 1. Update Apps Script files

Open the existing Apps Script project connected to `ASL_COFFEE_DATABASE`.

1. Add a new script file named `ASL_Orders_Addon.gs`.
2. Copy the complete contents of [backend/ASL_Orders_Addon.gs](../backend/ASL_Orders_Addon.gs) into it.
3. Open the existing `ASL_ProductAdmin_Addon.gs` and replace its contents with the updated file from [backend/ASL_ProductAdmin_Addon.gs](../backend/ASL_ProductAdmin_Addon.gs). This adds the protected admin actions for listing orders, viewing receipts, changing order status, and setting a product's primary image.
4. Keep the existing `Code.gs`, `ASL_ImageUpload_Addon.gs`, spreadsheet functions, Script Properties, and deployments. Do not replace the base `Code.gs`.

## 2. Add the public order route to the existing doPost

In the existing `doPost(e)`, find where the request body is parsed, for example:

```javascript
const body = JSON.parse(e.postData.contents);
```

Immediately after parsing the body, and before the `ASL_API_SECRET` check and before `routeRequest_(body)`, add:

```javascript
if (String(body && body.action || '') === 'orderSubmit') {
  return jsonOutput_(aslHandlePublicOrder_(body));
}
```

Keep the existing image-action route as it is. Do not add `ASL_API_SECRET` to the storefront JavaScript. The public order endpoint only accepts product and variant IDs plus quantities; the server obtains the final prices and stock from Google Sheets.

## 3. Create the private receipts folder

Run `setupAslOrderStorage()` once from the Apps Script editor and approve the Drive permission. The function creates a private folder and stores its ID in Script Properties. The add-on can also create it automatically when the first order arrives.

Do not share the folder publicly. Admins who can access the Apps Script owner's Drive will be able to view the original files; the admin UI fetches a receipt only after validating the existing admin session.

No new API secret or password property is required for orders.

## 4. Deploy the Apps Script update

1. Choose **Deploy → Manage deployments**.
2. Edit the existing web app deployment.
3. Choose **New version**, then **Deploy**.
4. Keep the same web app URL used by the storefront and admin panel.

## 5. Verify the flow

1. Open the storefront and add an available product to the cart.
2. Continue to checkout and submit the required customer details plus a payment-receipt image.
3. In Google Sheets, confirm that an `Orders` row and corresponding `OrderItems` rows were created. The initial status should be `pending_payment_review`.
4. Confirm a private Drive receipt file was created in `ASL_PRIVATE_PAYMENT_RECEIPTS`.
5. Open `admin.html`, sign in, and open **الطلبات**. Use **عرض السند** to view the receipt.
6. After checking the transfer, change the status to `payment_verified`, then to `confirmed` when ready to accept the order for preparation.

## Important stock behavior

Stock is reserved when a valid order and receipt are accepted, not when payment is verified. If an order is cancelled, the reserved quantity is returned to stock. Verify that cancellation is used only when the order should no longer hold stock.
