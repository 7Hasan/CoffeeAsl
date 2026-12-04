# ASL image upload workflow

This add-on keeps unpublished originals in a private Google Drive folder. Publishing copies a compressed image into the GitHub Pages branch and creates a ProductImages row in Google Sheets.

## 1. Add the Apps Script code

Copy `ASL_ImageUpload_Addon.gs` into the existing Apps Script project as a new script file.

In the existing `doPost(e)`, find the line that parses the incoming JSON body (usually `const body = JSON.parse(e.postData.contents)`). Immediately AFTER that line, and BEFORE the existing `ASL_API_SECRET` validation and before `routeRequest_(body)`, add:

```javascript
if (String(body && body.action || '').indexOf('image') === 0) {
  return jsonOutput_(aslHandleImageAction_(body));
}
```

This branch is necessary because image actions have their own server-verified password and expiring session. Do not send the general `ASL_API_SECRET` to the browser. Do not replace the existing `doGet`, `doPost`, `routeRequest_`, or any database functions.

## 2. Create the private draft folder

Run `setupAslImageStorage()` once from the Apps Script editor and approve the Google Drive permission. It creates a private folder and stores its ID in Script Properties. Do not share that folder.

## 3. Add Script Properties

Apps Script > Project Settings > Script Properties:

| Property | Value |
|---|---|
| `ASL_IMAGE_ADMIN_PASSWORD` | A unique password of at least 16 characters. Do not send it in chat or commit it to GitHub. |
| `ASL_GITHUB_TOKEN` | A fine-grained GitHub token for only `7Hasan/CoffeeAsl`, with Contents: Read and write. |
| `ASL_GITHUB_OWNER` | `7Hasan` |
| `ASL_GITHUB_REPO` | `CoffeeAsl` |
| `ASL_GITHUB_BRANCH` | `feat/store-foundation` |

The add-on creates `ASL_PRIVATE_IMAGE_FOLDER_ID` automatically.

## 4. Deploy the Apps Script update

Deploy > Manage deployments > Edit > New version > Deploy. Keep Execute as: Me and access: Anyone, as used by the existing read-only catalog endpoint.

## 5. Test

Open `admin.html` on the deployed GitHub Pages site, open **صور المنتجات**, sign in using the password stored in Script Properties, upload a test image, and confirm it appears under private drafts. Only then choose a product and click **نشر وربط بمنتج**.

The image is not public until publishing. Once published, its URL is public by design, while the GitHub token and private Drive original remain inaccessible to visitors.

## Security notes

- Never put the GitHub token or the image admin password in HTML, JavaScript, or GitHub.
- The existing general admin preview gate is still a demo gate; this image workflow has its own server-verified password and expiring server-side session.
- Published GitHub Pages images are public. Private originals remain in Drive.
- Test the Apps Script POST/CORS path before relying on uploads. The admin UI sends simple `text/plain` POST requests to avoid a preflight request.
