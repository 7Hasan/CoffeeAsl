const KEY='asl_mvp_v1';const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};const db=read(KEY,{products:[],orders:[],discounts:[]});const quizzes=read('asl_quiz_responses_v1',[]);const money=(n,c)=>new Intl.NumberFormat('ar').format(n||0)+' '+(c==='YER'?'ر.ي':'ر.س');const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const statuses={new:'جديد',pending_payment_review:'بانتظار مراجعة السند',payment_verified:'تم التحقق من الدفع',confirmed:'مؤكد',preparing:'قيد التجهيز',shipped:'تم الشحن',delivered:'تم التسليم',cancelled:'ملغي'};const sold={};db.orders.filter(o=>o.status!=='cancelled').forEach(o=>(o.items||[]).forEach(i=>{sold[i.id]=(sold[i.id]||0)+Number(i.qty||0)}));const totalOrders=db.orders.length;const totalItems=Object.values(sold).reduce((a,b)=>a+b,0);const currencies=['YER','SAR'];function metric(label,value,note=''){return '<article class="metric"><span>'+label+'</span><strong>'+value+'</strong><small>'+note+'</small></article>'}function render(){const revenues=currencies.map(c=>({c,n:db.orders.filter(o=>o.currency===c&&o.status!=='cancelled').reduce((s,o)=>s+Number(o.total||0),0)}));document.getElementById('metrics').innerHTML=[metric('إجمالي الطلبات',totalOrders,'كل الطلبات المسجلة محليًا'),metric('القطع المطلوبة',totalItems,'مجموع كميات المنتجات'),metric('المنتجات المنشورة',db.products.filter(p=>p.active).length,'ضمن كتالوج المتجر'),metric('إجمالي المبيعات',revenues.map(x=>money(x.n,x.c)).join(' · '),'مفصولة حسب العملة')].join('');const top=db.products.map(p=>({p,n:sold[p.id]||0})).sort((a,b)=>b.n-a.n);const max=Math.max(1,...top.map(x=>x.n));document.getElementById('topProducts').innerHTML=top.length?top.map((x,i)=>'<div class="rank-row"><span class="rank-number">'+(i+1)+'</span><div class="rank-info"><strong>'+esc(x.p.name)+'</strong><small>'+esc(x.p.origin)+' · '+x.n+' قطعة مطلوبة</small><div class="bar"><i style="width:'+(x.n/max*100)+'%"></i></div></div><b class="rank-value">'+x.n+'</b></div>').join(''):'<div class="empty">لا توجد منتجات مسجلة.</div>';document.getElementById('orderBreakdown').innerHTML=Object.entries(statuses).map(([k,v])=>'<div class="status-row"><span>'+v+'</span><b class="status-count">'+db.orders.filter(o=>o.status===k).length+'</b></div>').join('');document.getElementById('recentOrders').innerHTML=db.orders.slice(0,6).map(o=>'<tr><td><strong>'+esc(o.id)+'</strong></td><td>'+esc(o.name)+'</td><td>'+((o.items||[]).reduce((s,i)=>s+i.qty,0))+' قطع</td><td>'+money(o.total,o.currency)+'</td><td><span class="tag">'+(statuses[o.status]||o.status)+'</span></td></tr>').join('')||'<tr><td colspan="5" class="empty">لا توجد طلبات تجريبية بعد.</td></tr>';document.getElementById('productsTable').innerHTML=db.products.map(p=>'<tr><td><strong>'+esc(p.name)+'</strong></td><td>'+esc(p.origin)+'</td><td>'+money(p.price,p.currency)+'</td><td>'+p.currency+'</td><td>'+p.stock+'</td><td>'+ (sold[p.id]||0)+'</td><td><span class="tag '+(p.stock>0?'good':'bad')+'">'+(p.active?(p.stock>0?'متوفر':'نفد المخزون'):'مخفي')+'</span></td></tr>').join('')||'<tr><td colspan="7" class="empty">لا توجد منتجات.</td></tr>';document.getElementById('ordersTable').innerHTML=db.orders.map(o=>'<tr><td>'+esc(o.id)+'</td><td>'+esc(o.name)+'</td><td>'+esc(o.date)+'</td><td>'+(o.items||[]).reduce((s,i)=>s+i.qty,0)+'</td><td>'+money(o.total,o.currency)+'</td><td><span class="tag">'+(statuses[o.status]||o.status)+'</span></td></tr>').join('')||'<tr><td colspan="6" class="empty">لا توجد طلبات.</td></tr>';document.getElementById('discountsTable').innerHTML=db.discounts.map(c=>'<tr><td><strong>'+esc(c.code)+'</strong></td><td>'+esc(c.influencer)+'</td><td>'+(c.type==='percent'?c.value+'%':c.value)+'</td><td>'+c.uses+' / '+c.limit+'</td><td><span class="tag">'+(c.active?'نشط':'متوقف')+'</span></td></tr>').join('')||'<tr><td colspan="5" class="empty">لا توجد أكواد.</td></tr>';document.getElementById('tasteMetrics').innerHTML=[metric('عدد الاختبارات',quizzes.length,'استجابات مسجلة على هذا المتصفح'),metric('السؤال الأول','الحموضة','واضحة · معتدلة · منخفضة'),metric('عدد الأسئلة',4,'اختبار الذوق الحالي'),metric('مصدر البيانات','محلي','سيتم ربطه لاحقًا بمصدر مركزي')].join('');const keys={acidity:'الحموضة',sweetness:'الحلاوة',flavorGroup:'مجموعة النكهات',body:'القوام'};const labels={high:'واضحة',balanced:'معتدلة / متوازنة',low:'منخفضة',caramel:'كراميل · دبس · شوكولاتة',citrus:'شوكولاتة · لايم · برقوق',dried:'فواكه مجففة · سكر بني · كاكاو',light:'خفيف',medium:'متوسط',full:'ممتلئ'};let counts={};quizzes.forEach(q=>Object.entries(q.answers||{}).forEach(([k,v])=>{const id=k+':'+v;counts[id]=(counts[id]||0)+1}));document.getElementById('tasteBreakdown').innerHTML=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([id,n],i)=>{const [k,v]=id.split(':');return '<div class="rank-row"><span class="rank-number">'+(i+1)+'</span><div class="rank-info"><strong>'+keys[k]+'</strong><small>'+labels[v]+'</small></div><b class="rank-value">'+n+'</b></div>'}).join('')||'<div class="empty">ستظهر تفضيلات العملاء بعد إكمال اختبار الذوق.</div>';document.getElementById('recentQuizzes').innerHTML=quizzes.slice(-6).reverse().map(q=>'<div class="status-row"><span>'+new Date(q.date).toLocaleString('ar')+'</span><b class="taste-pill">'+Object.keys(q.answers||{}).length+' إجابات</b></div>').join('')||'<div class="empty">لا توجد نتائج اختبار بعد.</div>'}
function openTab(tab){document.querySelectorAll('.tab-panel').forEach(x=>x.classList.toggle('active',x.id===tab));document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));const names={overview:'نظرة عامة',products:'المنتجات والمخزون',orders:'الطلبات',reports:'التقارير والدراسات',backups:'النسخ الاحتياطي',discounts:'أكواد المؤثرين',taste:'تحليل ذوق العملاء',push:'الإشعارات'};document.getElementById('pageTitle').textContent=names[tab]||names.overview}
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

async function loadImageProducts() { return; }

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
    await loadAdminBackupStatus();
    await loadAdminPushStatus();
    openTab('products');
    setLoginStatus('');
    setImageStatus('تم تسجيل الدخول. يمكنك الآن إدارة المنتجات والطلبات من لوحة واحدة.', 'success');
  } catch (error) {
    sessionStorage.removeItem(ASL_IMAGE_SESSION_KEY);
    showImageManager(false);
    setLoginStatus(error.message, 'error');
  } finally {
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
    if (typeof renderAdminReports === 'function') renderAdminReports();
    await loadImageProducts();
    setProductAdminStatus('تم تحميل بيانات المنتجات والأوزان والصور من Google Sheets.', 'success');
  } catch (error) {
    setProductAdminStatus(error.message, 'error');
    if (panel) panel.hidden = true;
    if (hint) hint.hidden = false;
    throw error;
  }
}

function exportAslInventoryCsv() {
  const products = aslAdminCatalog.products || [];
  const variants = aslAdminCatalog.variants || [];
  const origins = aslAdminCatalog.origins || [];
  const categories = aslAdminCatalog.categories || [];
  if (!products.length) return alert('لا توجد منتجات لتصديرها.');
  const columns = ['معرّف المنتج','اسم المنتج','المنشأ','التصنيف','معرّف الخيار','اسم الخيار','الوزن بالجرام','السعر','العملة','المخزون','حالة المنتج','حالة الخيار'];
  const rows = [];
  products.forEach(p => {
    const own = variants.filter(v => String(v.product_id) === String(p.product_id));
    const origin = (origins.find(x => String(x.origin_id) === String(p.origin_id)) || {}).name || p.origin_id || '';
    const category = (categories.find(x => String(x.category_id) === String(p.category_id)) || {}).name || p.category_id || '';
    if (!own.length) rows.push([p.product_id,p.name,origin,category,'','','','','','',p.status,'']);
    own.forEach(v => rows.push([p.product_id,p.name,origin,category,v.variant_id,v.variant_name,v.weight_grams,v.price,v.currency,v.stock_quantity,p.status,v.status]));
  });
  const csv = '\uFEFF' + [columns,...rows].map(row => row.map(value => {
    let cell = String(value ?? '');
    if (/^[=+\-@]/.test(cell)) cell = "'" + cell;
    return '"' + cell.replace(/"/g,'""') + '"';
  }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const a = document.createElement('a'); a.href=url; a.download='ASL-inventory-' + new Date().toISOString().slice(0,10) + '.csv'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function renderAdminCatalog() {
  const categorySelect = document.getElementById('adminProductCategory');
  const currentCategory = categorySelect.value;
  categorySelect.innerHTML = '<option value="">بدون تصنيف</option>' +
    (aslAdminCatalog.categories || []).map(x => '<option value="' + esc(x.category_id) + '">' + esc(x.name) + '</option>').join('');
  if (currentCategory) categorySelect.value = currentCategory;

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
      '<label>الوزن <div class="weight-input"><input data-variant-weight type="number" min="0.001" step="0.001" required value="' + esc(amount) + '" placeholder="مثال: 250"><select data-variant-unit aria-label="وحدة الوزن"><option value="g">جرام</option><option value="kg">كيلو</option></select></div></label>' +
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
    row.querySelector('.variant-unit-preview').textContent = qty ? 'سيظهر للعميل: ' + qty + (u === 'kg' ? ' كيلو' : ' جرام') : 'أدخل الوزن ووحدته';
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
    const label = String(amount) + (unit === 'kg' ? ' كيلو' : ' جرام');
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
document.getElementById('exportInventoryCsv')?.addEventListener('click', exportAslInventoryCsv);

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
    renderAdminReports();
    document.getElementById('recentOrders').innerHTML = aslAdminOrders.slice(0,6).map(o =>
      '<tr><td><strong>' + esc(o.order_id) + '</strong></td><td>' + esc(o.customer_name) + '</td><td>' +
      (o.items || []).reduce((sum,x) => sum + Number(x.quantity || 0),0) + ' قطع</td><td>' +
      money(o.total,o.currency) + '</td><td><span class="tag">' + esc(adminOrderStatusLabel(o.status)) + '</span></td></tr>'
    ).join('') || '<tr><td colspan="5" class="empty">لا توجد طلبات مسجلة بعد.</td></tr>';
  } catch(error) {
    document.getElementById('ordersTable').innerHTML = '<tr><td colspan="7" class="empty">تعذر تحميل الطلبات: ' + esc(error.message) + '</td></tr>';
  }
}

function exportAdminOrdersCsv() {
  if (!aslAdminOrders.length) return alert('لا توجد طلبات لتصديرها.');
  const columns = ['رقم الطلب','التاريخ','اسم العميل','الهاتف','المدينة','العنوان','المنتجات','الكمية','الإجمالي','العملة','الحالة'];
  const rows = aslAdminOrders.map(o => {
    const items = (o.items || []).map(x => (x.product_name || x.product_id) + ' - ' + (x.variant_name || '') + ' × ' + x.quantity).join(' | ');
    return [o.order_id,o.created_at,o.customer_name,o.phone,o.city,o.address,items,(o.items || []).reduce((n,x)=>n+Number(x.quantity||0),0),o.total,o.currency,adminOrderStatusLabel(o.status)];
  });
  const csv = '\\uFEFF' + [columns,...rows].map(row => row.map(value => '"' + String(value ?? '').replace(/"/g,'""') + '"').join(',')).join('\\r\\n');
  const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const a = document.createElement('a'); a.href=url; a.download='ASL-orders-' + new Date().toISOString().slice(0,10) + '.csv'; a.click(); URL.revokeObjectURL(url);
}

function aslReportDateValue(value){const d=new Date(value);return Number.isNaN(d.getTime())?'':d.toISOString().slice(0,10)}
function aslReportOrders(){
  const from=document.getElementById('reportFrom')?.value||'0000-01-01',to=document.getElementById('reportTo')?.value||'9999-12-31';
  return aslAdminOrders.filter(o=>{const day=String(o.created_at||'').slice(0,10);return day>=from&&day<=to});
}
function aslCurrencyTotals(records,valueOf){
  const totals={};records.forEach(x=>{const cur=String(x.currency||'غير محددة');totals[cur]=(totals[cur]||0)+Number(valueOf(x)||0)});return totals;
}
function aslFormatCurrencyTotals(totals){return Object.keys(totals).sort().map(cur=>new Intl.NumberFormat('ar').format(totals[cur])+' '+(cur==='YER'?'ر.ي':cur==='SAR'?'ر.س':cur)).join(' · ')||'—'}
function renderAdminReports(){
  const orders=aslReportOrders(),accepted=orders.filter(o=>['payment_verified','confirmed','preparing','shipped','delivered'].includes(o.status)),pending=orders.filter(o=>o.status==='pending_payment_review'),cancelled=orders.filter(o=>o.status==='cancelled');
  const revenue=aslCurrencyTotals(accepted,o=>o.total),pendingValue=aslCurrencyTotals(pending,o=>o.total);
  const kpis=[
    ['عدد الطلبات',orders.length],
    ['طلبات مقبولة / مؤكدة',accepted.length],
    ['قيمة الطلبات المقبولة',aslFormatCurrencyTotals(revenue)],
    ['بانتظار مراجعة الدفع',pending.length+' · '+aslFormatCurrencyTotals(pendingValue)],
    ['طلبات ملغاة',cancelled.length],
    ['عملاء مختلفون',new Set(orders.map(o=>String(o.phone||o.customer_name||'')).filter(Boolean)).size]
  ];
  document.getElementById('reportKpis').innerHTML=kpis.map(x=>'<div class="report-kpi"><small>'+esc(x[0])+'</small><strong>'+esc(String(x[1]))+'</strong></div>').join('');
  const products={};const validOrders=orders.filter(o=>o.status!=='cancelled');validOrders.forEach(o=>(o.items||[]).forEach(it=>{const key=[it.product_name||it.product_id,it.currency||o.currency].join('|');if(!products[key])products[key]={name:it.product_name||it.product_id,qty:0,total:0,currency:it.currency||o.currency};products[key].qty+=Number(it.quantity||0);}));accepted.forEach(o=>(o.items||[]).forEach(it=>{const key=[it.product_name||it.product_id,it.currency||o.currency].join('|');if(!products[key])products[key]={name:it.product_name||it.product_id,qty:0,total:0,currency:it.currency||o.currency};products[key].total+=Number(it.line_total||Number(it.unit_price||0)*Number(it.quantity||0));}));
  document.getElementById('reportProducts').innerHTML=Object.values(products).sort((a,b)=>b.qty-a.qty).map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+x.qty+'</td><td>'+money(x.total,x.currency)+'</td></tr>').join('')||'<tr><td colspan="3">لا توجد بيانات ضمن الفترة.</td></tr>';
  const statusCounts={};orders.forEach(o=>statusCounts[o.status]=(statusCounts[o.status]||0)+1);
  document.getElementById('reportStatuses').innerHTML=Object.entries(statusCounts).sort((a,b)=>b[1]-a[1]).map(([s,n])=>'<div class="status-row"><span>'+esc(adminOrderStatusLabel(s))+'</span><b class="rank-value">'+n+'</b></div>').join('')||'<div class="empty">لا توجد طلبات.</div>';
  const customers={};validOrders.forEach(o=>{const key=String(o.phone||o.customer_name||'غير معروف');if(!customers[key])customers[key]={name:o.customer_name||'—',phone:o.phone||'',count:0,totals:{}};customers[key].count++;const cur=o.currency||'غير محددة';customers[key].totals[cur]=(customers[key].totals[cur]||0)+Number(o.total||0)});
  document.getElementById('reportCustomers').innerHTML=Object.values(customers).filter(x=>x.count>1).sort((a,b)=>b.count-a.count).map(x=>'<tr><td>'+esc(x.name)+'<small class="order-subline">'+esc(x.phone)+'</small></td><td>'+x.count+'</td><td>'+esc(aslFormatCurrencyTotals(x.totals))+'</td></tr>').join('')||'<tr><td colspan="3">لا يوجد عملاء متكررون ضمن الفترة.</td></tr>';
  const days={};orders.forEach(o=>{const day=String(o.created_at||'').slice(0,10);if(!days[day])days[day]={count:0,totals:{}};days[day].count++;});accepted.forEach(o=>{const day=String(o.created_at||'').slice(0,10);if(!days[day])days[day]={count:0,totals:{}};const cur=o.currency||'غير محددة';days[day].totals[cur]=(days[day].totals[cur]||0)+Number(o.total||0)});
  document.getElementById('reportDays').innerHTML=Object.keys(days).sort().reverse().map(day=>'<tr><td>'+esc(day)+'</td><td>'+days[day].count+'</td><td>'+esc(aslFormatCurrencyTotals(days[day].totals))+'</td></tr>').join('')||'<tr><td colspan="3">لا توجد بيانات ضمن الفترة.</td></tr>';
  const origins=aslAdminCatalog.origins||[], variants=aslAdminCatalog.variants||[], catalogProducts=aslAdminCatalog.products||[];
  const inventoryRows=[];
  catalogProducts.forEach(product=>{
    const productVariants=variants.filter(v=>String(v.product_id)===String(product.product_id));
    const origin=(origins.find(x=>String(x.origin_id)===String(product.origin_id))||{}).name||product.origin_id||'—';
    if(!productVariants.length) inventoryRows.push({product:product.name,origin,variant:'—',stock:'—',status:product.status||'—'});
    productVariants.forEach(v=>inventoryRows.push({product:product.name,origin,variant:v.variant_name||v.weight_grams+' جم',stock:Number(v.stock_quantity||0),status:v.status||'—'}));
  });
  const lowStock=inventoryRows.filter(x=>typeof x.stock==='number'&&x.stock<=5).length;
  const inventoryRoot=document.getElementById('reportInventory');
  if(inventoryRoot) inventoryRoot.innerHTML=inventoryRows.map(x=>'<tr><td>'+esc(x.product)+'</td><td>'+esc(x.origin)+'</td><td>'+esc(x.variant)+'</td><td>'+esc(String(x.stock))+'</td><td>'+esc(x.status)+'</td></tr>').join('')||'<tr><td colspan="5">لا توجد بيانات مخزون.</td></tr>';
  const inventorySummary=document.getElementById('reportInventorySummary');
  if(inventorySummary) inventorySummary.textContent='لقطة المخزون الحالية: '+inventoryRows.length+' خيارًا/سطرًا، منها '+lowStock+' خيارات بمخزون 5 أو أقل. المخزون الحالي ليس مقيدًا بتاريخ التقرير.';
  document.getElementById('reportStatus').textContent='يشمل التقرير '+orders.length+' طلبًا من '+(document.getElementById('reportFrom').value||'بداية السجل')+' إلى '+(document.getElementById('reportTo').value||'نهاية السجل')+'. قيمة الطلبات المقبولة تستبعد الطلبات المعلقة والملغاة، ولا تخصم تكلفة البضاعة أو التشغيل.';
}
function exportAdminReportCsv(){
  const orders=aslReportOrders();if(!orders.length)return alert('لا توجد بيانات في الفترة المحددة.');
  const columns=['رقم الطلب','تاريخ الطلب','حالة الطلب','اسم العميل','الهاتف','المدينة','العنوان','المنتج','معرّف المنتج','الخيار','الوزن بالجرام','سعر الوحدة','الكمية','إجمالي السطر','عملة الطلب','إجمالي الطلب'];
  const rows=[];orders.forEach(o=>{(o.items||[]).forEach(it=>rows.push([o.order_id,o.created_at,adminOrderStatusLabel(o.status),o.customer_name,o.phone,o.city,o.address,it.product_name||'',it.product_id,it.variant_name||'',it.weight_grams,it.unit_price,it.quantity,it.line_total,o.currency,o.total]));if(!(o.items||[]).length)rows.push([o.order_id,o.created_at,adminOrderStatusLabel(o.status),o.customer_name,o.phone,o.city,o.address,'','','','','','','',o.currency,o.total]);});
      const csv='\uFEFF'+[columns,...rows].map(row=>row.map(v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='ASL-study-'+(document.getElementById('reportFrom').value||'start')+'-'+(document.getElementById('reportTo').value||'end')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function loadAdminBackupStatus(){
  if(!imageSession())return;
  const status=document.getElementById('backupStatus');status.textContent='جارٍ تحميل إعدادات النسخ…';
  try{
    const result=await imageApi({action:'imageAdminBackupStatus',sessionToken:imageSession()});
    document.getElementById('backupEnabled').checked=!!result.enabled;
    document.getElementById('backupIntervalUnit').value=result.intervalUnit||'day';
    document.getElementById('backupIntervalValue').value=result.intervalValue||1;
    status.textContent=(result.enabled?'التلقائي مفعّل':'التلقائي متوقف')+' · '+result.schedule+' · الاحتفاظ حتى '+result.retentionDays+' يومًا أو آخر '+(result.maxDatabaseBackups||288)+' نسخة قاعدة بيانات و'+(result.maxFullBackups||12)+' نسخة شاملة. النسخ اليدوي متاح دائمًا.';
    document.getElementById('backupHistory').innerHTML=(result.history||[]).map(x=>'<div class="backup-history-item"><div><strong>'+esc(x.name)+'</strong><small>'+esc(x.createdAt)+' · '+(x.fullAssetsBackup?'نسخة شاملة':'قاعدة البيانات')+' · '+esc(x.sourceMode||'')+'</small></div><div><span class="tag">'+(x.completed?'مكتملة':'غير مكتملة / قديمة')+'</span> <a class="text-btn" href="https://drive.google.com/drive/folders/'+encodeURIComponent(x.id)+'" target="_blank" rel="noopener">فتح النسخة في Drive</a></div></div>').join('')||'<div class="empty">لا توجد نسخ احتياطية بعد.</div>';
  }catch(error){status.textContent='تعذر تحميل حالة النسخ: '+error.message;}
}
async function saveAdminBackupMode(){
  const button=document.getElementById('saveBackupMode');
  const enabled=document.getElementById('backupEnabled').checked;
  const intervalUnit=document.getElementById('backupIntervalUnit').value;
  const intervalValue=Number(document.getElementById('backupIntervalValue').value);
  if(!Number.isInteger(intervalValue)||intervalValue<1){alert('أدخل فاصلًا زمنيًا صحيحًا.');return;}
  button.disabled=true;
  try{
    await imageApi({action:'imageAdminBackupConfigure',sessionToken:imageSession(),enabled,intervalUnit,intervalValue});
    await loadAdminBackupStatus();
    alert(enabled?'تم حفظ جدول النسخ التلقائي.':'تم إيقاف النسخ التلقائي. يمكنك النسخ يدويًا في أي وقت.');
  }catch(error){alert('تعذر حفظ الإعداد: '+error.message);}
  finally{button.disabled=false;}
}
async function runAdminBackupNow(){
  const button=document.getElementById('runBackupNow');
  if(!confirm('إنشاء نسخة شاملة الآن؟ ستشمل قاعدة البيانات والملفات الخاصة وأرشيف الموقع، وقد تستغرق بعض الوقت.'))return;
  button.disabled=true;document.getElementById('backupStatus').textContent='جارٍ إنشاء النسخة الشاملة…';
  try{await imageApi({action:'imageAdminBackupRunNow',sessionToken:imageSession()});await loadAdminBackupStatus();alert('اكتملت النسخة الاحتياطية الشاملة.');}
  catch(error){document.getElementById('backupStatus').textContent='فشلت النسخة: '+error.message;alert('تعذر إنشاء النسخة: '+error.message);}
  finally{button.disabled=false;}
}

function renderAdminOrders() {
  const root = document.getElementById('ordersTable');
  if (!root) return;
  const options = ['pending_payment_review','payment_verified','confirmed','preparing','shipped','delivered','cancelled'];
  const query = (document.getElementById('orderSearch')?.value || '').trim().toLocaleLowerCase();
  const statusFilter = document.getElementById('orderStatusFilter')?.value || '';
  const filtered = aslAdminOrders.filter(o => {
    const haystack = [o.order_id,o.customer_name,o.phone,o.city,o.address].join(' ').toLocaleLowerCase();
    return (!query || haystack.includes(query)) && (!statusFilter || o.status === statusFilter);
  });
  const count = document.getElementById('ordersCount');
  if (count) count.textContent = 'عرض ' + filtered.length + ' من ' + aslAdminOrders.length + ' طلب';
  root.innerHTML = filtered.map(o => {
    const count = (o.items || []).reduce((sum,x) => sum + Number(x.quantity || 0),0);
    return '<tr><td><strong>' + esc(o.order_id) + '</strong></td><td>' + esc(o.customer_name) + '<small class="order-subline">' + esc(o.phone || '') + '</small></td>' +
      '<td>' + esc(o.created_at || '') + '</td><td>' + count + '</td><td>' + money(o.total,o.currency) + '</td>' +
      '<td><span class="tag">' + esc(adminOrderStatusLabel(o.status)) + '</span></td><td class="admin-row-actions">' +
      '<button class="text-btn" type="button" data-view-order="' + esc(o.order_id) + '">التفاصيل</button>' +
      (o.payment_receipt_file_id ? '<button class="text-btn" type="button" data-view-receipt="' + esc(o.order_id) + '">السند</button>' : '') +
      '<select aria-label="تغيير حالة الطلب ' + esc(o.order_id) + '" data-order-admin-status="' + esc(o.order_id) + '">' + options.map(s => '<option value="' + s + '"' + (s === o.status ? ' selected' : '') + '>' + esc(adminOrderStatusLabel(s)) + '</option>').join('') + '</select>' +
      '</td></tr>';
  }).join('') || '<tr><td colspan="7" class="empty">' + (aslAdminOrders.length ? 'لا توجد طلبات تطابق البحث أو التصفية.' : 'لا توجد طلبات حاليًا.') + '</td></tr>';
}
function aslWhatsAppNumber(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = '967' + digits.slice(1);
  else if (digits.startsWith('7') && digits.length === 9) digits = '967' + digits;
  return digits.length >= 10 && digits.length <= 15 ? digits : '';
}
function aslOrderWhatsAppMessage(order) {
  const firstName = String(order.customer_name || '').trim().split(/\s+/)[0] || 'عميلنا';
  const statusMessages = {
    pending_payment_review: 'استلمنا طلبك وسند الدفع، وطلبك الآن بانتظار مراجعة التحويل.',
    payment_verified: 'تم التحقق من عملية الدفع بنجاح، شكرًا لثقتك بنا.',
    confirmed: 'تم تأكيد طلبك، ونعمل على تجهيزه.',
    preparing: 'بدأنا تجهيز طلبك بعناية.',
    shipped: 'طلبك خرج للتوصيل. سيتواصل معك فريق التوصيل لترتيب الاستلام.',
    delivered: 'نأمل أن تكون قهوتك قد وصلت واستمتعت بها. شكرًا لاختيارك أصل.',
    cancelled: 'تم تحديث حالة طلبك إلى ملغي. إذا كان لديك أي استفسار، يسعدنا تواصلك معنا.'
  };
  const body = statusMessages[order.status] || 'تم تحديث حالة طلبك إلى: ' + adminOrderStatusLabel(order.status) + '.';
  return [
    'مرحبًا ' + firstName + '،',
    '',
    body,
    '',
    'رقم الطلب: ' + order.order_id,
    'إجمالي الطلب: ' + money(order.total, order.currency),
    '',
    'أصل | ASL Coffee'
  ].join('\n');
}

function showAdminOrderDetails(orderId) {
  const order = aslAdminOrders.find(o => String(o.order_id) === String(orderId));
  if (!order) return;
  const items = order.items || [];
  const root = document.getElementById('orderDetailsRoot');
  const itemRows = items.map(item => '<tr><td><strong>' + esc(item.product_name || item.product_id) + '</strong><small class="order-subline">' + esc(item.variant_name || '') + (item.weight_grams ? ' · ' + Number(item.weight_grams) + ' جم' : '') + '</small></td><td>' + Number(item.quantity || 0) + '</td><td>' + money(item.unit_price, item.currency || order.currency) + '</td><td>' + money(item.line_total || Number(item.unit_price || 0) * Number(item.quantity || 0), item.currency || order.currency) + '</td></tr>').join('');
  root.innerHTML = '<div class="order-detail-overlay" role="dialog" aria-modal="true" aria-label="تفاصيل الطلب"><article class="order-detail-card"><div class="order-detail-head"><div><span class="eyebrow">ORDER DETAILS</span><h3>' + esc(order.order_id) + '</h3><span class="tag">' + esc(adminOrderStatusLabel(order.status)) + '</span></div><button type="button" class="receipt-close" data-close-order-details>إغلاق ×</button></div><div class="order-detail-grid"><section><h4>بيانات العميل</h4><p><b>الاسم:</b> ' + esc(order.customer_name || '—') + '</p><p><b>الهاتف:</b> ' + esc(order.phone || '—') + '</p><p><b>المدينة / المنطقة:</b> ' + esc(order.city || '—') + '</p><p><b>العنوان:</b> ' + esc(order.address || '—') + '</p><p><b>تاريخ الطلب:</b> ' + esc(order.created_at || '—') + '</p><p><b>ملاحظات العميل:</b> ' + esc(order.notes || 'لا توجد ملاحظات') + '</p></section><section><h4>ملخص الطلب</h4><p><b>عدد القطع:</b> ' + items.reduce((n,x)=>n+Number(x.quantity||0),0) + '</p><p><b>الإجمالي:</b> ' + money(order.total,order.currency) + '</p><p><b>حالة الطلب:</b> ' + esc(adminOrderStatusLabel(order.status)) + '</p><p><b>حالة حجز المخزون:</b> ' + (String(order.stock_reserved)==='true' || order.stock_reserved===true ? 'محجوز' : 'غير محجوز') + '</p>' + (order.payment_receipt_file_id ? '<p><b>سند الدفع:</b> مرفق ومحفوظ بشكل خاص</p><button type="button" class="primary-btn" data-detail-receipt="' + esc(order.order_id) + '">عرض سند الدفع</button>' : '<p>لا يوجد سند دفع مرفق.</p>') + '<div class="order-whatsapp-action"><button type="button" class="whatsapp-order-btn" data-send-order-whatsapp="' + esc(order.order_id) + '">تجهيز رسالة واتساب للعميل</button><small>ستفتح رسالة جاهزة للمراجعة والإرسال من حساب واتساب المتجر.</small></div></section></div><div class="order-detail-items"><h4>المنتجات المطلوبة</h4><div class="table-wrap"><table><thead><tr><th>المنتج / الخيار</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead><tbody>' + (itemRows || '<tr><td colspan="4">لا توجد عناصر مسجلة.</td></tr>') + '</tbody></table></div></div></article></div>';
  root.querySelector('[data-send-order-whatsapp]')?.addEventListener('click', event => {
    const phone = aslWhatsAppNumber(order.phone);
    if (!phone) { alert('رقم هاتف العميل غير صالح لفتح واتساب. راجع الرقم في الطلب.'); return; }
    const url = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(aslOrderWhatsAppMessage(order));
    window.open(url, '_blank', 'noopener,noreferrer');
  });
  root.querySelector('[data-close-order-details]').addEventListener('click',()=>{root.innerHTML=''});
  root.querySelector('.order-detail-overlay').addEventListener('click',event=>{if(event.target.classList.contains('order-detail-overlay'))root.innerHTML=''});
  root.querySelector('[data-detail-receipt]')?.addEventListener('click',()=>root.querySelector('[data-close-order-details]').click() || document.querySelector('[data-view-receipt="' + CSS.escape(order.order_id) + '"]')?.click());
}

document.getElementById('orderSearch')?.addEventListener('input', renderAdminOrders);
document.getElementById('orderStatusFilter')?.addEventListener('change', renderAdminOrders);
document.getElementById('refreshOrders')?.addEventListener('click', async event => {
  const button = event.currentTarget; button.disabled = true; button.textContent = 'جارٍ التحديث…';
  try { await loadAdminOrders(); } finally { button.disabled = false; button.textContent = 'تحديث الطلبات'; }
});
document.getElementById('ordersTable')?.addEventListener('click', event => {
  const button = event.target.closest('[data-view-order]');
  if (button) showAdminOrderDetails(button.dataset.viewOrder);
});
document.getElementById('exportOrdersCsv')?.addEventListener('click', exportAdminOrdersCsv);
document.getElementById('runReport')?.addEventListener('click',renderAdminReports);
document.getElementById('exportReport')?.addEventListener('click',exportAdminReportCsv);
document.getElementById('reportInventoryCsv')?.addEventListener('click',exportAslInventoryCsv);
document.getElementById('saveBackupMode')?.addEventListener('click',saveAdminBackupMode);
document.getElementById('runBackupNow')?.addEventListener('click',runAdminBackupNow);
document.getElementById('refreshBackups')?.addEventListener('click',loadAdminBackupStatus);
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
    const raw = atob(result.base64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const blob = new Blob([bytes], {type: result.mimeType});
    const objectUrl = URL.createObjectURL(blob);
    const isPdf = result.mimeType === 'application/pdf';
    const overlay = document.createElement('div');
    overlay.className = 'receipt-overlay';
    overlay.innerHTML = '<div class="receipt-viewer"><button type="button" class="receipt-close">إغلاق ×</button><h3>سند الدفع · ' + esc(button.dataset.viewReceipt) + '</h3>' + (isPdf ? '<iframe title="سند الدفع PDF" src="' + objectUrl + '" style="width:min(90vw,900px);height:72vh;border:0;background:#fff"></iframe>' : '<img src="' + objectUrl + '" alt="سند الدفع المرفوع">') + '</div>';
    const closeReceipt = () => { URL.revokeObjectURL(objectUrl); overlay.remove(); };
    overlay.addEventListener('click', e => { if (e.target === overlay || e.target.closest('.receipt-close')) closeReceipt(); });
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
  Promise.all([loadAdminCatalog(), loadImageDrafts(), loadAdminOrders(), loadAdminBackupStatus()])
    .then(() => { openTab('products'); setLoginStatus(''); })
    .catch(error => {
      sessionStorage.removeItem(ASL_IMAGE_SESSION_KEY);
      showImageManager(false);
      setLoginStatus(error.message, 'error');
    });
} else {
  showImageManager(false);
}


// Isolated Web Push administration. The admin token exists in sessionStorage only.
const ASL_PUSH_API = "https://asl-coffee-api.ese37522.workers.dev";
const ASL_PUSH_ADMIN_TOKEN_KEY = "asl_push_admin_token_v1";
let aslPushSubscriptions = [];

function pushAdminToken() {
  const input = document.getElementById("pushAdminToken");
  const token = (input?.value || sessionStorage.getItem(ASL_PUSH_ADMIN_TOKEN_KEY) || "").trim();
  if (input && token) sessionStorage.setItem(ASL_PUSH_ADMIN_TOKEN_KEY, token);
  return token;
}

async function pushAdminApi(path, options = {}) {
  const token = pushAdminToken();
  if (!token) throw new Error("أدخل رمز PUSH_ADMIN_TOKEN أولاً.");
  const response = await fetch(ASL_PUSH_API + path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      authorization: "Bearer " + token,
      ...(options.body ? { "content-type": "application/json" } : {})
    },
    cache: "no-store"
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result?.ok) throw new Error(result?.error || ("تعذر تنفيذ الطلب (" + response.status + ")"));
  return result;
}

async function loadAdminPushStatus() {
  if (!imageSession()) return;
  const status = document.getElementById("pushAdminStatus");
  if (status) { status.textContent = "جارٍ تحميل اشتراكات Web Push…"; status.dataset.type = "info"; }
  try {
    const result = await pushAdminApi("/v1/push/admin/subscriptions");
    aslPushSubscriptions = result.subscriptions || [];
    const active = aslPushSubscriptions.filter(item => item.status === "active");
    document.getElementById("pushMetrics").innerHTML = [
      metric("إجمالي الأجهزة", result.total || 0, "اشتراكات Web Push في Google Sheets"),
      metric("أجهزة نشطة", result.active || 0, "متاحة للاختبار الفردي")
    ].join("");
    const select = document.getElementById("pushTestSubscription");
    select.innerHTML = active.length
      ? active.map((item, index) => '<option value="' + esc(item.subscriptionId) + '">' + esc("جهاز " + (index + 1) + " · " + item.subscriptionId.slice(0, 8)) + "</option>").join("")
      : '<option value="">لا توجد أجهزة نشطة</option>';
    document.getElementById("pushSubscriptionsTable").innerHTML = aslPushSubscriptions.length
      ? aslPushSubscriptions.map(item => "<tr><td><code>" + esc(item.subscriptionId) + "</code></td><td><span class=\"tag " + (item.status === "active" ? "good" : "bad") + "\">" + esc(item.status) + "</span></td><td>" + esc(item.createdAt ? new Date(item.createdAt).toLocaleString("ar") : "—") + "</td><td>" + esc(item.updatedAt ? new Date(item.updatedAt).toLocaleString("ar") : "—") + "</td></tr>").join("")
      : '<tr><td colspan="4" class="empty">لم يتم تسجيل أي جهاز اختبار بعد.</td></tr>';
    if (status) { status.textContent = "تم تحديث بيانات الأجهزة من Google Sheets."; status.dataset.type = "success"; }
  } catch (error) {
    if (status) { status.textContent = "تعذر تحميل الإشعارات: " + error.message; status.dataset.type = "error"; }
  }
}

document.getElementById("pushAdminToken")?.addEventListener("change", event => {
  const token = String(event.target.value || "").trim();
  if (token) sessionStorage.setItem(ASL_PUSH_ADMIN_TOKEN_KEY, token);
  else sessionStorage.removeItem(ASL_PUSH_ADMIN_TOKEN_KEY);
});
document.getElementById("refreshPushStatus")?.addEventListener("click", loadAdminPushStatus);
document.getElementById("sendPushTest")?.addEventListener("click", async () => {
  const button = document.getElementById("sendPushTest");
  const status = document.getElementById("pushAdminStatus");
  const subscriptionId = document.getElementById("pushTestSubscription").value;
  if (!subscriptionId) { status.textContent = "اختر جهازًا نشطًا أولاً."; status.dataset.type = "error"; return; }
  button.disabled = true;
  status.textContent = "جارٍ إرسال إشعار إلى الجهاز المحدد فقط…";
  status.dataset.type = "info";
  try {
    await pushAdminApi("/v1/push/admin/send-test", {
      method: "POST",
      body: JSON.stringify({
        subscriptionId,
        title: document.getElementById("pushTestTitle").value,
        body: document.getElementById("pushTestMessage").value
      })
    });
    status.textContent = "تم إرسال الإشعار التجريبي إلى الجهاز المحدد.";
    status.dataset.type = "success";
  } catch (error) {
    status.textContent = "فشل إرسال الاختبار: " + error.message;
    status.dataset.type = "error";
  } finally { button.disabled = false; }
});

const pushTokenInput = document.getElementById("pushAdminToken");
if (pushTokenInput) pushTokenInput.value = sessionStorage.getItem(ASL_PUSH_ADMIN_TOKEN_KEY) || "";
