# ASL image management

The admin uses one product editor for product details, variants, stock, prices, and images. Unpublished originals stay private in Google Drive. Publishing copies an image into the GitHub Pages branch and links it to the product in Google Sheets.

## 1. Apps Script files

The existing Apps Script project should contain:

- The original `Code.gs` and its catalog/database functions.
- `ASL_ImageUpload_Addon.gs`.
- The latest `ASL_ProductAdmin_Addon.gs`.

Copy the latest add-on files from this repository when they change. Do not replace the base `Code.gs`.

In the existing `doPost(e)`, after parsing the JSON body and before the `ASL_API_SECRET` check / `routeRequest_(body)`, ensure this image-action route exists:

```javascript
if (String(body && body.action || '').indexOf('image') === 0) {
  return jsonOutput_(aslHandleImageAction_(body));
}
```

The product, variant, image, and order administration actions use the same server-verified image admin session. Never expose the general `ASL_API_SECRET` to the browser.

## 2. Private image draft folder

Run `setupAslImageStorage()` once from the Apps Script editor and approve Google Drive permission. It creates a private folder and records its ID in Script Properties. Do not share this folder.

## 3. Required Script Properties

Apps Script → Project Settings → Script Properties:

| Property | Value |
|---|---|
| `ASL_IMAGE_ADMIN_PASSWORD` | A unique strong password, preferably 16+ characters. Do not send it in chat or commit it to GitHub. |
| `ASL_GITHUB_TOKEN` | A fine-grained GitHub token for only `7Hasan/CoffeeAsl`, with Contents: Read and write. |
| `ASL_GITHUB_OWNER` | `7Hasan` |
| `ASL_GITHUB_REPO` | `CoffeeAsl` |
| `ASL_GITHUB_BRANCH` | `feat/store-foundation` |

The add-on creates `ASL_PRIVATE_IMAGE_FOLDER_ID` automatically.

## 4. Deploy the Apps Script update

Choose **Deploy → Manage deployments → Edit → New version → Deploy**. Keep the same web app URL used by the storefront and admin panel.

## 5. Use the admin panel

1. Open `/admin.html`.
2. Enter the password stored in `ASL_IMAGE_ADMIN_PASSWORD`. Login is the first screen of the admin panel.
3. The **المنتجات والمخزون** section is the unified product editor.
4. Edit a product to load its data, all existing weight options, and published photos.
5. Add an amount and choose **جم** or **كجم** for each weight. The system stores canonical grams and generates the display label, such as `250 جم` or `1 كجم`.
6. Upload photos inside the same product form. Uploaded drafts remain private until you choose to publish them.
7. The product must be active before its photo can be published.

The admin list provides a single edit action for all product details, variants, and photos. There is no separate images tab or separate variants form.

## Security notes

- Never put the GitHub token or admin password in HTML, JavaScript, or GitHub.
- Login is verified on Apps Script and uses a server-side expiring session.
- Original image files and unpublished drafts remain private in Drive.
- A published product image is public by design because it is served from GitHub Pages.
- The admin UI sends simple `text/plain` POST requests to the Apps Script endpoint.
