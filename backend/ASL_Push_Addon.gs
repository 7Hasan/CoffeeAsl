/*
 * ASL Coffee — OneSignal Web Push add-on
 *
 * Copy this file into the existing Apps Script project.
 * Uses the existing ASL_IMAGE_SPREADSHEET_ID from ASL_ImageUpload_Addon.gs.
 *
 * Script Properties required:
 *   ONESIGNAL_APP_ID       - public OneSignal App ID
 *   ONESIGNAL_REST_API_KEY - private OneSignal REST API key (never expose in browser)
 *
 * Public action: imagePushSubscribe (consent is initiated by the user in the browser).
 * Admin actions: imageAdminPushStatus, imageAdminPushSendTest (existing admin session required).
 */

function aslHandlePushSubscribe_(body) {
  const id = String(body && body.subscriptionId || '').trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error('معرّف اشتراك الإشعارات غير صالح.');
  }
  const sheet = aslPushEnsureSheet_();
  const now = new Date();
  const userAgent = String(body.userAgent || '').slice(0, 500);
  const source = 'storefront-web';
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(String);
  const idCol = headers.indexOf('subscription_id');
  let rowNumber = -1;
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][idCol]) === id) { rowNumber = i + 1; break; }
  }
  const record = {
    subscription_id: id,
    status: 'active',
    source: source,
    user_agent: userAgent,
    created_at: rowNumber > 0 ? values[rowNumber - 1][headers.indexOf('created_at')] : now,
    updated_at: now,
    last_seen_at: now
  };
  const row = headers.map(h => record[h] === undefined ? '' : record[h]);
  if (rowNumber > 0) sheet.getRange(rowNumber, 1, 1, headers.length).setValues([row]);
  else sheet.appendRow(row);
  return { ok: true, saved: true, subscriptionId: id };
}

function aslPushEnsureSheet_() {
  const ss = SpreadsheetApp.openById(ASL_IMAGE_SPREADSHEET_ID);
  let sheet = ss.getSheetByName('PushSubscriptions');
  const headers = ['subscription_id', 'status', 'source', 'user_agent', 'created_at', 'updated_at', 'last_seen_at'];
  if (!sheet) {
    sheet = ss.insertSheet('PushSubscriptions');
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  } else {
    const existing = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
    headers.forEach(h => {
      if (existing.indexOf(h) === -1) {
        sheet.getRange(1, sheet.getLastColumn() + 1).setValue(h);
        existing.push(h);
      }
    });
  }
  return sheet;
}

function aslPushAdminStatus_() {
  const sheet = aslPushEnsureSheet_();
  const values = sheet.getDataRange().getValues();
  const headers = values.shift().map(String);
  const col = {};
  headers.forEach((h, i) => col[h] = i);
  const rows = values.map(row => ({
    subscriptionId: String(row[col.subscription_id] || ''),
    status: String(row[col.status] || ''),
    source: String(row[col.source] || ''),
    updatedAt: row[col.updated_at] ? new Date(row[col.updated_at]).toISOString() : ''
  })).filter(x => x.subscriptionId);
  const active = rows.filter(x => x.status === 'active');
  return { ok: true, total: rows.length, active: active.length, subscriptions: rows.slice(-50).reverse() };
}

function aslPushAdminSendTest_(body) {
  const id = String(body && body.subscriptionId || '').trim();
  const title = String(body && body.title || 'اختبار إشعارات أصل').trim().slice(0, 80);
  const message = String(body && body.message || 'تم تفعيل الإشعارات بنجاح.').trim().slice(0, 180);
  if (!id) throw new Error('اختر معرّف اشتراك لإرسال الاختبار.');
  const sheet = aslPushEnsureSheet_();
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(String);
  const idCol = headers.indexOf('subscription_id');
  const statusCol = headers.indexOf('status');
  const exists = values.slice(1).some(row => String(row[idCol]) === id && String(row[statusCol]) === 'active');
  if (!exists) throw new Error('الاشتراك غير موجود أو غير نشط.');
  const props = PropertiesService.getScriptProperties();
  const appId = props.getProperty('ONESIGNAL_APP_ID');
  const apiKey = props.getProperty('ONESIGNAL_REST_API_KEY');
  if (!appId || !apiKey) throw new Error('أضف ONESIGNAL_APP_ID وONESIGNAL_REST_API_KEY إلى Script Properties.');
  const payload = {
    app_id: appId,
    target_channel: 'push',
    include_subscription_ids: [id],
    headings: { en: title, ar: title },
    contents: { en: message, ar: message }
  };
  const response = UrlFetchApp.fetch('https://api.onesignal.com/notifications', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Key ' + apiKey },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  const code = response.getResponseCode();
  let result = {};
  try { result = JSON.parse(response.getContentText()); } catch (err) {}
  if (code < 200 || code >= 300 || result.errors) {
    throw new Error('فشل OneSignal (' + code + '): ' + response.getContentText().slice(0, 500));
  }
  return { ok: true, notificationId: result.id || '', recipients: result.recipients || 0 };
}
