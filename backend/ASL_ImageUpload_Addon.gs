/*
 * ASL private image upload add-on
 * Copy this file into the existing Google Apps Script project (Code.gs or a new .gs file).
 * Do not add tokens or passwords to this source file.
 *
 * After parsing the request body in the existing doPost(e), add this branch BEFORE
 * the existing ASL_API_SECRET check and before routeRequest_(body):
 *   if (String(body && body.action || '').indexOf('image') === 0) {
 *     return jsonOutput_(aslHandleImageAction_(body));
 *   }
 *
 * This is intentional: image actions use their own password/session validation and
 * must not require exposing the general ASL_API_SECRET in the browser.
 *
 * Required Script Properties:
 *   ASL_IMAGE_ADMIN_PASSWORD  - strong private password (12+ characters)
 *   ASL_GITHUB_TOKEN          - fine-grained PAT, Contents: Read and write, this repo only
 *   ASL_GITHUB_OWNER          - 7Hasan
 *   ASL_GITHUB_REPO            - CoffeeAsl
 *   ASL_GITHUB_BRANCH          - feat/store-foundation
 *   ASL_PRIVATE_IMAGE_FOLDER_ID - created by setupAslImageStorage()
 */

const ASL_IMAGE_SPREADSHEET_ID = '19CX0lS1xcfZUQWnkdyg3vkRYSoV-cpdOsc0_WoaLqGw';
const ASL_IMAGE_SITE_BASE = 'https://7hasan.github.io/CoffeeAsl';

function setupAslImageStorage() {
  const props = PropertiesService.getScriptProperties();
  let folderId = props.getProperty('ASL_PRIVATE_IMAGE_FOLDER_ID');
  if (folderId) {
    const existing = DriveApp.getFolderById(folderId);
    Logger.log(JSON.stringify({
      ok: true,
      folderId: folderId,
      folderName: existing.getName(),
      message: 'Existing private image draft folder is ready.'
    }));
    return;
  }

  const folder = DriveApp.createFolder('ASL_PRIVATE_IMAGE_DRAFTS');
  folder.setDescription('Private original images and unpublished drafts for ASL Coffee.');
  props.setProperty('ASL_PRIVATE_IMAGE_FOLDER_ID', folder.getId());

  Logger.log(JSON.stringify({
    ok: true,
    folderId: folder.getId(),
    folderName: folder.getName(),
    message: 'Private image draft folder created. Do not share this folder publicly.'
  }));
}

function aslHandleImageAction_(body) {
  const action = String(body && body.action || '');
  try {
    // Public opt-in endpoint: browser permission is requested only after explicit user action.
    if (action === 'imagePushSubscribe') return aslHandlePushSubscribe_(body);
    if (action === 'imageAdminLogin') return aslImageLogin_(body);

    // Product administration shares the existing, server-validated image session.
    if (action.indexOf('imageAdmin') === 0) {
      aslRequireImageSession_(body.sessionToken);
      return aslHandleProductAdminAction_(body);
    }

    if (action === 'imageDraftUpload') {
      aslRequireImageSession_(body.sessionToken);
      return aslImageDraftUpload_(body);
    }
    if (action === 'imageListDrafts') {
      aslRequireImageSession_(body.sessionToken);
      return aslImageListDrafts_();
    }
    if (action === 'imagePublishDraft') {
      aslRequireImageSession_(body.sessionToken);
      return aslImagePublishDraft_(body);
    }
    return { ok: false, error: 'Unsupported image action.' };
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
}

function aslImageLogin_(body) {
  const props = PropertiesService.getScriptProperties();
  const expected = props.getProperty('ASL_IMAGE_ADMIN_PASSWORD');
  const supplied = String(body && body.password || '');

  if (!expected || expected.length < 12) {
    throw new Error('إعداد كلمة مرور إدارة الصور غير مكتمل في Script Properties.');
  }
  if (!supplied || !aslConstantTimeEquals_(supplied, expected)) {
    throw new Error('كلمة المرور غير صحيحة.');
  }

  const token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('ASL_IMAGE_SESSION_' + token, '1', 21600);

  return {
    ok: true,
    sessionToken: token,
    expiresInSeconds: 21600
  };
}

function aslRequireImageSession_(token) {
  const value = String(token || '');
  if (!value || value.length < 30 ||
      CacheService.getScriptCache().get('ASL_IMAGE_SESSION_' + value) !== '1') {
    throw new Error('انتهت جلسة إدارة الصور. سجّل الدخول مجدداً.');
  }
}

function aslImageDraftUpload_(body) {
  const props = PropertiesService.getScriptProperties();
  const folderId = props.getProperty('ASL_PRIVATE_IMAGE_FOLDER_ID');
  if (!folderId) throw new Error('شغّل setupAslImageStorage أولاً.');

  const mimeType = String(body.mimeType || '').toLowerCase();
  if (['image/webp', 'image/jpeg', 'image/png'].indexOf(mimeType) === -1) {
    throw new Error('صيغة الصورة غير مدعومة.');
  }

  const base64 = String(body.base64 || '');
  if (!base64 || base64.length > 2600000) {
    throw new Error('حجم الصورة بعد الضغط كبير. قلّل حجمها ثم حاول مجدداً.');
  }

  const bytes = Utilities.base64Decode(base64);
  const extension = mimeType === 'image/webp' ? 'webp' : (mimeType === 'image/png' ? 'png' : 'jpg');
  const safeBase = String(body.fileName || 'asl-image')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'asl-image';
  const fileName = safeBase + '-' + Utilities.getUuid().slice(0, 8) + '.' + extension;
  const blob = Utilities.newBlob(bytes, mimeType, fileName);
  const folder = DriveApp.getFolderById(folderId);
  const file = folder.createFile(blob);
  file.setDescription('ASL_IMAGE_DRAFT');

  return {
    ok: true,
    draft: {
      id: file.getId(),
      name: file.getName(),
      size: file.getSize()
    }
  };
}

function aslImageListDrafts_() {
  const props = PropertiesService.getScriptProperties();
  const folderId = props.getProperty('ASL_PRIVATE_IMAGE_FOLDER_ID');
  if (!folderId) throw new Error('شغّل setupAslImageStorage أولاً.');

  const files = DriveApp.getFolderById(folderId).getFiles();
  const drafts = [];
  while (files.hasNext()) {
    const file = files.next();
    if (file.getDescription() !== 'ASL_IMAGE_DRAFT') continue;
    drafts.push({
      id: file.getId(),
      name: file.getName(),
      size: file.getSize(),
      createdAt: Utilities.formatDate(file.getDateCreated(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm')
    });
  }
  drafts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { ok: true, drafts: drafts };
}

function aslImagePublishDraft_(body) {
  const props = PropertiesService.getScriptProperties();
  const folderId = props.getProperty('ASL_PRIVATE_IMAGE_FOLDER_ID');
  const token = props.getProperty('ASL_GITHUB_TOKEN');
  const owner = props.getProperty('ASL_GITHUB_OWNER');
  const repo = props.getProperty('ASL_GITHUB_REPO');
  const branch = props.getProperty('ASL_GITHUB_BRANCH') || 'feat/store-foundation';

  if (!folderId) throw new Error('مجلد المسودات الخاصة غير مضبوط.');
  if (!token || !owner || !repo) throw new Error('إعداد GitHub غير مكتمل في Script Properties.');

  const draftId = String(body.draftId || '');
  const productId = String(body.productId || '');
  if (!draftId || !productId) throw new Error('اختر صورة ومنتجاً صالحين.');

  const file = DriveApp.getFileById(draftId);
  if (file.getDescription() !== 'ASL_IMAGE_DRAFT') {
    throw new Error('هذه الصورة ليست مسودة صالحة أو سبق نشرها.');
  }

  const productSheet = SpreadsheetApp.openById(ASL_IMAGE_SPREADSHEET_ID).getSheetByName('Products');
  if (!productSheet) throw new Error('جدول Products غير موجود.');
  const productValues = productSheet.getDataRange().getValues();
  const productHeaders = productValues.shift().map(String);
  const productIdIndex = productHeaders.indexOf('product_id');
  const productStatusIndex = productHeaders.indexOf('status');
  const productNameIndex = productHeaders.indexOf('name');
  const productRow = productValues.find(row => String(row[productIdIndex]) === productId);
  if (!productRow || (productStatusIndex >= 0 && String(productRow[productStatusIndex]).toLowerCase() !== 'active')) {
    throw new Error('المنتج غير موجود أو غير منشور في جدول Products.');
  }

  const mimeType = file.getMimeType();
  const extension = mimeType === 'image/webp' ? 'webp' : (mimeType === 'image/png' ? 'png' : 'jpg');
  if (['image/webp', 'image/jpeg', 'image/png'].indexOf(mimeType) === -1) {
    throw new Error('صيغة الملف المخزن غير مدعومة للنشر.');
  }

  const path = 'assets/images/products/' + productId + '-' + Utilities.getUuid().slice(0, 10) + '.' + extension;
  const bytes = file.getBlob().getBytes();
  const content = Utilities.base64Encode(bytes);
  const apiUrl = 'https://api.github.com/repos/' + encodeURIComponent(owner) + '/' +
    encodeURIComponent(repo) + '/contents/' + path.split('/').map(encodeURIComponent).join('/');

  const githubResponse = UrlFetchApp.fetch(apiUrl, {
    method: 'put',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    payload: JSON.stringify({
      message: 'Add product image ' + productId,
      content: content,
      branch: branch
    }),
    muteHttpExceptions: true
  });

  const githubCode = githubResponse.getResponseCode();
  const githubBody = githubResponse.getContentText();
  if (githubCode !== 201 && githubCode !== 200) {
    throw new Error('فشل رفع الصورة إلى GitHub (' + githubCode + '): ' + githubBody.slice(0, 500));
  }

  const imageUrl = ASL_IMAGE_SITE_BASE + '/' + path;
  const imageSheet = SpreadsheetApp.openById(ASL_IMAGE_SPREADSHEET_ID).getSheetByName('ProductImages');
  if (!imageSheet) throw new Error('جدول ProductImages غير موجود.');

  const allValues = imageSheet.getDataRange().getValues();
  const headers = allValues[0].map(h => String(h).trim());
  const col = {};
  headers.forEach((h, i) => col[h] = i);

  ['image_id', 'product_id', 'variant_id', 'image_url', 'alt_text', 'is_primary', 'sort_order', 'status']
    .forEach(key => { if (col[key] === undefined) throw new Error('عمود مفقود في ProductImages: ' + key); });

  const isPrimary = body.isPrimary === true || String(body.isPrimary) === 'true';
  if (isPrimary) {
    for (let i = 1; i < allValues.length; i++) {
      if (String(allValues[i][col.product_id]) === productId) {
        imageSheet.getRange(i + 1, col.is_primary + 1).setValue(false);
      }
    }
  }

  const productName = productNameIndex >= 0 ? String(productRow[productNameIndex]) : productId;
  const altText = aslSafeImageCell_(String(body.altText || (productName + ' - صورة المنتج')).slice(0, 180));
  const existingForProduct = allValues.slice(1).filter(row => String(row[col.product_id]) === productId).length;
  const record = {
    image_id: 'IMG-' + Date.now() + '-' + Utilities.getUuid().slice(0, 6),
    product_id: productId,
    variant_id: '',
    image_url: imageUrl,
    alt_text: altText,
    is_primary: isPrimary,
    sort_order: existingForProduct + 1,
    status: 'active'
  };

  const newRow = headers.map(header => record[header] !== undefined ? record[header] : '');
  imageSheet.getRange(imageSheet.getLastRow() + 1, 1, 1, headers.length).setValues([newRow]);
  file.setDescription('ASL_IMAGE_PUBLISHED:' + imageUrl);

  return {
    ok: true,
    imageUrl: imageUrl,
    image: record,
    message: 'Image published and linked to product.'
  };
}

function aslSafeImageCell_(value) {
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function aslConstantTimeEquals_(a, b) {
  a = String(a);
  b = String(b);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
