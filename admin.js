const KEY='asl_mvp_v1';const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};const db=read(KEY,{products:[],orders:[],discounts:[]});const quizzes=read('asl_quiz_responses_v1',[]);const money=(n,c)=>new Intl.NumberFormat('ar').format(n||0)+' '+(c==='YER'?'ر.ي':'ر.س');const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const statuses={new:'جديد',pending_payment_review:'بانتظار مراجعة السند',payment_verified:'تم التحقق من الدفع',confirmed:'مؤكد',preparing:'قيد التجهيز',shipped:'تم الشحن',delivered:'تم التسليم',cancelled:'ملغي'};const sold={};db.orders.filter(o=>o.status!=='cancelled').forEach(o=>(o.items||[]).forEach(i=>{sold[i.id]=(sold[i.id]||0)+Number(i.qty||0)}));const totalOrders=db.orders.length;const totalItems=Object.values(sold).reduce((a,b)=>a+b,0);const currencies=['YER','SAR'];function metric(label,value,note=''){return '<article class="metric"><span>'+label+'</span><strong>'+value+'</strong><small>'+note+'</small></article>'}function render(){const revenues=currencies.map(c=>({c,n:db.orders.filter(o=>o.currency===c&&o.status!=='cancelled').reduce((s,o)=>s+Number(o.total||0),0)}));document.getElementById('metrics').innerHTML=[metric('إجمالي الطلبات',totalOrders,'كل الطلبات المسجلة محليًا'),metric('القطع المطلوبة',totalItems,'مجموع كميات المنتجات'),metric('المنتجات المنشورة',db.products.filter(p=>p.active).length,'ضمن كتالوج المتجر'),metric('إجمالي المبيعات',revenues.map(x=>money(x.n,x.c)).join(' · '),'مفصولة حسب العملة')].join('');const top=db.products.map(p=>({p,n:sold[p.id]||0})).sort((a,b)=>b.n-a.n);const max=Math.max(1,...top.map(x=>x.n));document.getElementById('topProducts').innerHTML=top.length?top.map((x,i)=>'<div class="rank-row"><span class="rank-number">'+(i+1)+'</span><div class="rank-info"><strong>'+esc(x.p.name)+'</strong><small>'+esc(x.p.origin)+' · '+x.n+' قطعة مطلوبة</small><div class="bar"><i style="width:'+(x.n/max*100)+'%"></i></div></div><b class="rank-value">'+x.n+'</b></div>').join(''):'<div class="empty">لا توجد منتجات مسجلة.</div>';document.getElementById('orderBreakdown').innerHTML=Object.entries(statuses).map(([k,v])=>'<div class="status-row"><span>'+v+'</span><b class="status-count">'+db.orders.filter(o=>o.status===k).length+'</b></div>').join('');document.getElementById('recentOrders').innerHTML=db.orders.slice(0,6).map(o=>'<tr><td><strong>'+esc(o.id)+'</strong></td><td>'+esc(o.name)+'</td><td>'+((o.items||[]).reduce((s,i)=>s+i.qty,0))+' قطع</td><td>'+money(o.total,o.currency)+'</td><td><span class="tag">'+(statuses[o.status]||o.status)+'</span></td></tr>').join('')||'<tr><td colspan="5" class="empty">لا توجد طلبات تجريبية بعد.</td></tr>';document.getElementById('productsTable').innerHTML=db.products.map(p=>'<tr><td><strong>'+esc(p.name)+'</strong></td><td>'+esc(p.origin)+'</td><td>'+money(p.price,p.currency)+'</td><td>'+p.currency+'</td><td>'+p.stock+'</td><td>'+ (sold[p.id]||0)+'</td><td><span class="tag '+(p.stock>0?'good':'bad')+'">'+(p.active?(p.stock>0?'متوفر':'نفد المخزون'):'مخفي')+'</span></td></tr>').join('')||'<tr><td colspan="7" class="empty">لا توجد منتجات.</td></tr>';document.getElementById('ordersTable').innerHTML=db.orders.map(o=>'<tr><td>'+esc(o.id)+'</td><td>'+esc(o.name)+'</td><td>'+esc(o.date)+'</td><td>'+(o.items||[]).reduce((s,i)=>s+i.qty,0)+'</td><td>'+money(o.total,o.currency)+'</td><td><span class="tag">'+(statuses[o.status]||o.status)+'</span></td></tr>').join('')||'<tr><td colspan="6" class="empty">لا توجد طلبات.</td></tr>';document.getElementById('discountsTable').innerHTML=db.discounts.map(c=>'<tr><td><strong>'+esc(c.code)+'</strong></td><td>'+esc(c.influencer)+'</td><td>'+(c.type==='percent'?c.value+'%':c.value)+'</td><td>'+c.uses+' / '+c.limit+'</td><td><span class="tag">'+(c.active?'نشط':'متوقف')+'</span></td></tr>').join('')||'<tr><td colspan="5" class="empty">لا توجد أكواد.</td></tr>';document.getElementById('tasteMetrics').innerHTML=[metric('عدد الاختبارات',quizzes.length,'استجابات مسجلة على هذا المتصفح'),metric('السؤال الأول','الحموضة','واضحة · معتدلة · منخفضة'),metric('عدد الأسئلة',4,'اختبار الذوق الحالي'),metric('مصدر البيانات','محلي','سيتم ربطه لاحقًا بمصدر مركزي')].join('');const keys={acidity:'الحموضة',sweetness:'الحلاوة',flavorGroup:'مجموعة النكهات',body:'القوام'};const labels={high:'واضحة',balanced:'معتدلة / متوازنة',low:'منخفضة',caramel:'كراميل · دبس · شوكولاتة',citrus:'شوكولاتة · لايم · برقوق',dried:'فواكه مجففة · سكر بني · كاكاو',light:'خفيف',medium:'متوسط',full:'ممتلئ'};let counts={};quizzes.forEach(q=>Object.entries(q.answers||{}).forEach(([k,v])=>{const id=k+':'+v;counts[id]=(counts[id]||0)+1}));document.getElementById('tasteBreakdown').innerHTML=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([id,n],i)=>{const [k,v]=id.split(':');return '<div class="rank-row"><span class="rank-number">'+(i+1)+'</span><div class="rank-info"><strong>'+keys[k]+'</strong><small>'+labels[v]+'</small></div><b class="rank-value">'+n+'</b></div>'}).join('')||'<div class="empty">ستظهر تفضيلات العملاء بعد إكمال اختبار الذوق.</div>';document.getElementById('recentQuizzes').innerHTML=quizzes.slice(-6).reverse().map(q=>'<div class="status-row"><span>'+new Date(q.date).toLocaleString('ar')+'</span><b class="taste-pill">'+Object.keys(q.answers||{}).length+' إجابات</b></div>').join('')||'<div class="empty">لا توجد نتائج اختبار بعد.</div>'}
function openTab(tab){document.querySelectorAll('.tab-panel').forEach(x=>x.classList.toggle('active',x.id===tab));document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));const names={overview:'نظرة عامة',products:'المنتجات والمخزون',orders:'الطلبات',discounts:'أكواد المؤثرين',taste:'تحليل ذوق العملاء'};document.getElementById('pageTitle').textContent=names[tab]||names.overview}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>openTab(b.dataset.tab)));document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>openTab(b.dataset.goto)));document.addEventListener('click',e=>{const t=e.target;if(t.dataset.toggleProduct){const p=db.products.find(x=>x.id===t.dataset.toggleProduct);if(p){p.active=!p.active;localStorage.setItem(KEY,JSON.stringify(db));location.reload()}}if(t.dataset.stockProduct){const p=db.products.find(x=>x.id===t.dataset.stockProduct);if(p){const n=prompt('أدخل كمية المخزون الجديدة',String(p.stock));if(n!==null&&n.trim()!==''&&Number.isInteger(Number(n))&&Number(n)>=0){p.stock=Number(n);localStorage.setItem(KEY,JSON.stringify(db));location.reload()}}}if(t.dataset.toggleDiscount){const d=db.discounts.find(x=>x.id===t.dataset.toggleDiscount);if(d){d.active=!d.active;localStorage.setItem(KEY,JSON.stringify(db));location.reload()}}});document.addEventListener('change',e=>{if(e.target.dataset.orderStatus){const o=db.orders.find(x=>x.id===e.target.dataset.orderStatus);if(o){o.status=e.target.value;localStorage.setItem(KEY,JSON.stringify(db));location.reload()}}});document.getElementById('resetDemo').addEventListener('click',()=>{if(confirm('إعادة بيانات المتجر التجريبية؟')){localStorage.removeItem(KEY);localStorage.removeItem('asl_quiz_responses_v1');location.reload()}});render();


// ASL private image workflow. Drafts remain in private Drive until explicitly published.
const ASL_IMAGE_API = 'https://script.google.com/macros/s/AKfycbwzIZn9u6sKUJtSzni9fE5taY9nCOjn_v5GRA7usChrc6DEDvqBytTVRh6zp-3eO0bI/exec';
const ASL_IMAGE_SESSION_KEY = 'asl_image_admin_session_v1';
const imageAuthCard = document.getElementById('previewGate');
const imageManager = document.getElementById('imageManager');
const imageStatus = document.getElementById('imageStatus');

function setImageStatus(message, type='info') {
  if (!imageStatus) return;
  imageStatus.textContent = message;
  imageStatus.dataset.type = type;
}

async function imageApi(payload) {
  const response = await fetch(ASL_IMAGE_API, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  if (!response.ok || !result || result.ok !== true) {
    throw new Error(result?.error || ('تعذر تنفيذ الطلب (' + response.status + ')'));
  }
  return result;
}

function imageSession() {
  return sessionStorage.getItem(ASL_IMAGE_SESSION_KEY) || '';
}

function showImageManager(isLoggedIn) {
  imageAuthCard.classList.toggle('hidden', isLoggedIn);
  imageManager.hidden = !isLoggedIn;
}

async function loadImageProducts() {
  const select = document.getElementById('imageProductSelect');
  if (!select) return;
  const selected = select.value;
  const products = (typeof aslAdminCatalog !== 'undefined' && aslAdminCatalog.products) ? aslAdminCatalog.products : [];
  select.innerHTML = products.map(p => '<option value="' + esc(p.product_id) + '">' + esc(p.name) + '</option>').join('');
  if (selected && products.some(p => String(p.product_id) === String(selected))) select.value = selected;
}

async function loadImageDrafts() {
  const result = await imageApi({ action: 'imageListDrafts', sessionToken: imageSession() });
  const root = document.getElementById('imageDraftList');
  const drafts = result.drafts || [];
  root.innerHTML = drafts.length ? drafts.map(d =>
    '<article class="image-draft-row"><div class="image-draft-meta"><strong>' + esc(d.name) +
    '</strong><small>مسودة خاصة · ' + esc(d.createdAt || '') + '</small></div>' +
    '<button class="text-btn" type="button" data-publish-draft="' + esc(d.id) + '">نشر وربط بمنتج</button></article>'
  ).join('') : '<div class="empty">لا توجد مسودات خاصة حالياً.</div>';
}

async function compressImageFile(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('صيغة غير مدعومة: ' + file.name);
  if (file.size > 12 * 1024 * 1024) throw new Error('حجم الصورة الأصلية أكبر من 12MB: ' + file.name);
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
  if (!blob) throw new Error('تعذر تجهيز الصورة: ' + file.name);
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة: ' + file.name));
    reader.readAsDataURL(blob);
  });
  return {
    fileName: file.name.replace(/\.[^.]+$/, '') + '.webp',
    mimeType: 'image/webp',
    base64: dataUrl.split(',')[1],
    size: blob.size
  };
}

function setLoginStatus(message, type='info') {
  const el = document.getElementById('imageLoginStatus');
  if (!el) return;
  el.textContent = message;
  el.dataset.type = type;
}

document.getElementById('imageLoginForm').addEventListener('submit', async event => {
  event.preventDefault();
  const passwordInput = document.getElementById('imageAdminPassword');
  const password = passwordInput.value;
  const button = event.submitter;
  button.disabled = true;
  setLoginStatus('جارٍ التحقق من صلاحية الدخول...');
  try {
    const result = await imageApi({ action: 'imageAdminLogin', password });
    sessionStorage.setItem(ASL_IMAGE_SESSION_KEY, result.sessionToken);
    passwordInput.value = '';
    showImageManager(true);
    await loadAdminCatalog();
    await loadImageProducts();
    await loadImageDrafts();
    await loadAdminOrders();
    setLoginStatus('');
    setImageStatus('تم تسجيل الدخول. يمكنك الآن إدارة المنتجات والطلبات من لوحة واحدة.', 'success');
  } catch (error) {
    setLoginStatus(error.message, 'error');
  } finally {
    button.disabled = false;
  }
});

document.getElementById('imageLogout').addEventListener('click', () => {
  sessionStorage.removeItem(ASL_IMAGE_SESSION_KEY);
  showImageManager(false);
  setImageStatus('تم تسجيل الخروج من إدارة الصور.');
});

document.getElementById('refreshImageDrafts').addEventListener('click', async () => {
  try { await loadImageDrafts(); setImageStatus('تم تحديث المسودات.'); }
  catch (error) { setImageStatus(error.message, 'error'); }
});

document.getElementById('uploadImagesBtn').addEventListener('click', async () => {
  const input = document.getElementById('imageFiles');
  const files = [...(input.files || [])];
  if (!files.length) return setImageStatus('اختر صورة واحدة على الأقل أولاً.', 'error');
  const button = document.getElementById('uploadImagesBtn');
  button.disabled = true;
  let completed = 0;
  try {
    for (const file of files) {
      setImageStatus('تجهيز ورفع الصورة ' + (completed + 1) + ' من ' + files.length + ': ' + file.name);
      const prepared = await compressImageFile(file);
      await imageApi({
        action: 'imageDraftUpload',
        sessionToken: imageSession(),
        fileName: prepared.fileName,
        mimeType: prepared.mimeType,
        base64: prepared.base64
      });
      completed++;
    }
    input.value = '';
    await loadImageDrafts();
    setImageStatus('تم رفع ' + completed + ' صورة إلى المساحة الخاصة بنجاح. لم تُنشر بعد.', 'success');
  } catch (error) {
    setImageStatus('اكتمل رفع ' + completed + ' من ' + files.length + '. ' + error.message, 'error');
  } finally {
    button.disabled = false;
  }
});

document.getElementById('imageDraftList').addEventListener('click', async event => {
  const button = event.target.closest('[data-publish-draft]');
  if (!button) return;
  const productId = document.getElementById('imageProductSelect').value;
  if (!productId) return setImageStatus('اختر المنتج الذي ستربط به الصورة أولاً.', 'error');
  const productName = document.getElementById('imageProductSelect').selectedOptions[0]?.textContent || '';
  if (!confirm('نشر هذه الصورة للعامة وربطها بمنتج ' + productName + '؟')) return;
  button.disabled = true;
  setImageStatus('جارٍ نشر الصورة إلى GitHub Pages وتسجيل رابطها في Google Sheets...');
  try {
    const result = await imageApi({
      action: 'imagePublishDraft',
      sessionToken: imageSession(),
      draftId: button.dataset.publishDraft,
      productId,
      altText: document.getElementById('imageAlt').value.trim(),
      isPrimary: document.getElementById('imagePrimary').checked
    });
    await loadImageDrafts();
    setImageStatus('تم نشر الصورة وربطها بالمنتج. الرابط: ' + result.imageUrl, 'success');
  } catch (error) {
    setImageStatus(error.message, 'error');
    button.disabled = false;
  }
});

// ASL unified product administration — one editor for product data, variants and images.
let aslAdminCatalog = { products: [], variants: [], images: [], categories: [], origins: [] };
let removedAdminVariants = [];

function setProductAdminStatus(message, type='info') {
  const el = document.getElementById('productAdminStatus');
  if (!el) return;
  el.textContent = message;
  el.dataset.type = type;
}

function makeAslId(prefix) {
  const suffix = (window.crypto && crypto.randomUUID)
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
    : Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  return prefix + '-' + suffix.toUpperCase();
}

async function loadAdminCatalog() {
  const panel = document.getElementById('productAdminPanel');
  const hint = document.getElementById('productAuthHint');
  if (!imageSession()) {
    if (panel) panel.hidden = true;
    if (hint) hint.hidden = false;
    return;
  }
  setProductAdminStatus('جارٍ تحميل المنتجات من Google Sheets...');
  try {
    const result = await imageApi({ action: 'imageAdminCatalog', sessionToken: imageSession() });
    aslAdminCatalog = result;
    if (panel) panel.hidden = false;
    if (hint) hint.hidden = true;
    renderAdminCatalog();
    await loadImageProducts();
    setProductAdminStatus('تم تحميل بيانات المنتجات والأوزان والصور من Google Sheets.', 'success');
  } catch (error) {
    setProductAdminStatus(error.message, 'error');
    if (panel) panel.hidden = true;
    if (hint) hint.hidden = false;
  }
}

function renderAdminCatalog() {
  const categorySelect = document.getElementById('adminProductCategory');
  const originSelect = document.getElementById('adminProductOrigin');
  const currentCategory = categorySelect.value;
  const currentOrigin = originSelect.value;
  categorySelect.innerHTML = '<option value="">بدون تصنيف</option>' +
    (aslAdminCatalog.categories || []).map(x => '<option value="' + esc(x.category_id) + '">' + esc(x.name) + '</option>').join('');
  originSelect.innerHTML = '<option value="">غير محدد</option>' +
    (aslAdminCatalog.origins || []).map(x => '<option value="' + esc(x.origin_id) + '">' + esc([x.country,x.region].filter(Boolean).join(' · ')) + '</option>').join('');
  if (currentCategory) categorySelect.value = currentCategory;
  if (currentOrigin) originSelect.value = currentOrigin;

  document.getElementById('adminProductsTable').innerHTML = (aslAdminCatalog.products || []).map(p => {
    const variants = aslAdminCatalog.variants.filter(v => String(v.product_id) === String(p.product_id));
    const images = aslAdminCatalog.images.filter(img => String(img.product_id) === String(p.product_id) && String(img.status || 'active') === 'active');
    const statusLabel = {active:'منشور',draft:'مسودة',inactive:'مخفي',archived:'مؤرشف'}[p.status] || p.status;
    return '<tr><td><strong>' + esc(p.name) + '</strong></td><td>' + esc(p.product_id) + '</td><td>' +
      esc((aslAdminCatalog.categories.find(x => x.category_id === p.category_id) || {}).name || '—') +
      '</td><td>' + variants.length + '</td><td>' + images.length + '</td><td><span class="tag">' + esc(statusLabel) + '</span></td><td class="admin-row-actions">' +
      '<button class="text-btn" type="button" data-edit-admin-product="' + esc(p.product_id) + '">تعديل كل البيانات</button>' +
      '<button class="text-btn" type="button" data-cycle-admin-product="' + esc(p.product_id) + '">الحالة</button></td></tr>';
  }).join('') || '<tr><td colspan="7" class="empty">لا توجد منتجات في قاعدة البيانات.</td></tr>';
}

function addAdminVariantRow(variant={}) {
  const root = document.getElementById('adminVariantRows');
  const grams = Number(variant.weight_grams || 0);
  const useKg = grams >= 1000 && grams % 1000 === 0;
  const amount = grams ? (useKg ? grams / 1000 : grams) : '';
  const unit = useKg ? 'kg' : 'g';
  const row = document.createElement('div');
  row.className = 'variant-editor-row';
  row.dataset.variantId = variant.variant_id || '';
  row.innerHTML =
    '<div class="variant-row-main">' +
      '<label>الوزن <div class="weight-input"><input data-variant-weight type="number" min="0.001" step="0.001" required value="' + esc(amount) + '" placeholder="مثال: 250"><select data-variant-unit aria-label="وحدة الوزن"><option value="g">جم</option><option value="kg">كجم</option></select></div></label>' +
      '<label>السعر<input data-variant-price type="number" min="0" step="0.01" required value="' + esc(variant.price ?? '') + '"></label>' +
      '<label>العملة<select data-variant-currency><option value="YER">ريال يمني</option><option value="SAR">ريال سعودي</option></select></label>' +
      '<label>المخزون<input data-variant-stock type="number" min="0" step="1" required value="' + esc(variant.stock_quantity ?? 0) + '"></label>' +
      '<label>رمز SKU<input data-variant-sku maxlength="100" value="' + esc(variant.sku || '') + '"></label>' +
      '<label>الحالة<select data-variant-status><option value="active">نشط</option><option value="inactive">متوقف</option><option value="draft">مسودة</option><option value="archived">مؤرشف</option></select></label>' +
    '</div><div class="variant-row-footer"><small class="variant-unit-preview"></small><button type="button" class="text-btn" data-remove-variant>إزالة هذا الوزن</button></div>';
  row.querySelector('[data-variant-unit]').value = unit;
  row.querySelector('[data-variant-currency]').value = variant.currency || 'YER';
  row.querySelector('[data-variant-status]').value = variant.status || 'active';
  const refreshLabel = () => {
    const qty = Number(row.querySelector('[data-variant-weight]').value || 0);
    const u = row.querySelector('[data-variant-unit]').value;
    row.querySelector('.variant-unit-preview').textContent = qty ? 'سيظهر للعميل: ' + qty + (u === 'kg' ? ' كجم' : ' جم') : 'أدخل الوزن ووحدته';
  };
  row.querySelector('[data-variant-weight]').addEventListener('input', refreshLabel);
  row.querySelector('[data-variant-unit]').addEventListener('change', refreshLabel);
  refreshLabel();
  root.appendChild(row);
}

function resetAdminProductForm() {
  document.getElementById('adminProductForm').reset();
  document.getElementById('adminProductId').value = '';
  document.getElementById('adminProductSort').value = '0';
  document.getElementById('adminProductStatus').value = 'draft';
  document.getElementById('productFormTitle').textContent = 'إضافة محصول جديد';
  document.getElementById('adminVariantRows').innerHTML = '';
  removedAdminVariants = [];
  document.getElementById('imageProductSelect').value = '';
  document.getElementById('imageFiles').value = '';
  renderProductPublishedImages('');
  loadImageDrafts().catch(() => {});
}

function renderProductPublishedImages(productId) {
  const root = document.getElementById('productPublishedImages');
  if (!productId) {
    root.innerHTML = '<div class="empty">احفظ المنتج أولاً لعرض صوره.</div>';
    return;
  }
  const images = (aslAdminCatalog.images || []).filter(x => String(x.product_id) === String(productId) && String(x.status || 'active') === 'active');
  root.innerHTML = images.length ? images.map(img =>
    '<article class="published-image-card"><img src="' + esc(img.image_url) + '" alt="' + esc(img.alt_text || 'صورة المنتج') + '">' +
    '<div><small>' + (String(img.is_primary) === 'true' ? 'الصورة الرئيسية' : 'صورة منشورة') + '</small>' +
    (String(img.is_primary) === 'true' ? '' : '<button type="button" class="text-btn" data-set-primary-image="' + esc(img.image_id) + '">تعيين كرئيسية</button>') +
    '</div></article>'
  ).join('') : '<div class="empty">لا توجد صور منشورة لهذا المنتج بعد.</div>';
}

function editAdminProduct(id) {
  const p = aslAdminCatalog.products.find(x => String(x.product_id) === String(id));
  if (!p) return;
  document.getElementById('adminProductId').value = p.product_id || '';
  document.getElementById('adminProductName').value = p.name || '';
  document.getElementById('adminProductSlug').value = p.slug || '';
  document.getElementById('adminProductCategory').value = p.category_id || '';
  document.getElementById('adminProductOrigin').value = p.origin_id || '';
  document.getElementById('adminProductProcess').value = p.process || '';
  document.getElementById('adminProductVariety').value = p.variety || '';
  document.getElementById('adminProductRoast').value = p.roast_level || '';
  document.getElementById('adminProductAltitude').value = p.altitude || '';
  document.getElementById('adminProductSort').value = p.sort_order ?? 0;
  document.getElementById('adminProductStatus').value = p.status || 'draft';
  document.getElementById('adminProductDescription').value = p.description || '';
  document.getElementById('adminProductFeatured').checked = p.is_featured === true || String(p.is_featured) === 'true';
  document.getElementById('productFormTitle').textContent = 'تعديل: ' + p.name;
  document.getElementById('imageProductSelect').value = p.product_id;
  document.getElementById('adminVariantRows').innerHTML = '';
  removedAdminVariants = [];
  (aslAdminCatalog.variants || []).filter(v => String(v.product_id) === String(p.product_id))
    .forEach(v => addAdminVariantRow(v));
  renderProductPublishedImages(p.product_id);
  loadImageDrafts().catch(error => setImageStatus(error.message, 'error'));
  document.getElementById('adminProductForm').scrollIntoView({behavior:'smooth',block:'start'});
}

document.getElementById('adminProductForm').addEventListener('submit', async event => {
  event.preventDefault();
  const id = document.getElementById('adminProductId').value || makeAslId('ASL');
  const record = {
    product_id: id,
    name: document.getElementById('adminProductName').value.trim(),
    slug: document.getElementById('adminProductSlug').value.trim().toLowerCase(),
    category_id: document.getElementById('adminProductCategory').value,
    origin_id: document.getElementById('adminProductOrigin').value,
    process: document.getElementById('adminProductProcess').value.trim(),
    variety: document.getElementById('adminProductVariety').value.trim(),
    roast_level: document.getElementById('adminProductRoast').value,
    altitude: document.getElementById('adminProductAltitude').value.trim(),
    weight_description: '',
    sort_order: Number(document.getElementById('adminProductSort').value || 0),
    status: document.getElementById('adminProductStatus').value,
    description: document.getElementById('adminProductDescription').value.trim(),
    is_featured: document.getElementById('adminProductFeatured').checked
  };
  const rows = [...document.querySelectorAll('#adminVariantRows .variant-editor-row')];
  const variants = [];
  for (const row of rows) {
    const amount = Number(row.querySelector('[data-variant-weight]').value);
    const unit = row.querySelector('[data-variant-unit]').value;
    const grams = unit === 'kg' ? amount * 1000 : amount;
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(grams) || grams > 100000) {
      return setProductAdminStatus('تحقق من قيمة الوزن ووحدته في كل خيار.', 'error');
    }
    const label = String(amount) + (unit === 'kg' ? ' كجم' : ' جم');
    variants.push({
      variant_id: row.dataset.variantId || makeAslId('VAR'),
      product_id: id,
      variant_name: label,
      weight_grams: grams,
      price: Number(row.querySelector('[data-variant-price]').value),
      currency: row.querySelector('[data-variant-currency]').value,
      stock_quantity: Number(row.querySelector('[data-variant-stock]').value),
      sku: row.querySelector('[data-variant-sku]').value.trim(),
      status: row.querySelector('[data-variant-status]').value
    });
  }
  if (record.status === 'active' && !variants.some(v => v.status === 'active' && Number(v.stock_quantity) >= 0)) {
    return setProductAdminStatus('أضف خيار وزن نشطًا واحدًا على الأقل قبل نشر المنتج.', 'error');
  }
  const button = document.getElementById('saveAdminProduct');
  button.disabled = true;
  try {
    await imageApi({ action:'imageAdminSaveProduct', sessionToken:imageSession(), record });
    for (const variant of variants) {
      await imageApi({ action:'imageAdminSaveVariant', sessionToken:imageSession(), record:variant });
    }
    for (const variantId of removedAdminVariants) {
      const old = (aslAdminCatalog.variants || []).find(v => String(v.variant_id) === String(variantId));
      if (old) {
        const archived = Object.assign({}, old, {status:'archived'});
        await imageApi({ action:'imageAdminSaveVariant', sessionToken:imageSession(), record:archived });
      }
    }
    await loadAdminCatalog();
    document.getElementById('adminProductId').value = id;
    document.getElementById('imageProductSelect').value = id;
    document.getElementById('productFormTitle').textContent = 'تعديل: ' + record.name;
    renderProductPublishedImages(id);
    setProductAdminStatus('تم حفظ بيانات المنتج والأوزان والأسعار والمخزون. الصور تدار من النموذج نفسه.', 'success');
  } catch (error) {
    setProductAdminStatus('تعذر إكمال الحفظ: ' + error.message, 'error');
  } finally {
    button.disabled = false;
  }
});

document.getElementById('adminVariantRows').addEventListener('click', event => {
  const remove = event.target.closest('[data-remove-variant]');
  if (!remove) return;
  const row = remove.closest('.variant-editor-row');
  if (row && row.dataset.variantId) removedAdminVariants.push(row.dataset.variantId);
  row?.remove();
});

document.getElementById('addVariantRow').addEventListener('click', () => addAdminVariantRow());
document.getElementById('newProductBtn').addEventListener('click', resetAdminProductForm);
document.getElementById('refreshAdminCatalog').addEventListener('click', loadAdminCatalog);

document.getElementById('adminProductsTable').addEventListener('click', async event => {
  const edit = event.target.closest('[data-edit-admin-product]');
  const cycle = event.target.closest('[data-cycle-admin-product]');
  if (edit) return editAdminProduct(edit.dataset.editAdminProduct);
  if (cycle) {
    const p = aslAdminCatalog.products.find(x => x.product_id === cycle.dataset.cycleAdminProduct);
    if (!p) return;
    const states = ['active','inactive','archived','draft'];
    const next = states[(states.indexOf(String(p.status)) + 1) % states.length];
    if (!confirm('تغيير حالة المنتج إلى: ' + next + '؟')) return;
    try {
      await imageApi({action:'imageAdminSetProductStatus',sessionToken:imageSession(),productId:p.product_id,status:next});
      await loadAdminCatalog();
      setProductAdminStatus('تم تحديث حالة المنتج.', 'success');
    } catch (error) { setProductAdminStatus(error.message, 'error'); }
  }
});

document.getElementById('productPublishedImages').addEventListener('click', async event => {
  const button = event.target.closest('[data-set-primary-image]');
  if (!button) return;
  try {
    const productId = document.getElementById('adminProductId').value;
    await imageApi({action:'imageAdminSetPrimaryImage',sessionToken:imageSession(),imageId:button.dataset.setPrimaryImage});
    await loadAdminCatalog();
    renderProductPublishedImages(productId);
    setProductAdminStatus('تم تحديث الصورة الرئيسية.', 'success');
  } catch (error) { setProductAdminStatus(error.message, 'error'); }
});

// Customer order management. Payment evidence stays private in Drive; this view requests it only with an admin session.
let aslAdminOrders = [];
function adminOrderStatusLabel(status) { return statuses[status] || status || '—'; }

async function loadAdminOrders() {
  if (!imageSession()) return;
  try {
    const result = await imageApi({action:'imageAdminOrders',sessionToken:imageSession()});
    aslAdminOrders = result.orders || [];
    renderAdminOrders();
    document.getElementById('recentOrders').innerHTML = aslAdminOrders.slice(0,6).map(o =>
      '<tr><td><strong>' + esc(o.order_id) + '</strong></td><td>' + esc(o.customer_name) + '</td><td>' +
      (o.items || []).reduce((sum,x) => sum + Number(x.quantity || 0),0) + ' قطع</td><td>' +
      money(o.total,o.currency) + '</td><td><span class="tag">' + esc(adminOrderStatusLabel(o.status)) + '</span></td></tr>'
    ).join('') || '<tr><td colspan="5" class="empty">لا توجد طلبات مسجلة بعد.</td></tr>';
  } catch(error) {
    document.getElementById('ordersTable').innerHTML = '<tr><td colspan="7" class="empty">تعذر تحميل الطلبات: ' + esc(error.message) + '</td></tr>';
  }
}

function renderAdminOrders() {
  const root = document.getElementById('ordersTable');
  const options = ['pending_payment_review','payment_verified','confirmed','preparing','shipped','delivered','cancelled'];
  root.innerHTML = aslAdminOrders.map(o => {
    const count = (o.items || []).reduce((sum,x) => sum + Number(x.quantity || 0),0);
    return '<tr><td><strong>' + esc(o.order_id) + '</strong></td><td>' + esc(o.customer_name) + '<small class="order-subline">' + esc(o.phone || '') + '</small></td>' +
      '<td>' + esc(o.created_at || '') + '</td><td>' + count + '</td><td>' + money(o.total,o.currency) + '</td>' +
      '<td><span class="tag">' + esc(adminOrderStatusLabel(o.status)) + '</span></td><td class="admin-row-actions">' +
      (o.payment_receipt_file_id ? '<button class="text-btn" type="button" data-view-receipt="' + esc(o.order_id) + '">عرض السند</button>' : '—') +
      '<select data-order-admin-status="' + esc(o.order_id) + '">' + options.map(s => '<option value="' + s + '"' + (s === o.status ? ' selected' : '') + '>' + esc(adminOrderStatusLabel(s)) + '</option>').join('') + '</select>' +
      '</td></tr>';
  }).join('') || '<tr><td colspan="7" class="empty">لا توجد طلبات حاليًا.</td></tr>';
}

document.getElementById('ordersTable').addEventListener('change', async event => {
  const select = event.target.closest('[data-order-admin-status]');
  if (!select) return;
  select.disabled = true;
  try {
    await imageApi({action:'imageAdminSetOrderStatus',sessionToken:imageSession(),orderId:select.dataset.orderAdminStatus,status:select.value});
    await loadAdminOrders();
  } catch(error) {
    alert('تعذر تحديث الطلب: ' + error.message);
    await loadAdminOrders();
  }
});

document.getElementById('ordersTable').addEventListener('click', async event => {
  const button = event.target.closest('[data-view-receipt]');
  if (!button) return;
  button.disabled = true;
  try {
    const result = await imageApi({action:'imageAdminGetReceipt',sessionToken:imageSession(),orderId:button.dataset.viewReceipt});
    const dataUrl = 'data:' + result.mimeType + ';base64,' + result.base64;
    const overlay = document.createElement('div');
    overlay.className = 'receipt-overlay';
    overlay.innerHTML = '<div class="receipt-viewer"><button type="button" class="receipt-close">إغلاق ×</button><h3>سند الدفع · ' + esc(button.dataset.viewReceipt) + '</h3><img src="' + dataUrl + '" alt="سند الدفع المرفوع"></div>';
    overlay.addEventListener('click', e => { if (e.target === overlay || e.target.closest('.receipt-close')) overlay.remove(); });
    document.body.appendChild(overlay);
  } catch(error) {
    alert('تعذر عرض سند الدفع: ' + error.message);
  } finally { button.disabled = false; }
});

document.getElementById('imageLogout').addEventListener('click', () => {
  sessionStorage.removeItem(ASL_IMAGE_SESSION_KEY);
  showImageManager(false);
  setLoginStatus('تم تسجيل الخروج.');
});

document.getElementById('refreshImageDrafts').addEventListener('click', async () => {
  try { await loadImageDrafts(); setImageStatus('تم تحديث المسودات.'); }
  catch (error) { setImageStatus(error.message, 'error'); }
});

document.getElementById('uploadImagesBtn').addEventListener('click', async () => {
  const input = document.getElementById('imageFiles');
  const files = [...(input.files || [])];
  if (!files.length) return setImageStatus('اختر صورة واحدة على الأقل أولاً.', 'error');
  const productId = document.getElementById('adminProductId').value;
  if (!productId) return setImageStatus('احفظ المنتج أولاً، ثم أضف صوره من نفس النموذج.', 'error');
  const button = document.getElementById('uploadImagesBtn');
  button.disabled = true;
  let completed = 0;
  try {
    for (const file of files) {
      setImageStatus('تجهيز ورفع الصورة ' + (completed + 1) + ' من ' + files.length + ': ' + file.name);
      const prepared = await compressImageFile(file);
      await imageApi({
        action: 'imageDraftUpload',
        sessionToken: imageSession(),
        fileName: prepared.fileName,
        mimeType: prepared.mimeType,
        base64: prepared.base64
      });
      completed++;
    }
    input.value = '';
    await loadImageDrafts();
    setImageStatus('تم رفع ' + completed + ' صورة إلى المساحة الخاصة. انشرها من القائمة بالأسفل.', 'success');
  } catch (error) {
    setImageStatus('اكتمل رفع ' + completed + ' من ' + files.length + '. ' + error.message, 'error');
  } finally {
    button.disabled = false;
  }
});

document.getElementById('imageDraftList').addEventListener('click', async event => {
  const button = event.target.closest('[data-publish-draft]');
  if (!button) return;
  const productId = document.getElementById('adminProductId').value;
  if (!productId) return setImageStatus('افتح المنتج واحفظه أولاً لربط الصورة به.', 'error');
  const product = aslAdminCatalog.products.find(p => String(p.product_id) === String(productId));
  if (!product || product.status !== 'active') return setImageStatus('انشر المنتج أولاً قبل نشر صوره.', 'error');
  if (!confirm('نشر هذه الصورة للعامة وربطها بمنتج ' + product.name + '؟')) return;
  button.disabled = true;
  try {
    const result = await imageApi({
      action: 'imagePublishDraft',
      sessionToken: imageSession(),
      draftId: button.dataset.publishDraft,
      productId,
      altText: document.getElementById('imageAlt').value.trim(),
      isPrimary: document.getElementById('imagePrimary').checked
    });
    await loadImageDrafts();
    await loadAdminCatalog();
    renderProductPublishedImages(productId);
    setImageStatus('تم نشر الصورة وربطها بالمنتج.', 'success');
  } catch (error) {
    setImageStatus(error.message, 'error');
    button.disabled = false;
  }
});

if (imageSession()) {
  showImageManager(true);
  Promise.all([loadAdminCatalog(), loadImageDrafts(), loadAdminOrders()])
    .then(() => setLoginStatus(''))
    .catch(error => {
      sessionStorage.removeItem(ASL_IMAGE_SESSION_KEY);
      showImageManager(false);
      setLoginStatus(error.message, 'error');
    });
} else {
  showImageManager(false);
}
