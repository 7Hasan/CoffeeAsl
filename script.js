
const KEY='asl_mvp_v1';
const seed={
 products:[
 {id:'ASL-001',name:'إثيوبيا سيداما',origin:'إثيوبيا',process:'مغسولة',roast:'خفيف',notes:['زهور','فاكهية'],tasteProfile:{acidity:'high',sweetness:'balanced',flavorGroup:'citrus',body:'light'},weight:250,price:8500,currency:'YER',stock:12,active:true,desc:'قهوة مشرقة بإيحاءات زهرية وفاكهية، مناسبة للقهوة المقطرة.'},
 {id:'ASL-002',name:'البرازيل سانتوس',origin:'البرازيل',process:'مجففة',roast:'متوسط',notes:['شوكولاتة','مكسرات'],tasteProfile:{acidity:'low',sweetness:'high',flavorGroup:'caramel',body:'medium'},weight:250,price:48,currency:'SAR',stock:8,active:true,desc:'قوام متوازن وحلاوة لطيفة مع الشوكولاتة والمكسرات.'},
 {id:'ASL-003',name:'أوغندا بوجيسو',origin:'أوغندا',process:'طبيعية',roast:'متوسط',notes:['شوكولاتة','فاكهية'],tasteProfile:{acidity:'balanced',sweetness:'balanced',flavorGroup:'dried',body:'full'},weight:250,price:7200,currency:'YER',stock:0,active:true,desc:'قوام ممتلئ ونكهات عميقة لمحبي القهوة الغنية.'}
 ],
 orders:[],
 discounts:[
 {id:'DISC-01',code:'ASL10',influencer:'تجربة المؤثر',type:'percent',value:10,active:true,uses:0,limit:20}
 ],
 cart:[]
};
let db=load();
let catalogueFilters={origin:'all',availability:'all',search:''};
let quizIndex=0;let quizAnswers={};let quizResultShown=false;const quizQuestions=[{key:'acidity',title:'كيف تحب حموضة قهوتك؟',hint:'الإحساس الأول في رشفة القهوة',options:[['high','واضحة ومنعشة'],['balanced','معتدلة ومتوازنة'],['low','منخفضة وناعمة']]},{key:'sweetness',title:'أي مستوى حلاوة تفضّل؟',hint:'من دون إضافة السكر',options:[['high','حلاوة واضحة'],['balanced','حلاوة متوازنة'],['low','حلاوة خفيفة']]},{key:'flavorGroup',title:'أي مجموعة نكهات تجذبك أكثر؟',hint:'اختر المجموعة الأقرب لذوقك',options:[['caramel','كراميل · دبس · شوكولاتة'],['citrus','شوكولاتة · لايم · برقوق'],['dried','فواكه مجففة · سكر بني · كاكاو']]},{key:'body',title:'كيف تحب قوام القهوة؟',hint:'إحساس القهوة في الفم',options:[['light','خفيف'],['medium','متوسط'],['full','ممتلئ']]}];
function load(){try{return JSON.parse(localStorage.getItem(KEY))||structuredClone(seed)}catch(e){return structuredClone(seed)}}
function save(){localStorage.setItem(KEY,JSON.stringify(db));renderAll()}
function money(n,c){return new Intl.NumberFormat('ar').format(n)+' '+(c==='YER'?'ر.ي':'ر.س')}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function toast(s){let el=document.getElementById('toast');el.textContent=s;el.classList.remove('hide');setTimeout(()=>el.classList.add('hide'),2600)}
function activeProducts(){return db.products.filter(p=>p.active)}
function productCard(p){let available=(p.variants||[]).filter(v=>v.status==='active'&&v.stock_quantity>0&&v.price!==null&&v.price!==undefined&&v.price!==''&&Number.isFinite(Number(v.price)));let starting=available.length?Math.min(...available.map(v=>Number(v.price))):null;let weightLabel=available.length===1?'خيار واحد متاح':available.length+' خيارات متاحة';let symbol=p.origin==='إثيوبيا'?'✿':p.origin==='البرازيل'?'◉':'✦';let visual=p.imageUrl?'<img src="'+esc(p.imageUrl)+'" alt="'+esc(p.name)+'" loading="lazy">':'<div class="coffee-art"><span>'+symbol+'</span><small>ASL / COFFEE</small></div>';return '<article class="product reveal is-visible" role="link" tabindex="0" aria-label="عرض تفاصيل '+esc(p.name)+'" onclick="location.href=\'./product.html?id='+encodeURIComponent(esc(p.id))+'\'" onkeydown="if(event.target.closest(\'button\'))return;if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();location.href=\'./product.html?id='+encodeURIComponent(esc(p.id))+'\'}"><div class="productvisual">'+visual+'<b class="stocktag '+(available.length?'':'out')+'">'+(available.length?'متوفر الآن':'نفدت الكمية')+'</b></div><div class="productbody"><div class="product-origin">'+esc(p.origin||'')+(p.origin&&p.process?' <span>•</span> ':'')+esc(p.process||'')+'</div><h3>'+esc(p.name)+'</h3><div class="productmeta">'+(p.notes||[]).map(n=>'<span class="chip">'+esc(n)+'</span>').join('')+'</div><p class="muted">'+esc(p.desc||'')+'</p><div class="product-specs"><span>'+weightLabel+'</span><span>تحميص '+esc(p.roast||'—')+'</span></div><div class="productfoot"><div><small class="price-caption">'+(starting===null?'السعر':available.length===1?'السعر':'يبدأ من')+'</small><strong class="price">'+(starting===null?'غير متاح':money(starting,available[0].currency))+'</strong></div><button class="btn add-btn" type="button" '+(available.length?'':'disabled')+' onclick="event.stopPropagation();openProduct(\''+esc(p.id)+'\')">إضافة إلى السلة</button></div></div></article>'}let catalogueLoading=true;let catalogueLoadError=false;function renderStore(){let grid=document.getElementById('productGrid');if(catalogueLoading){grid.innerHTML='<div class="empty filter-empty"><strong>جارٍ تحميل المحاصيل</strong><span>نحدّث قائمة المحاصيل من قاعدة بيانات أصل…</span></div>';return}if(catalogueLoadError){grid.innerHTML='<div class="empty filter-empty"><strong>تعذر تحميل المحاصيل حاليًا</strong><span>أعد تحميل الصفحة بعد قليل.</span></div>';return}let org=catalogueFilters.origin,av=catalogueFilters.availability,q=catalogueFilters.search.toLocaleLowerCase();let ps=activeProducts().filter(p=>(org==='all'||p.origin===org)&&(av!=='available'||p.stock>0)&&(!q||(p.name+' '+p.origin+' '+(p.notes||[]).join(' ')).toLocaleLowerCase().includes(q)));grid.innerHTML=ps.length?ps.map(productCard).join(''):'<div class="empty filter-empty"><strong>لم نعثر على محصول مطابق</strong><span>جرّب تغيير كلمة البحث أو خيارات التصفية.</span></div>';document.getElementById('productCount').textContent=ps.length+' محاصيل';document.getElementById('cartCount').textContent=db.cart.reduce((a,x)=>a+x.qty,0);let originLabel=document.getElementById('originFilterLabel');if(originLabel)originLabel.textContent=org==='all'?'كل المناشئ':org;let stockLabel=document.getElementById('stockFilterLabel');if(stockLabel)stockLabel.textContent=av==='available'?'المتوفر فقط':'كل الحالات';document.querySelectorAll('[data-origin]').forEach(b=>b.classList.toggle('selected',b.dataset.origin===org));document.querySelectorAll('[data-stock]').forEach(b=>b.classList.toggle('selected',b.dataset.stock===av))}function getVariant(product,variantId){return(product.variants||[]).find(v=>v.variant_id===variantId)||null}
function openProduct(id){let p=db.products.find(x=>x.id===id);if(!p)return;let variants=(p.variants||[]).filter(v=>v.status==='active'&&v.stock_quantity>0&&v.price!==null&&v.price!==undefined&&v.price!==''&&Number.isFinite(Number(v.price)));if(variants.length===1)return addCart(p.id,variants[0].variant_id);let root=document.getElementById('modalRoot');root.innerHTML='<div class="modalback" onclick="if(event.target===this)closeModal()"><div class="modal"><div class="modalhead"><h3>'+esc(p.name)+'</h3><button class="close" onclick="closeModal()">×</button></div>'+(p.imageUrl?'<img src="'+esc(p.imageUrl)+'" alt="'+esc(p.name)+'" style="width:100%;max-height:220px;object-fit:cover;border-radius:6px;margin-bottom:14px">':'')+'<p class="muted">'+esc(p.desc||'')+'</p><h4>اختر الوزن المناسب</h4>'+(variants.length?variants.map(v=>'<div class="cartline"><div><strong>'+esc(String(v.variant_name||((v.weight_grams||'')+' جرام')).replace(/كجم/g,'كيلو').replace(/جم/g,'جرام'))+'</strong><div class="muted">'+money(v.price,v.currency)+' · متوفر: '+Number(v.stock_quantity)+'</div></div><button class="btn" onclick="addCart(\''+p.id+'\',\''+v.variant_id+'\')">أضف للسلة</button></div>').join(''):'<div class="empty">لا توجد أوزان وأسعار متاحة لهذا المحصول حالياً.</div>')+'</div></div>'}
function addCart(id,variantId){let p=db.products.find(x=>x.id===id),v=p&&getVariant(p,variantId);if(!p||!p.active||!v||Number(v.stock_quantity)<=0||v.price===null||v.price===undefined||v.price===''||!Number.isFinite(Number(v.price)))return toast('هذا الخيار غير متوفر حاليًا');if(db.cart.length&&db.cart.some(x=>{let q=db.products.find(p=>p.id===x.id),qv=q&&getVariant(q,x.variantId);return qv&&qv.currency!==v.currency}))return toast('لا يمكن جمع عملتين في سلة واحدة. أنهِ السلة الحالية أولًا.');let line=db.cart.find(x=>x.id===id&&x.variantId===variantId);if(line){if(line.qty>=Number(v.stock_quantity))return toast('الكمية المطلوبة تتجاوز المخزون');line.qty++}else db.cart.push({id,variantId,qty:1});save();toast('تمت إضافة الخيار إلى السلة');closeModal()}
function cartLines(){return db.cart.map(x=>{let p=db.products.find(p=>p.id===x.id),v=p&&getVariant(p,x.variantId);return{x,p,v}}).filter(z=>z.p&&z.v)}
function showCart(){let root=document.getElementById('modalRoot'),lines=cartLines(),cur=lines[0]?.v.currency,subtotal=lines.reduce((s,z)=>s+Number(z.v.price)*z.x.qty,0);root.innerHTML='<div class="modalback" onclick="if(event.target===this)closeModal()"><div class="modal"><div class="modalhead"><h3>سلة مشترياتك</h3><button class="close" onclick="closeModal()">×</button></div>'+(lines.length?lines.map(z=>'<div class="cartline"><div><strong>'+esc(z.p.name)+'</strong><div class="muted">'+esc(String(z.v.variant_name||((z.v.weight_grams||'')+' جرام')).replace(/كجم/g,'كيلو').replace(/جم/g,'جرام'))+' · '+money(z.v.price,z.v.currency)+'</div></div><div class="qty"><button onclick="changeQty(\''+z.p.id+'\',\''+z.v.variant_id+'\',-1)">−</button>'+z.x.qty+'<button onclick="changeQty(\''+z.p.id+'\',\''+z.v.variant_id+'\',1)">+</button><button class="btn danger" onclick="removeCart(\''+z.p.id+'\',\''+z.v.variant_id+'\')">×</button></div></div>').join(''):'<div class="empty">السلة فارغة.</div>')+(lines.length?'<div class="totalrow"><span>الإجمالي قبل الخصم</span><strong>'+money(subtotal,cur)+'</strong></div><button class="btn" style="width:100%;margin-top:12px" onclick="showCheckout()">متابعة إتمام الطلب</button>':'')+'</div></div>'}
function closeModal(){document.getElementById('modalRoot').innerHTML=''}
function changeQty(id,variantId,d){let l=db.cart.find(x=>x.id===id&&x.variantId===variantId),p=db.products.find(x=>x.id===id),v=p&&getVariant(p,variantId);if(!l||!v)return;if(d>0&&l.qty>=Number(v.stock_quantity))return toast('لا توجد كمية إضافية');l.qty+=d;if(l.qty<=0)db.cart=db.cart.filter(x=>!(x.id===id&&x.variantId===variantId));save();showCart()}
function removeCart(id,variantId){db.cart=db.cart.filter(x=>!(x.id===id&&x.variantId===variantId));save();showCart()}
function showCheckout(){let lines=cartLines();if(!lines.length)return;let cur=lines[0].v.currency,sub=lines.reduce((s,z)=>s+Number(z.v.price)*z.x.qty,0);document.getElementById('modalRoot').innerHTML='<div class="modalback"><div class="modal"><div class="modalhead"><h3>إتمام الطلب</h3><button class="close" onclick="showCart()">×</button></div><div class="notice">بعد إرسال الطلب سنراجع سند الإيداع أو التحويل. لا يبدأ تجهيز الطلب حتى يتم التحقق من الدفع.</div><form id="checkoutForm" class="formgrid"><div class="field"><label>الاسم</label><input name="name" required maxlength="70" autocomplete="name"></div><div class="field"><label>رقم الهاتف</label><input name="phone" required maxlength="20" autocomplete="tel"></div><div class="field"><label>المدينة / المنطقة</label><input name="city" required maxlength="70"></div><div class="field"><label>العنوان التفصيلي</label><input name="address" required maxlength="150"></div><div class="field full"><label>ملاحظات (اختياري)</label><textarea name="notes" maxlength="300"></textarea></div><div class="field full"><label>سند الإيداع / التحويل <span aria-hidden="true">*</span></label><input name="paymentReceipt" type="file" accept="application/pdf,image/jpeg,image/png,image/webp,.pdf" required><small class="muted">ارفع ملف PDF أو صورة JPG أو PNG أو WebP. الحد الأقصى 5MB لملف PDF و1.8MB للصورة بعد الضغط، وسيُحفظ السند بشكل خاص للمراجعة.</small></div><div class="field full"><div class="totalrow"><span>إجمالي الطلب</span><strong>'+money(sub,cur)+'</strong></div><small class="muted">سيُعاد التحقق من الأسعار والمخزون عند استلام الطلب.</small></div><div class="field full"><button class="btn" type="submit">إرسال الطلب مع سند الدفع</button></div></form></div></div>';document.getElementById('checkoutForm').addEventListener('submit',e=>{e.preventDefault();placeOrder(new FormData(e.target),cur,sub)})}
async function preparePaymentReceipt(file){if(!file)throw new Error('أرفق سند الدفع أولاً.');const isPdf=file.type==='application/pdf'||/\.pdf$/i.test(file.name);if(isPdf){if(file.size>5*1024*1024)throw new Error('حجم ملف PDF يجب ألا يتجاوز 5MB.');const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('تعذرت قراءة ملف PDF.'));reader.readAsDataURL(file)});return{fileName:file.name||'payment-receipt.pdf',mimeType:'application/pdf',base64:dataUrl.split(',')[1]}}if(!/^image\/(jpeg|png|webp)$/.test(file.type))throw new Error('الصيغ المدعومة: PDF أو JPG أو PNG أو WebP.');if(file.size>12*1024*1024)throw new Error('حجم الصورة كبير. اختر صورة لا تتجاوز 12MB.');const bitmap=await createImageBitmap(file);const scale=Math.min(1,1500/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const context=canvas.getContext('2d');context.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();let blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.78));if(!blob)throw new Error('تعذر تجهيز السند.');if(blob.size>1800000)blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.62));if(!blob||blob.size>1800000)throw new Error('حجم الصورة بعد الضغط يتجاوز 1.8MB. اختر صورة أصغر.');const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('تعذرت قراءة الصورة.'));reader.readAsDataURL(blob)});return{fileName:(file.name.replace(/\.[^.]+$/,'')||'payment-receipt')+'.webp',mimeType:'image/webp',base64:dataUrl.split(',')[1]}}
async function placeOrder(fd,cur,sub){const lines=cartLines();for(const z of lines){if(!z.p.active||Number(z.v.stock_quantity)<z.x.qty)return toast('تغير المخزون. راجع السلة قبل المتابعة.')}const form=document.getElementById('checkoutForm'),button=form?.querySelector('button[type="submit"]');if(button){button.disabled=true;button.textContent='جارٍ إرسال الطلب والتحقق من السند...'}try{const receipt=await preparePaymentReceipt(fd.get('paymentReceipt'));const payload={action:'orderSubmit',customer:{name:String(fd.get('name')||'').trim(),phone:String(fd.get('phone')||'').trim(),city:String(fd.get('city')||'').trim(),address:String(fd.get('address')||'').trim(),notes:String(fd.get('notes')||'').trim()},items:lines.map(z=>({product_id:z.p.id,variant_id:z.v.variant_id,quantity:z.x.qty})),receipt};const response=await fetch('https://script.google.com/macros/s/AKfycbwzIZn9u6sKUJtSzni9fE5taY9nCOjn_v5GRA7usChrc6DEDvqBytTVRh6zp-3eO0bI/exec',{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(payload)});const result=await response.json();if(!response.ok||!result||result.ok!==true)throw new Error(result?.error||'تعذر إرسال الطلب. حاول مجددًا.');db.cart=[];save();const orderId=result.orderId||result.order?.order_id||'تم الاستلام';document.getElementById('modalRoot').innerHTML='<div class="modalback"><div class="modal" style="text-align:center"><div style="font-size:48px">✓</div><h2>تم استلام طلبك</h2><p>رقم الطلب: <strong>'+esc(orderId)+'</strong></p><p class="muted">وصلنا سند الدفع، والطلب الآن بانتظار المراجعة. سنبدأ التجهيز بعد التحقق من التحويل.</p><button class="btn" onclick="closeModal()">متابعة التصفح</button></div></div>';renderAll()}catch(error){toast(error.message||'تعذر إرسال الطلب.');if(button){button.disabled=false;button.textContent='إرسال الطلب مع سند الدفع'}}}
function renderQuiz(){const q=quizQuestions[quizIndex];document.getElementById('quizStepLabel').textContent='السؤال '+(quizIndex+1)+' من '+quizQuestions.length;document.getElementById('quizProgressBar').style.width=((quizIndex+1)/quizQuestions.length*100)+'%';document.getElementById('quizQuestion').innerHTML='<span class="quiz-number">0'+(quizIndex+1)+'</span><h3>'+q.title+'</h3><p>'+q.hint+'</p><div class="quiz-options">'+q.options.map(([v,label])=>'<button type="button" class="quiz-option '+(quizAnswers[q.key]===v?'selected':'')+'" data-quiz-value="'+v+'"><span>'+esc(label)+'</span><i>✓</i></button>').join('')+'</div>';document.getElementById('quizBack').disabled=quizIndex===0;document.getElementById('quizNext').disabled=!quizAnswers[q.key];document.getElementById('quizNext').innerHTML=quizIndex===quizQuestions.length-1?'اعرض نتيجتي <span>✦</span>':'التالي <span>←</span>';document.getElementById('recommendations').innerHTML='';document.querySelectorAll('[data-quiz-value]').forEach(b=>b.addEventListener('click',()=>{quizAnswers[q.key]=b.dataset.quizValue;renderQuiz()}))}
function showQuizResults(){const profiles={ 'ASL-001':{acidity:'high',sweetness:'balanced',flavorGroup:'citrus',body:'light'},'ASL-002':{acidity:'low',sweetness:'high',flavorGroup:'caramel',body:'medium'},'ASL-003':{acidity:'balanced',sweetness:'balanced',flavorGroup:'dried',body:'full'}};const matches=activeProducts().filter(p=>p.stock>0).map(p=>{const profile=p.tasteProfile||profiles[p.id]||{};let score=0;for(const q of quizQuestions)if(profile[q.key]===quizAnswers[q.key])score+=1;return {p,score}}).sort((a,b)=>b.score-a.score);const response={id:'TASTE-'+Date.now(),date:new Date().toISOString(),answers:{...quizAnswers}};try{const old=JSON.parse(localStorage.getItem('asl_quiz_responses_v1')||'[]');old.push(response);localStorage.setItem('asl_quiz_responses_v1',JSON.stringify(old.slice(-500)))}catch(e){}const root=document.getElementById('recommendations');root.innerHTML='<div class="quiz-result-head"><span class="section-overline">YOUR ASL MATCH</span><h3>هذه المحاصيل الأقرب إلى ذوقك</h3><p>النتيجة مبنية على توافق اختياراتك مع خصائص كل محصول المسجلة.</p></div>'+(matches.length?matches.map(({p,score})=>'<div class="quiz-match"><div><small>'+esc(p.origin)+' · '+esc(p.process)+'</small><strong>'+esc(p.name)+'</strong><span>'+esc(p.notes.join(' · '))+'</span></div><b>'+Math.round(score/quizQuestions.length*100)+'% توافق</b></div>').join(''):'<div class="empty">لا توجد محاصيل متاحة تطابق الاختيارات حاليًا.</div>')+'<button class="quiz-restart" id="quizRestart" type="button">أعد الاختبار</button>';document.getElementById('quizQuestion').innerHTML='';document.querySelector('.quiz-actions').classList.add('hide');document.getElementById('quizRestart').addEventListener('click',()=>{quizIndex=0;quizAnswers={};document.querySelector('.quiz-actions').classList.remove('hide');renderQuiz()})}
function renderExplorer(){renderQuiz()}
async function loadPublicCatalog(){try{const response=await fetch('https://script.google.com/macros/s/AKfycbwzIZn9u6sKUJtSzni9fE5taY9nCOjn_v5GRA7usChrc6DEDvqBytTVRh6zp-3eO0bI/exec?action=publicCatalog',{cache:'no-store'});if(!response.ok)throw new Error('HTTP '+response.status);const result=await response.json();if(!result.ok||!Array.isArray(result.data?.products))throw new Error('صيغة الكتالوج غير متوقعة');const data=result.data;const origins=new Map((data.origins||[]).map(x=>[x.origin_id,x]));const variants=new Map();(data.variants||[]).filter(v=>v.status==='active').forEach(v=>{if(!variants.has(v.product_id))variants.set(v.product_id,[]);variants.get(v.product_id).push({...v,stock_quantity:Number(v.stock_quantity||0),price:v.price===null||v.price===undefined||String(v.price).trim()===''?null:Number(v.price)})});const images=new Map();(data.images||[]).filter(x=>x.status==='active').sort((a,b)=>Number(a.sort_order||999)-Number(b.sort_order||999)).forEach(x=>{if(!images.has(x.product_id)||x.is_primary===true||x.is_primary==='true')images.set(x.product_id,x.image_url)});db.products=data.products.filter(p=>p.status==='active').sort((a,b)=>Number(a.sort_order||999)-Number(b.sort_order||999)).map(p=>{const productVariants=variants.get(p.product_id)||[],v=productVariants.slice().sort((a,b)=>Number(a.weight_grams)-Number(b.weight_grams))[0],origin=origins.get(p.origin_id),roastMap={light:'خفيف',medium:'متوسط',dark:'داكن'},weightText=String(v?.weight_grams||p.weight_description||'').match(/\d+/)?.[0]||'';return{id:p.product_id,name:p.name,origin:origin?.country||String(p.origin_id||''),process:p.process||'',roast:roastMap[p.roast_level]||p.roast_level||'',notes:[],weight:weightText,price:v?Number(v.price):null,currency:v?.currency||'',stock:productVariants.reduce((sum,item)=>sum+item.stock_quantity,0),variants:productVariants,active:true,desc:p.description||'',imageUrl:images.get(p.product_id)||'',tasteProfile:null,variantId:v?.variant_id||''}});catalogueLoading=false;catalogueLoadError=false;renderOriginFilterOptions();renderAll();renderQuiz()}catch(error){console.error('ASL public catalog:',error);catalogueLoading=false;catalogueLoadError=true;renderStore()}}
function renderAll(){renderStore()}
function renderOriginFilterOptions(){const values=[...new Set(db.products.map(p=>String(p.origin||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));if(catalogueFilters.origin!=='all'&&!values.includes(catalogueFilters.origin))catalogueFilters.origin='all';originFilterMenu.innerHTML='<div class="popover-heading"><strong>المنشأ</strong><small>اختر بلد المحصول</small></div><button type="button" data-origin="all" class="selected"><span>كل المناشئ</span><i>✓</i></button>'+values.map(value=>'<button type="button" data-origin="'+esc(value)+'"><span>'+esc(value)+'</span><i>✓</i></button>').join('')}
document.getElementById('cartOpen').addEventListener('click',showCart);
document.getElementById('quizNext').addEventListener('click',()=>{if(!quizAnswers[quizQuestions[quizIndex].key])return;if(quizIndex<quizQuestions.length-1){quizIndex++;renderQuiz()}else showQuizResults()});document.getElementById('quizBack').addEventListener('click',()=>{if(quizIndex>0){quizIndex--;renderQuiz()}});
const searchInput=document.getElementById('productSearch');
searchInput.addEventListener('input',e=>{catalogueFilters.search=e.target.value.trim();renderStore()});
const originFilterBtn=document.getElementById('originFilterBtn');
const originFilterMenu=document.getElementById('originFilterMenu');
const stockFilterBtn=document.getElementById('stockFilterBtn');
const stockFilterMenu=document.getElementById('stockFilterMenu');
function closeFilterMenus(){originFilterMenu.classList.remove('is-open');stockFilterMenu.classList.remove('is-open');originFilterBtn.setAttribute('aria-expanded','false');stockFilterBtn.setAttribute('aria-expanded','false')}
originFilterBtn.addEventListener('click',()=>{let open=!originFilterMenu.classList.contains('is-open');closeFilterMenus();originFilterMenu.classList.toggle('is-open',open);originFilterBtn.setAttribute('aria-expanded',String(open))});
stockFilterBtn.addEventListener('click',()=>{let open=!stockFilterMenu.classList.contains('is-open');closeFilterMenus();stockFilterMenu.classList.toggle('is-open',open);stockFilterBtn.setAttribute('aria-expanded',String(open))});
originFilterMenu.addEventListener('click',e=>{const b=e.target.closest('[data-origin]');if(!b)return;catalogueFilters.origin=b.dataset.origin;closeFilterMenus();renderStore()});
document.querySelectorAll('[data-stock]').forEach(b=>b.addEventListener('click',()=>{catalogueFilters.availability=b.dataset.stock;closeFilterMenus();renderStore()}));
document.addEventListener('click',e=>{if(!e.target.closest('.filter-control'))closeFilterMenus()});
const themeButton=document.getElementById('themeToggle');
function setTheme(theme){document.documentElement.dataset.theme=theme;localStorage.setItem('asl_theme',theme);themeButton.innerHTML=theme==='dark'?'☀':'☾';themeButton.setAttribute('aria-label',theme==='dark'?'تفعيل الوضع النهاري':'تفعيل الوضع الليلي');document.querySelector('meta[name="theme-color"]').setAttribute('content',theme==='dark'?'#20160f':'#f2dfc0')}
setTheme(localStorage.getItem('asl_theme')||'light');
themeButton.addEventListener('click',()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark'));
const campaignCards=[...document.querySelectorAll('.campaign-card')],campaignDots=[...document.querySelectorAll('[data-campaign]')];let campaignIndex=0,campaignTimer=null;function showCampaign(n){campaignIndex=(n+campaignCards.length)%campaignCards.length;campaignCards.forEach((x,i)=>x.classList.toggle('active',i===campaignIndex));campaignDots.forEach((x,i)=>x.classList.toggle('active',i===campaignIndex))}function startCampaigns(){if(campaignTimer)clearInterval(campaignTimer);campaignTimer=setInterval(()=>showCampaign(campaignIndex+1),5200)}document.getElementById('campaignPrev').addEventListener('click',()=>{showCampaign(campaignIndex-1);startCampaigns()});document.getElementById('campaignNext').addEventListener('click',()=>{showCampaign(campaignIndex+1);startCampaigns()});campaignDots.forEach((x,i)=>x.addEventListener('click',()=>{showCampaign(i);startCampaigns()}));document.getElementById('campaignTrack').addEventListener('mouseenter',()=>clearInterval(campaignTimer));document.getElementById('campaignTrack').addEventListener('mouseleave',startCampaigns);startCampaigns();
const slides=[...document.querySelectorAll('.hero-slide')];let activeSlide=0,slideTimer=null;
function showSlide(index){activeSlide=(index+slides.length)%slides.length;slides.forEach((s,i)=>s.classList.toggle('active',i===activeSlide));document.querySelectorAll('[data-slide-dot]').forEach((d,i)=>{d.classList.toggle('active',i===activeSlide);d.setAttribute('aria-current',i===activeSlide?'true':'false')})}
function startSlides(){if(slideTimer)clearInterval(slideTimer);slideTimer=setInterval(()=>showSlide(activeSlide+1),5600)}
document.getElementById('nextSlide').addEventListener('click',()=>{showSlide(activeSlide+1);startSlides()});
document.getElementById('prevSlide').addEventListener('click',()=>{showSlide(activeSlide-1);startSlides()});
document.querySelectorAll('[data-slide-dot]').forEach((d,i)=>d.addEventListener('click',()=>{showSlide(i);startSlides()}));
const heroCarousel=document.getElementById('heroCarousel');
heroCarousel.addEventListener('mouseenter',()=>{if(slideTimer)clearInterval(slideTimer)});
heroCarousel.addEventListener('mouseleave',startSlides);startSlides();
const mobileMenu=document.getElementById('mobileMenu'),mainNav=document.getElementById('mainNav');
mobileMenu.addEventListener('click',()=>{let open=mainNav.classList.toggle('is-open');mobileMenu.setAttribute('aria-expanded',String(open))});
mainNav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{mainNav.classList.remove('is-open');mobileMenu.setAttribute('aria-expanded','false')}));
const sections=[...document.querySelectorAll('main section[id]')],navLinks=[...document.querySelectorAll('.nav-link')];
if('IntersectionObserver'in window){const navObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){navLinks.forEach(a=>a.classList.toggle('active',a.getAttribute('href')==='#'+entry.target.id))}}),{rootMargin:'-35% 0px -55% 0px'});sections.forEach(s=>navObserver.observe(s));const revealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');revealObserver.unobserve(entry.target)}}),{threshold:.12});document.querySelectorAll('.reveal:not(.product)').forEach(el=>revealObserver.observe(el))}
let installPrompt=null;const installButton=document.getElementById('installApp');
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;installButton.classList.add('install-ready')});
installButton.addEventListener('click',async()=>{if(installPrompt){installPrompt.prompt();await installPrompt.userChoice;installPrompt=null}else if(/iphone|ipad|ipod/i.test(navigator.userAgent)){toast('على iPhone: اضغط مشاركة في Safari ثم اختر إضافة إلى الشاشة الرئيسية')}else toast('من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»')});
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();document.getElementById('productSearch').focus()}if(e.key==='Escape'){closeFilterMenus();mainNav.classList.remove('is-open');mobileMenu.setAttribute('aria-expanded','false')}});
window.addEventListener('appinstalled',()=>toast('تم تثبيت أصل على جهازك بنجاح'));
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
renderAll();
renderQuiz();

loadPublicCatalog();

// OneSignal test opt-in is deliberately gated behind ?push-test=1.
// Normal storefront visitors are not prompted until the test phase is approved.
(function initAslPushTest() {
  const params = new URLSearchParams(location.search);
  if (params.get('push-test') !== '1') return;
  const modal = document.getElementById('aslPushTestModal');
  const enable = document.getElementById('aslPushTestEnable');
  const close = document.getElementById('aslPushTestClose');
  const status = document.getElementById('aslPushTestStatus');
  if (!modal || !enable || !status) return;
  modal.hidden = false;
  const setStatus = (message, kind) => {
    status.textContent = message;
    status.dataset.type = kind || 'info';
  };
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    setStatus('هذا المتصفح لا يدعم إشعارات الويب المطلوبة للاختبار.', 'error');
    enable.disabled = true;
    return;
  }
  close?.addEventListener('click', () => { modal.hidden = true; });
  enable.addEventListener('click', async () => {
    enable.disabled = true;
    enable.textContent = 'جارٍ طلب الإذن وتسجيل الجهاز…';
    try {
      const support = {
        secure: window.isSecureContext,
        notification: 'Notification' in window,
        serviceWorker: 'serviceWorker' in navigator,
        pushManager: 'PushManager' in window,
        pushOptions: typeof window.PushSubscriptionOptions !== 'undefined',
        sdkLoaded: !!window.ASLOneSignalSdkLoaded,
        callbackStarted: !!window.ASLOneSignalCallbackStarted
      };
      let OneSignal = window.ASLOneSignal;
      if (!OneSignal && window.ASLOneSignalReady) {
        try {
          OneSignal = await Promise.race([
            window.ASLOneSignalReady,
            new Promise((_, reject) => setTimeout(() => reject(new Error('استغرق تحميل OneSignal وقتًا أطول من المتوقع. افتح الموقع في Chrome أو Safari مباشرة ثم أعد المحاولة.')), 20000))
          ]);
        } catch (initError) {
          const detail = window.ASLOneSignalInitError?.message || initError?.message || 'انتهت مهلة الانتظار';
          const missing = [];
          if (!support.secure) missing.push('الاتصال ليس HTTPS آمنًا');
          if (!support.notification) missing.push('Notification غير مدعوم');
          if (!support.serviceWorker) missing.push('Service Worker غير مدعوم');
          if (!support.pushManager) missing.push('Push API غير مدعوم');
          if (!support.pushOptions) missing.push('PushSubscriptionOptions غير متاح');
          if (!support.sdkLoaded) missing.push('ملف OneSignal لم يكتمل تحميله وقد يكون محجوبًا من الشبكة أو المتصفح');
          else if (!support.callbackStarted) missing.push('ملف SDK وصل لكن لم يبدأ التهيئة؛ فشل فحص دعم Web Push محتمل');
          throw new Error('فشل تهيئة OneSignal: ' + detail + (missing.length ? ' | الفحص: ' + missing.join('، ') : ' | واجهات المتصفح الأساسية متاحة؛ نحتاج سجل Console لمعرفة السبب.'));
        }
      }
      if (!OneSignal || !OneSignal.User || !OneSignal.User.PushSubscription) {
        throw new Error('لم تتوفر واجهة الاشتراك بعد تهيئة OneSignal. أغلق الصفحة وافتحها مجددًا في Chrome أو Safari.');
      }
      await OneSignal.User.PushSubscription.optIn();
      let subscriptionId = OneSignal.User.PushSubscription.id;
      for (let attempt = 0; !subscriptionId && attempt < 12; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 500));
        subscriptionId = OneSignal.User.PushSubscription.id;
      }
      if (!subscriptionId || !OneSignal.User.PushSubscription.optedIn) {
        throw new Error('لم يتأكد اشتراك هذا الجهاز. تحقق من إذن الإشعارات في المتصفح.');
      }
      const response = await fetch('https://script.google.com/macros/s/AKfycbwzIZn9u6sKUJtSzni9fE5taY9nCOjn_v5GRA7usChrc6DEDvqBytTVRh6zp-3eO0bI/exec', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({
          action: 'imagePushSubscribe',
          subscriptionId,
          userAgent: navigator.userAgent
        })
      });
      const result = await response.json();
      if (!response.ok || !result || result.ok !== true) {
        throw new Error(result?.error || 'تعذر حفظ الاشتراك في قاعدة البيانات.');
      }
      setStatus('تم تفعيل الاشتراك وحفظ هذا الجهاز. انتقل إلى لوحة الإدارة لإرسال إشعار الاختبار.', 'success');
      enable.textContent = 'تم تفعيل إشعارات الاختبار';
    } catch (error) {
      setStatus(error.message || 'تعذر إكمال الاختبار.', 'error');
      enable.disabled = false;
      enable.textContent = 'إعادة المحاولة';
    }
  });
})();
