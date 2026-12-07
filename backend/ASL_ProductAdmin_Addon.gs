/*
 * ASL Coffee — product administration API add-on
 *
 * Add this file to the SAME Google Apps Script project as Code.gs and
 * ASL_ImageUpload_Addon.gs. It reuses aslRequireImageSession_ and saveRecord_.
 *
 * Browser actions are routed through aslHandleImageAction_ using the
 * imageAdmin* action prefix. Never expose ASL_API_SECRET in browser code.
 */

function aslHandleProductAdminAction_(body) {
  const action = String(body && body.action || '');

  switch (action) {
    case 'imageAdminCatalog':
      return aslGetAdminCatalog_();

    case 'imageAdminSaveProduct':
      return aslAdminSaveProduct_(body.record || {});

    case 'imageAdminSaveVariant':
      return aslAdminSaveVariant_(body.record || {});

    case 'imageAdminSetProductStatus':
      return aslAdminSetProductStatus_(body.productId, body.status);

    case 'imageAdminSetPrimaryImage':
      return aslAdminSetPrimaryImage_(body.imageId);

    case 'imageAdminOrders':
      return aslAdminGetOrders_();

    case 'imageAdminSetOrderStatus':
      return aslAdminSetOrderStatus_(body.orderId, body.status);

    case 'imageAdminGetReceipt':
      return aslAdminGetPaymentReceipt_(body.orderId);

    case 'imageAdminBackupStatus':
      return aslAdminBackupGetStatus_();

    case 'imageAdminBackupConfigure':
      return aslAdminBackupConfigure_({ enabled: body.enabled, intervalUnit: body.intervalUnit, intervalValue: body.intervalValue });

    case 'imageAdminBackupRunNow':
      return aslAdminBackupRunNow_();

    case 'imageAdminPushStatus':
      return aslPushAdminStatus_();

    case 'imageAdminPushSendTest':
      return aslPushAdminSendTest_(body);

    default:
      throw new Error('Unsupported product administration action: ' + action);
  }
}

/**
 * Returns the complete management catalog, including inactive and archived
 * records. Public storefront filtering remains in getPublicCatalog_().
 */
function aslGetAdminCatalog_() {
  return {
    ok: true,
    products: rowsAsObjects_('Products'),
    variants: rowsAsObjects_('ProductVariants'),
    images: rowsAsObjects_('ProductImages'),
    categories: rowsAsObjects_('Categories'),
    origins: rowsAsObjects_('Origins')
  };
}

function aslAdminSaveProduct_(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new Error('بيانات المنتج غير صالحة.');
  }

  const product = {
    product_id: aslAdminText_(record.product_id, 'معرّف المنتج', 60),
    name: aslAdminText_(record.name, 'اسم المنتج', 120),
    slug: aslAdminText_(record.slug, 'الرابط المختصر', 140),
    description: aslAdminText_(record.description || '', 'الوصف', 2000, true),
    category_id: String(record.category_id || '').trim(),
    origin_id: String(record.origin_id || '').trim(),
    process: aslAdminText_(record.process || '', 'طريقة المعالجة', 80, true),
    variety: aslAdminText_(record.variety || '', 'السلالة', 120, true),
    roast_level: aslAdminText_(record.roast_level || '', 'مستوى التحميص', 40, true),
    altitude: aslAdminText_(record.altitude || '', 'الارتفاع', 80, true),
    weight_description: aslAdminText_(record.weight_description || '', 'وصف الوزن', 120, true),
    status: aslAdminStatus_(record.status || 'draft'),
    is_featured: record.is_featured === true || String(record.is_featured) === 'true',
    sort_order: aslAdminNumber_(record.sort_order, 'ترتيب المنتج', 0, 100000, true)
  };

  if (!/^[A-Za-z0-9_-]{2,60}$/.test(product.product_id)) {
    throw new Error('معرّف المنتج يجب أن يتكون من أحرف إنجليزية وأرقام وشرطة فقط.');
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product.slug)) {
    throw new Error('الرابط المختصر يجب أن يكون بالإنجليزية الصغيرة ويفصل بين كلماته بشرطة.');
  }

  if (product.category_id &&
      !rowsAsObjects_('Categories').some(x => String(x.category_id) === product.category_id)) {
    throw new Error('التصنيف المحدد غير موجود.');
  }
  return {
    ok: true,
    saved: saveRecord_('Products', product)
  };
}

function aslAdminSaveVariant_(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new Error('بيانات الوزن والسعر غير صالحة.');
  }

  const variant = {
    variant_id: aslAdminText_(record.variant_id, 'معرّف الخيار', 70),
    product_id: aslAdminText_(record.product_id, 'معرّف المنتج', 60),
    variant_name: aslAdminText_(record.variant_name, 'اسم الوزن', 80),
    weight_grams: aslAdminNumber_(record.weight_grams, 'الوزن بالجرام', 1, 100000, false),
    price: aslAdminNumber_(record.price, 'السعر', 0, 1000000000, false),
    currency: String(record.currency || '').toUpperCase(),
    stock_quantity: aslAdminNumber_(record.stock_quantity, 'المخزون', 0, 100000000, true),
    sku: aslAdminText_(record.sku || '', 'رمز SKU', 100, true),
    status: aslAdminStatus_(record.status || 'active')
  };

  if (!/^[A-Za-z0-9_-]{2,70}$/.test(variant.variant_id)) {
    throw new Error('معرّف الخيار غير صالح.');
  }
  if (!rowsAsObjects_('Products').some(p => String(p.product_id) === variant.product_id)) {
    throw new Error('المنتج المرتبط بهذا الوزن غير موجود.');
  }
  if (['YER', 'SAR'].indexOf(variant.currency) === -1) {
    throw new Error('العملة يجب أن تكون YER أو SAR.');
  }

  return {
    ok: true,
    saved: saveRecord_('ProductVariants', variant)
  };
}

function aslAdminSetProductStatus_(productId, status) {
  const id = String(productId || '').trim();
  if (!id) throw new Error('معرّف المنتج مطلوب.');

  const product = rowsAsObjects_('Products')
    .find(p => String(p.product_id) === id);
  if (!product) throw new Error('المنتج غير موجود.');

  const nextStatus = aslAdminStatus_(status);
  return {
    ok: true,
    saved: saveRecord_('Products', {
      product_id: id,
      status: nextStatus
    }),
    status: nextStatus
  };
}

function aslAdminStatus_(value) {
  const status = String(value || '').trim().toLowerCase();
  if (['draft', 'active', 'inactive', 'archived'].indexOf(status) === -1) {
    throw new Error('الحالة يجب أن تكون draft أو active أو inactive أو archived.');
  }
  return status;
}

function aslAdminText_(value, label, maxLength, allowEmpty) {
  const text = String(value == null ? '' : value).trim();
  if (!allowEmpty && !text) throw new Error(label + ' مطلوب.');
  if (text.length > maxLength) throw new Error(label + ' أطول من الحد المسموح.');
  return text;
}

function aslAdminNumber_(value, label, min, max, integerOnly) {
  if (value === '' || value === null || value === undefined) {
    throw new Error(label + ' مطلوب.');
  }
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max ||
      (integerOnly && !Number.isInteger(number))) {
    throw new Error(label + ' غير صالح.');
  }
  return number;
}


/**
 * Set exactly one active ProductImages record as the primary image for its product.
 */
function aslAdminSetPrimaryImage_(imageId) {
  const id = String(imageId || '').trim();
  if (!id) throw new Error('معرّف الصورة مطلوب.');
  const sheet = SpreadsheetApp.openById(ASL_IMAGE_SPREADSHEET_ID).getSheetByName('ProductImages');
  if (!sheet) throw new Error('جدول ProductImages غير موجود.');
  const values = sheet.getDataRange().getValues();
  if (!values.length) throw new Error('جدول الصور فارغ.');
  const headers = values[0].map(x => String(x).trim());
  const imageCol = headers.indexOf('image_id');
  const productCol = headers.indexOf('product_id');
  const primaryCol = headers.indexOf('is_primary');
  if (imageCol < 0 || productCol < 0 || primaryCol < 0) {
    throw new Error('أعمدة ProductImages المطلوبة غير مكتملة.');
  }
  const target = values.slice(1).find(row => String(row[imageCol]) === id);
  if (!target) throw new Error('الصورة غير موجودة.');
  const productId = String(target[productCol]);
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][productCol]) === productId) {
      sheet.getRange(i + 1, primaryCol + 1).setValue(String(values[i][imageCol]) === id);
    }
  }
  return { ok: true, imageId: id, productId: productId };
}
