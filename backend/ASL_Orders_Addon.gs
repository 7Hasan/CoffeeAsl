/*
 * ASL Coffee — public order submission and private payment receipts.
 *
 * Copy this file into the SAME Apps Script project that contains:
 *   - the existing Code.gs (jsonOutput_, doGet, doPost, saveRecord_, etc.)
 *   - ASL_ImageUpload_Addon.gs
 *   - ASL_ProductAdmin_Addon.gs
 *
 * In the existing doPost(e), after parsing body and BEFORE the general
 * ASL_API_SECRET check, add:
 *
 *   if (String(body && body.action || '') === 'orderSubmit') {
 *     return jsonOutput_(aslHandlePublicOrder_(body));
 *   }
 *
 * Admin actions are routed through the existing imageAdmin* session flow.
 * This add-on creates Orders and OrderItems sheets if they do not exist.
 * Payment receipts are stored in a private Drive folder; no public link is made.
 */

const ASL_ORDER_HEADERS_ = [
  'order_id', 'created_at', 'customer_name', 'phone', 'city', 'address',
  'notes', 'currency', 'subtotal', 'total', 'status',
  'payment_receipt_file_id', 'payment_receipt_file_name',
  'payment_receipt_mime_type', 'stock_reserved', 'payment_verified_at'
];

const ASL_ORDER_ITEM_HEADERS_ = [
  'item_id', 'order_id', 'product_id', 'variant_id',
  'product_name', 'variant_name', 'weight_grams',
  'unit_price', 'currency', 'quantity', 'line_total'
];

function setupAslOrderStorage() {
  const folder = aslOrderReceiptFolder_();
  Logger.log(JSON.stringify({
    ok: true,
    folderId: folder.getId(),
    folderName: folder.getName(),
    access: 'Private — no visitor sharing enabled'
  }));
}

function aslHandlePublicOrder_(body) {
  try {
    return aslSubmitPublicOrder_(body || {});
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
}

function aslSubmitPublicOrder_(body) {
  const customer = body.customer || {};
  const itemsInput = Array.isArray(body.items) ? body.items : [];
  if (!itemsInput.length || itemsInput.length > 30) {
    throw new Error('السلة فارغة أو تحتوي على عدد كبير من العناصر.');
  }

  const customerRecord = {
    customer_name: aslOrderText_(customer.name, 'اسم العميل', 70, false),
    phone: aslOrderText_(customer.phone, 'رقم الهاتف', 24, false),
    city: aslOrderText_(customer.city, 'المدينة / المنطقة', 70, false),
    address: aslOrderText_(customer.address, 'العنوان التفصيلي', 180, false),
    notes: aslOrderText_(customer.notes || '', 'الملاحظات', 500, true)
  };

  const receipt = body.receipt || {};
  const mimeType = String(receipt.mimeType || '').toLowerCase();
  const isPdf = mimeType === 'application/pdf';
  if (!isPdf && ['image/webp', 'image/jpeg', 'image/png'].indexOf(mimeType) === -1) {
    throw new Error('أرفق سند دفع بصيغة PDF أو JPG أو PNG أو WebP.');
  }
  const base64 = String(receipt.base64 || '');
  if (!base64 || base64.length > 7000000) throw new Error('ملف السند غير موجود أو أكبر من الحجم المسموح.');
  const receiptBytes = Utilities.base64Decode(base64);
  const maxBytes = isPdf ? 5 * 1024 * 1024 : 1800000;
  if (!receiptBytes.length || receiptBytes.length > maxBytes) throw new Error(isPdf ? 'حجم ملف PDF يجب ألا يتجاوز 5MB.' : 'حجم الصورة بعد الضغط يجب ألا يتجاوز 1.8MB.');
  if (isPdf && Utilities.newBlob(receiptBytes).getDataAsString().slice(0, 5) !== '%PDF-') throw new Error('محتوى ملف PDF غير صالح. أعد اختيار الملف.');

  const normalizedItems = aslOrderNormalizeItems_(itemsInput);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('النظام مشغول باستقبال طلب آخر. حاول مرة أخرى.');

  let receiptFile = null;
  let orderRow = 0;
  const insertedItemRows = [];
  const stockChanges = [];
  try {
    const ss = SpreadsheetApp.openById(ASL_IMAGE_SPREADSHEET_ID);
    const orderInfo = aslOrderEnsureSheet_(ss, 'Orders', ASL_ORDER_HEADERS_);
    const itemInfo = aslOrderEnsureSheet_(ss, 'OrderItems', ASL_ORDER_ITEM_HEADERS_);
    const productInfo = aslOrderSheetRows_(ss.getSheetByName('Products'));
    const variantInfo = aslOrderSheetRows_(ss.getSheetByName('ProductVariants'));

    if (!productInfo.rows.length || !variantInfo.rows.length) {
      throw new Error('لا توجد منتجات وأوزان مسجلة في قاعدة البيانات.');
    }

    const products = {};
    productInfo.rows.forEach(row => {
      products[String(row.data.product_id)] = row.data;
    });
    const variants = {};
    variantInfo.rows.forEach(row => {
      variants[String(row.data.variant_id)] = row;
    });

    let currency = '';
    let subtotal = 0;
    const orderItems = [];
    normalizedItems.forEach(item => {
      const product = products[item.product_id];
      const variantRow = variants[item.variant_id];
      if (!product || String(product.status).toLowerCase() !== 'active') {
        throw new Error('أحد المنتجات لم يعد متاحًا. حدّث الصفحة وراجع السلة.');
      }
      if (!variantRow || String(variantRow.data.product_id) !== item.product_id ||
          String(variantRow.data.status).toLowerCase() !== 'active') {
        throw new Error('أحد خيارات الوزن لم يعد متاحًا. حدّث الصفحة وراجع السلة.');
      }
      const price = Number(variantRow.data.price);
      const stock = Number(variantRow.data.stock_quantity);
      const itemCurrency = String(variantRow.data.currency || '').toUpperCase();
      if (!Number.isFinite(price) || price < 0 || !Number.isFinite(stock) || stock < item.quantity) {
        throw new Error('المخزون غير كافٍ لأحد الخيارات المطلوبة.');
      }
      if (['YER', 'SAR'].indexOf(itemCurrency) === -1) {
        throw new Error('عملة أحد المنتجات غير صالحة.');
      }
      if (currency && currency !== itemCurrency) {
        throw new Error('لا يمكن جمع عملتين مختلفتين في طلب واحد.');
      }
      currency = itemCurrency;
      const productName = String(product.name || item.product_id);
      const variantName = String(variantRow.data.variant_name || (variantRow.data.weight_grams + ' جم'));
      const lineTotal = price * item.quantity;
      subtotal += lineTotal;
      orderItems.push({
        item_id: 'ITEM-' + Utilities.getUuid().replace(/-/g, '').slice(0, 16).toUpperCase(),
        order_id: '',
        product_id: item.product_id,
        variant_id: item.variant_id,
        product_name: productName,
        variant_name: variantName,
        weight_grams: Number(variantRow.data.weight_grams || 0),
        unit_price: price,
        currency: currency,
        quantity: item.quantity,
        line_total: lineTotal,
        variant_row: variantRow,
        stock_before: stock
      });
    });

    const orderId = 'ASL-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd') +
      '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 6).toUpperCase();
    const folder = aslOrderReceiptFolder_();
    const safeName = String(receipt.fileName || 'payment-receipt')
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .slice(0, 70) || 'payment-receipt';
    const extension = mimeType === 'application/pdf' ? 'pdf' : (mimeType === 'image/webp' ? 'webp' : (mimeType === 'image/png' ? 'png' : 'jpg'));
    receiptFile = folder.createFile(Utilities.newBlob(receiptBytes, mimeType, orderId + '-' + safeName.replace(/\.[^.]+$/, '') + '.' + extension));
    receiptFile.setDescription('ASL_PRIVATE_PAYMENT_RECEIPT:' + orderId);

    // Reserve available stock while the payment receipt is reviewed.
    orderItems.forEach(item => {
      const row = item.variant_row;
      const stockCol = row.headers.indexOf('stock_quantity');
      if (stockCol < 0) throw new Error('عمود المخزون غير موجود في ProductVariants.');
      row.sheet.getRange(row.rowNumber, stockCol + 1).setValue(item.stock_before - item.quantity);
      stockChanges.push({ sheet: row.sheet, rowNumber: row.rowNumber, column: stockCol + 1, before: item.stock_before });
      const updatedCol = row.headers.indexOf('updated_at');
      if (updatedCol >= 0) row.sheet.getRange(row.rowNumber, updatedCol + 1).setValue(new Date());
    });

    const orderRecord = {
      order_id: orderId,
      created_at: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss'),
      customer_name: customerRecord.customer_name,
      phone: customerRecord.phone,
      city: customerRecord.city,
      address: customerRecord.address,
      notes: customerRecord.notes,
      currency: currency,
      subtotal: subtotal,
      total: subtotal,
      status: 'pending_payment_review',
      payment_receipt_file_id: receiptFile.getId(),
      payment_receipt_file_name: receiptFile.getName(),
      payment_receipt_mime_type: mimeType,
      stock_reserved: true,
      payment_verified_at: ''
    };

    orderRow = aslOrderAppend_(orderInfo, orderRecord);
    orderItems.forEach(item => {
      item.order_id = orderId;
      delete item.variant_row;
      delete item.stock_before;
      insertedItemRows.push(aslOrderAppend_(itemInfo, item));
    });

    return {
      ok: true,
      orderId: orderId,
      status: 'pending_payment_review',
      total: subtotal,
      currency: currency,
      message: 'تم استلام الطلب وسند الدفع بنجاح.'
    };
  } catch (err) {
    // Restore any stock already reserved and remove partially written order data.
    stockChanges.reverse().forEach(change => {
      try { change.sheet.getRange(change.rowNumber, change.column).setValue(change.before); } catch (_) {}
    });
    try {
      if (orderRow) SpreadsheetApp.openById(ASL_IMAGE_SPREADSHEET_ID).getSheetByName('Orders').deleteRow(orderRow);
    } catch (_) {}
    try {
      const sheet = SpreadsheetApp.openById(ASL_IMAGE_SPREADSHEET_ID).getSheetByName('OrderItems');
      insertedItemRows.reverse().forEach(rowNumber => { try { sheet.deleteRow(rowNumber); } catch (_) {} });
    } catch (_) {}
    try { if (receiptFile) receiptFile.setTrashed(true); } catch (_) {}
    throw err;
  } finally {
    lock.releaseLock();
  }
}

function aslOrderNormalizeItems_(items) {
  const combined = {};
  items.forEach(item => {
    const productId = String(item && item.product_id || '').trim();
    const variantId = String(item && item.variant_id || '').trim();
    const quantity = Number(item && item.quantity);
    if (!/^[A-Za-z0-9_-]{2,60}$/.test(productId) ||
        !/^[A-Za-z0-9_-]{2,70}$/.test(variantId) ||
        !Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      throw new Error('بيانات أحد عناصر السلة غير صالحة.');
    }
    const key = productId + '|' + variantId;
    if (!combined[key]) combined[key] = { product_id: productId, variant_id: variantId, quantity: 0 };
    combined[key].quantity += quantity;
    if (combined[key].quantity > 100) throw new Error('الكمية المطلوبة كبيرة جدًا.');
  });
  return Object.keys(combined).map(key => combined[key]);
}

function aslAdminGetOrders_() {
  const ss = SpreadsheetApp.openById(ASL_IMAGE_SPREADSHEET_ID);
  const orderInfo = aslOrderEnsureSheet_(ss, 'Orders', ASL_ORDER_HEADERS_);
  const itemInfo = aslOrderEnsureSheet_(ss, 'OrderItems', ASL_ORDER_ITEM_HEADERS_);
  const orders = aslOrderReadObjects_(orderInfo).map(order => {
    order.items = [];
    return order;
  });
  const byId = {};
  orders.forEach(order => { byId[String(order.order_id)] = order; });
  aslOrderReadObjects_(itemInfo).forEach(item => {
    if (byId[String(item.order_id)]) byId[String(item.order_id)].items.push(item);
  });
  orders.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return { ok: true, orders: orders };
}

function aslAdminGetPaymentReceipt_(orderId) {
  const id = String(orderId || '').trim();
  if (!id) throw new Error('رقم الطلب مطلوب.');
  const ss = SpreadsheetApp.openById(ASL_IMAGE_SPREADSHEET_ID);
  const orderInfo = aslOrderEnsureSheet_(ss, 'Orders', ASL_ORDER_HEADERS_);
  const order = aslOrderReadObjects_(orderInfo).find(x => String(x.order_id) === id);
  if (!order || !order.payment_receipt_file_id) throw new Error('سند الدفع غير موجود لهذا الطلب.');
  const file = DriveApp.getFileById(String(order.payment_receipt_file_id));
  if (file.getDescription() !== 'ASL_PRIVATE_PAYMENT_RECEIPT:' + id) {
    throw new Error('تعذر التحقق من ملف السند المرتبط بالطلب.');
  }
  const mimeType = file.getMimeType();
  if (['application/pdf', 'image/webp', 'image/jpeg', 'image/png'].indexOf(mimeType) === -1) throw new Error('صيغة ملف السند غير مدعومة.');
  const bytes = file.getBlob().getBytes();
  const maxBytes = mimeType === 'application/pdf' ? 5 * 1024 * 1024 : 1800000;
  if (bytes.length > maxBytes) throw new Error('ملف السند أكبر من الحد المسموح للعرض.');
  return { ok: true, mimeType: mimeType, base64: Utilities.base64Encode(bytes) };
}

function aslAdminSetOrderStatus_(orderId, nextStatus) {
  const id = String(orderId || '').trim();
  const allowed = ['pending_payment_review', 'payment_verified', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled'];
  const status = String(nextStatus || '').trim();
  if (!id || allowed.indexOf(status) === -1) throw new Error('رقم الطلب أو الحالة غير صالح.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('النظام مشغول. حاول تحديث الحالة مرة أخرى.');
  try {
    const ss = SpreadsheetApp.openById(ASL_IMAGE_SPREADSHEET_ID);
    const orderInfo = aslOrderEnsureSheet_(ss, 'Orders', ASL_ORDER_HEADERS_);
    const itemInfo = aslOrderEnsureSheet_(ss, 'OrderItems', ASL_ORDER_ITEM_HEADERS_);
    const order = aslOrderReadObjects_(orderInfo).find(x => String(x.order_id) === id);
    if (!order) throw new Error('الطلب غير موجود.');
    const ordersSheet = orderInfo.sheet;
    const headers = orderInfo.headers;
    const statusCol = headers.indexOf('status') + 1;
    const reservedCol = headers.indexOf('stock_reserved') + 1;
    const wasCancelled = String(order.status) === 'cancelled';
    const willCancel = status === 'cancelled';
    const wasReserved = order.stock_reserved === true || String(order.stock_reserved) === 'true';

    if (!wasCancelled && willCancel && wasReserved) {
      aslOrderChangeReservedStock_(ss, itemInfo, id, 1);
      ordersSheet.getRange(order.__rowNumber, reservedCol).setValue(false);
    } else if (wasCancelled && !willCancel) {
      aslOrderChangeReservedStock_(ss, itemInfo, id, -1);
      ordersSheet.getRange(order.__rowNumber, reservedCol).setValue(true);
    }

    ordersSheet.getRange(order.__rowNumber, statusCol).setValue(status);
    if (status === 'payment_verified') {
      const verifiedCol = headers.indexOf('payment_verified_at') + 1;
      if (verifiedCol > 0) ordersSheet.getRange(order.__rowNumber, verifiedCol).setValue(new Date());
    }
    return { ok: true, orderId: id, status: status };
  } finally {
    lock.releaseLock();
  }
}

function aslOrderChangeReservedStock_(ss, itemInfo, orderId, direction) {
  const items = aslOrderReadObjects_(itemInfo).filter(x => String(x.order_id) === orderId);
  const productVariants = aslOrderSheetRows_(ss.getSheetByName('ProductVariants'));
  const byId = {};
  productVariants.rows.forEach(row => { byId[String(row.data.variant_id)] = row; });
  const changes = [];
  items.forEach(item => {
    const row = byId[String(item.variant_id)];
    if (!row) throw new Error('تعذر العثور على وزن أحد عناصر الطلب.');
    const stock = Number(row.data.stock_quantity);
    const qty = Number(item.quantity);
    if (!Number.isFinite(stock) || !Number.isInteger(qty) || qty < 1) throw new Error('بيانات المخزون غير صالحة.');
    if (direction < 0 && stock < qty) throw new Error('المخزون الحالي لا يكفي لإعادة تفعيل هذا الطلب.');
    changes.push({ row: row, next: stock + (direction * qty), old: stock });
  });
  changes.forEach(change => {
    const col = change.row.headers.indexOf('stock_quantity') + 1;
    change.row.sheet.getRange(change.row.rowNumber, col).setValue(change.next);
  });
}

function aslOrderReceiptFolder_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('ASL_PRIVATE_PAYMENT_RECEIPT_FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (_) {}
  }
  const folder = DriveApp.createFolder('ASL_PRIVATE_PAYMENT_RECEIPTS');
  folder.setDescription('Private payment receipt images submitted with ASL Coffee orders. Never share publicly.');
  props.setProperty('ASL_PRIVATE_PAYMENT_RECEIPT_FOLDER_ID', folder.getId());
  return folder;
}

function aslOrderEnsureSheet_(ss, name, requiredHeaders) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0 || sheet.getLastColumn() === 0) {
    sheet.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);
  }
  let headers = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getValues()[0].map(x => String(x).trim());
  const missing = requiredHeaders.filter(header => headers.indexOf(header) === -1);
  if (missing.length) {
    const start = headers.length + 1;
    sheet.getRange(1, start, 1, missing.length).setValues([missing]);
    headers = headers.concat(missing);
  }
  return { sheet: sheet, headers: headers };
}

function aslOrderSheetRows_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return { sheet: sheet, headers: sheet ? sheet.getRange(1,1,1,Math.max(1,sheet.getLastColumn())).getValues()[0].map(String) : [], rows: [] };
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(x => String(x).trim());
  const rows = values.slice(1).map((valuesRow, index) => {
    const data = {};
    headers.forEach((header, col) => { data[header] = valuesRow[col]; });
    return { sheet: sheet, headers: headers, rowNumber: index + 2, data: data };
  });
  return { sheet: sheet, headers: headers, rows: rows };
}

function aslOrderReadObjects_(info) {
  if (info.sheet.getLastRow() < 2) return [];
  const values = info.sheet.getDataRange().getValues();
  const headers = values[0].map(x => String(x).trim());
  return values.slice(1).map((row, index) => {
    const data = {};
    headers.forEach((header, col) => { data[header] = row[col]; });
    if (data.created_at instanceof Date) {
      data.created_at = Utilities.formatDate(data.created_at, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
    }
    data.__rowNumber = index + 2;
    return data;
  });
}

function aslOrderAppend_(info, record) {
  const row = info.headers.map(header => {
    const value = record[header];
    if (value === undefined || value === null) return '';
    if (typeof value === 'string' && /^[=+\-@]/.test(value)) return "'" + value;
    return value;
  });
  info.sheet.appendRow(row);
  return info.sheet.getLastRow();
}

function aslOrderText_(value, label, maxLength, allowEmpty) {
  const text = String(value == null ? '' : value).trim();
  if (!allowEmpty && !text) throw new Error(label + ' مطلوب.');
  if (text.length > maxLength) throw new Error(label + ' أطول من الحد المسموح.');
  return text;
}
