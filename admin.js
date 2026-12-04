const KEY='asl_mvp_v1';const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}};const db=read(KEY,{products:[],orders:[],discounts:[]});const quizzes=read('asl_quiz_responses_v1',[]);const money=(n,c)=>new Intl.NumberFormat('ar').format(n||0)+' '+(c==='YER'?'ر.ي':'ر.س');const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const statuses={new:'جديد',confirmed:'مؤكد',preparing:'قيد التجهيز',shipped:'تم الشحن',delivered:'تم التسليم',cancelled:'ملغي'};const sold={};db.orders.filter(o=>o.status!=='cancelled').forEach(o=>(o.items||[]).forEach(i=>{sold[i.id]=(sold[i.id]||0)+Number(i.qty||0)}));const totalOrders=db.orders.length;const totalItems=Object.values(sold).reduce((a,b)=>a+b,0);const currencies=['YER','SAR'];function metric(label,value,note=''){return '<article class="metric"><span>'+label+'</span><strong>'+value+'</strong><small>'+note+'</small></article>'}function render(){const revenues=currencies.map(c=>({c,n:db.orders.filter(o=>o.currency===c&&o.status!=='cancelled').reduce((s,o)=>s+Number(o.total||0),0)}));document.getElementById('metrics').innerHTML=[metric('إجمالي الطلبات',totalOrders,'كل الطلبات المسجلة محليًا'),metric('القطع المطلوبة',totalItems,'مجموع كميات المنتجات'),metric('المنتجات المنشورة',db.products.filter(p=>p.active).length,'ضمن كتالوج المتجر'),metric('إجمالي المبيعات',revenues.map(x=>money(x.n,x.c)).join(' · '),'مفصولة حسب العملة')].join('');const top=db.products.map(p=>({p,n:sold[p.id]||0})).sort((a,b)=>b.n-a.n);const max=Math.max(1,...top.map(x=>x.n));document.getElementById('topProducts').innerHTML=top.length?top.map((x,i)=>'<div class="rank-row"><span class="rank-number">'+(i+1)+'</span><div class="rank-info"><strong>'+esc(x.p.name)+'</strong><small>'+esc(x.p.origin)+' · '+x.n+' قطعة مطلوبة</small><div class="bar"><i style="width:'+(x.n/max*100)+'%"></i></div></div><b class="rank-value">'+x.n+'</b></div>').join(''):'<div class="empty">لا توجد منتجات مسجلة.</div>';document.getElementById('orderBreakdown').innerHTML=Object.entries(statuses).map(([k,v])=>'<div class="status-row"><span>'+v+'</span><b class="status-count">'+db.orders.filter(o=>o.status===k).length+'</b></div>').join('');document.getElementById('recentOrders').innerHTML=db.orders.slice(0,6).map(o=>'<tr><td><strong>'+esc(o.id)+'</strong></td><td>'+esc(o.name)+'</td><td>'+((o.items||[]).reduce((s,i)=>s+i.qty,0))+' قطع</td><td>'+money(o.total,o.currency)+'</td><td><span class="tag">'+(statuses[o.status]||o.status)+'</span></td></tr>').join('')||'<tr><td colspan="5" class="empty">لا توجد طلبات تجريبية بعد.</td></tr>';document.getElementById('productsTable').innerHTML=db.products.map(p=>'<tr><td><strong>'+esc(p.name)+'</strong></td><td>'+esc(p.origin)+'</td><td>'+money(p.price,p.currency)+'</td><td>'+p.currency+'</td><td>'+p.stock+'</td><td>'+ (sold[p.id]||0)+'</td><td><span class="tag '+(p.stock>0?'good':'bad')+'">'+(p.active?(p.stock>0?'متوفر':'نفد المخزون'):'مخفي')+'</span></td></tr>').join('')||'<tr><td colspan="7" class="empty">لا توجد منتجات.</td></tr>';document.getElementById('ordersTable').innerHTML=db.orders.map(o=>'<tr><td>'+esc(o.id)+'</td><td>'+esc(o.name)+'</td><td>'+esc(o.date)+'</td><td>'+(o.items||[]).reduce((s,i)=>s+i.qty,0)+'</td><td>'+money(o.total,o.currency)+'</td><td><span class="tag">'+(statuses[o.status]||o.status)+'</span></td></tr>').join('')||'<tr><td colspan="6" class="empty">لا توجد طلبات.</td></tr>';document.getElementById('discountsTable').innerHTML=db.discounts.map(c=>'<tr><td><strong>'+esc(c.code)+'</strong></td><td>'+esc(c.influencer)+'</td><td>'+(c.type==='percent'?c.value+'%':c.value)+'</td><td>'+c.uses+' / '+c.limit+'</td><td><span class="tag">'+(c.active?'نشط':'متوقف')+'</span></td></tr>').join('')||'<tr><td colspan="5" class="empty">لا توجد أكواد.</td></tr>';document.getElementById('tasteMetrics').innerHTML=[metric('عدد الاختبارات',quizzes.length,'استجابات مسجلة على هذا المتصفح'),metric('السؤال الأول','الحموضة','واضحة · معتدلة · منخفضة'),metric('عدد الأسئلة',4,'اختبار الذوق الحالي'),metric('مصدر البيانات','محلي','سيتم ربطه لاحقًا بمصدر مركزي')].join('');const keys={acidity:'الحموضة',sweetness:'الحلاوة',flavorGroup:'مجموعة النكهات',body:'القوام'};const labels={high:'واضحة',balanced:'معتدلة / متوازنة',low:'منخفضة',caramel:'كراميل · دبس · شوكولاتة',citrus:'شوكولاتة · لايم · برقوق',dried:'فواكه مجففة · سكر بني · كاكاو',light:'خفيف',medium:'متوسط',full:'ممتلئ'};let counts={};quizzes.forEach(q=>Object.entries(q.answers||{}).forEach(([k,v])=>{const id=k+':'+v;counts[id]=(counts[id]||0)+1}));document.getElementById('tasteBreakdown').innerHTML=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([id,n],i)=>{const [k,v]=id.split(':');return '<div class="rank-row"><span class="rank-number">'+(i+1)+'</span><div class="rank-info"><strong>'+keys[k]+'</strong><small>'+labels[v]+'</small></div><b class="rank-value">'+n+'</b></div>'}).join('')||'<div class="empty">ستظهر تفضيلات العملاء بعد إكمال اختبار الذوق.</div>';document.getElementById('recentQuizzes').innerHTML=quizzes.slice(-6).reverse().map(q=>'<div class="status-row"><span>'+new Date(q.date).toLocaleString('ar')+'</span><b class="taste-pill">'+Object.keys(q.answers||{}).length+' إجابات</b></div>').join('')||'<div class="empty">لا توجد نتائج اختبار بعد.</div>'}
function openTab(tab){document.querySelectorAll('.tab-panel').forEach(x=>x.classList.toggle('active',x.id===tab));document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));const names={overview:'نظرة عامة',products:'المحاصيل والمخزون',images:'صور المنتجات',orders:'الطلبات',discounts:'أكواد المؤثرين',taste:'تحليل ذوق العملاء'};document.getElementById('pageTitle').textContent=names[tab]||names.overview}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>openTab(b.dataset.tab)));document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>openTab(b.dataset.goto)));document.addEventListener('click',e=>{const t=e.target;if(t.dataset.toggleProduct){const p=db.products.find(x=>x.id===t.dataset.toggleProduct);if(p){p.active=!p.active;localStorage.setItem(KEY,JSON.stringify(db));location.reload()}}if(t.dataset.stockProduct){const p=db.products.find(x=>x.id===t.dataset.stockProduct);if(p){const n=prompt('أدخل كمية المخزون الجديدة',String(p.stock));if(n!==null&&n.trim()!==''&&Number.isInteger(Number(n))&&Number(n)>=0){p.stock=Number(n);localStorage.setItem(KEY,JSON.stringify(db));location.reload()}}}if(t.dataset.toggleDiscount){const d=db.discounts.find(x=>x.id===t.dataset.toggleDiscount);if(d){d.active=!d.active;localStorage.setItem(KEY,JSON.stringify(db));location.reload()}}});document.addEventListener('change',e=>{if(e.target.dataset.orderStatus){const o=db.orders.find(x=>x.id===e.target.dataset.orderStatus);if(o){o.status=e.target.value;localStorage.setItem(KEY,JSON.stringify(db));location.reload()}}});document.getElementById('previewAccess').addEventListener('click',()=>document.getElementById('previewGate').classList.add('hidden'));document.getElementById('resetDemo').addEventListener('click',()=>{if(confirm('إعادة بيانات المتجر التجريبية؟')){localStorage.removeItem(KEY);localStorage.removeItem('asl_quiz_responses_v1');location.reload()}});render();


// ASL private image workflow. Drafts remain in private Drive until explicitly published.
const ASL_IMAGE_API = 'https://script.google.com/macros/s/AKfycbwzIZn9u6sKUJtSzni9fE5taY9nCOjn_v5GRA7usChrc6DEDvqBytTVRh6zp-3eO0bI/exec';
const ASL_IMAGE_SESSION_KEY = 'asl_image_admin_session_v1';
const imageAuthCard = document.getElementById('imageAuthCard');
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
  imageAuthCard.hidden = isLoggedIn;
  imageManager.hidden = !isLoggedIn;
}

async function loadImageProducts() {
  const response = await fetch(ASL_IMAGE_API + '?action=publicCatalog', { cache: 'no-store' });
  const result = await response.json();
  if (!result.ok) throw new Error(result.error || 'تعذر تحميل المنتجات');
  const select = document.getElementById('imageProductSelect');
  const products = result.data?.products || [];
  select.innerHTML = '<option value="">اختر المنتج عند النشر</option>' +
    products.map(p => '<option value="' + esc(p.product_id) + '">' + esc(p.name) + '</option>').join('');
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

document.getElementById('imageLoginForm').addEventListener('submit', async event => {
  event.preventDefault();
  const passwordInput = document.getElementById('imageAdminPassword');
  const password = passwordInput.value;
  const button = event.submitter;
  button.disabled = true;
  setImageStatus('جارٍ التحقق من صلاحية الدخول...');
  try {
    const result = await imageApi({ action: 'imageAdminLogin', password });
    sessionStorage.setItem(ASL_IMAGE_SESSION_KEY, result.sessionToken);
    passwordInput.value = '';
    showImageManager(true);
    await loadImageProducts();
    await loadImageDrafts();
    setImageStatus('تم تسجيل الدخول. الصور الجديدة ستبقى خاصة حتى تنشرها.', 'success');
  } catch (error) {
    setImageStatus(error.message, 'error');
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

if (imageSession()) {
  showImageManager(true);
  Promise.all([loadImageProducts(), loadImageDrafts()])
    .then(() => setImageStatus('تم استعادة جلسة إدارة الصور.'))
    .catch(error => {
      sessionStorage.removeItem(ASL_IMAGE_SESSION_KEY);
      showImageManager(false);
      setImageStatus(error.message, 'error');
    });
} else {
  showImageManager(false);
}
