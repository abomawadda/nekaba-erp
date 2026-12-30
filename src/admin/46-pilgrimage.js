function pjPreview(o){
  openModal('<h3>معاينة الإعلان</h3>'+Pilgrimage.view(o,true),()=>Pilgrimage.bind($('#modal'),[o]));
}
function pjEdit(o={}){
  const a=Pilgrimage.read(o)||{pct:25,months:12,prices:[['رباعي أو خماسي',''],['ثلاثي',''],['ثنائي','']]};
  const oldDate=a.depart&&!/^\d{4}-/.test(a.depart)?a.depart:'';
  const field=(key,label,type='text',attrs='required')=>{
    const value=esc(key==='depart'&&oldDate?'':(a[key]??o[key]??''));
    return `<label class="f"><span>${label}</span>${type==='area'?`<textarea class="input" name="${key}" rows="3" ${attrs}>${value}</textarea>`:`<input class="input" name="${key}" type="${type}" value="${value}" ${attrs}>`}</label>`;
  };
  const row=({name='',price=''}={})=>`<div class="pj-edit"><input class="input" aria-label="نوع الإقامة" placeholder="نوع الإقامة" required value="${esc(name)}"><input class="input" type="number" aria-label="سعر الفرد" min="1" step="0.01" max="9999999" placeholder="سعر الفرد" required value="${esc(price)}"><button class="btn sm sec" type="button" aria-label="حذف الفئة" data-del="room">×</button></div>`;
  const hotel=({name='',access='',rooms=[{}]}={})=>`<fieldset class="pj-hed"><div class="pj-toolbar"><b>فندق مكة</b><button class="btn sm sec" type="button" data-del="hotel">حذف الفندق</button></div>
    <div class="grid2"><input class="input" data-k="name" maxlength="80" aria-label="اسم الفندق" placeholder="اسم الفندق" value="${esc(name)}"><input class="input" data-k="access" maxlength="80" aria-label="الوصول للحرم" placeholder="مثال: 900 متر مشي للحرم" value="${esc(access)}"></div>
    <div class="pj-rooms">${rooms.map(row).join('')}</div><button type="button" class="btn sm sec" data-addroom>+ نوع غرفة</button></fieldset>`;
  openModal(`<h3>${o.id?'تعديل الإعلان':'إعلان رحلة جديد'}</h3>
    <form id="pjForm">
      <label class="f"><span>نوع الرحلة</span><select class="input" name="category">${options(['عمرة','حج'],o.category||'عمرة',false)}</select></label>
      ${field('title','عنوان الإعلان')}${field('supplier','الجهة المتعاونة')}${field('summary','نبذة والفئة المستفيدة')}
      ${field('contact','أرقام الحجز مفصولة بمسافات','text','required dir="ltr"')}${field('email','البريد الإلكتروني للتواصل (اختياري)','email','dir="ltr" maxlength="120"')}
      <h4>المواعيد والبرنامج</h4>
      <div class="grid2">${field('depart','تاريخ السفر','date','readonly')}${field('back','العودة','date','readonly')}</div>
      ${field('depart_label','الموعد الهجري كما في الإعلان (اختياري)','text','maxlength="40" placeholder="مثال: 20 شعبان 1448 هـ"')}
      ${oldDate?`<p class="muted">الموعد الحالي ${esc(oldDate)}. اختر التاريخ عند تأكيد السنة.</p>`:''}
      <div class="grid2">${field('order_open','بداية الحجز','date','readonly')}${field('order_close','آخر يوم للحجز','date','readonly')}</div>
      ${field('capacity','إجمالي المقاعد (اختياري)','number','min="1" max="99999"')}
      ${field('days','المدة: عدد الأيام أو وصف (اختياري)','text','maxlength="30" placeholder="مثال: 15 أو شهر كامل"')}
      ${field('flight','الطيران / وسيلة السفر')}${field('route','مسار الرحلة (اختياري)','text','')}
      ${field('madinah','إقامة المدينة','text','')}${field('makkah','تفاصيل إضافية عن إقامة مكة (اختياري)','area','')}
      ${field('includes','السعر يشمل، بند لكل سطر','area')}
      <h4>فنادق مكة وسعر الفرد بالجنيه</h4>
      <p class="muted">أضف كل فندق بأنواع غرفه. لو الرحلة بفندق واحد يمكن ترك اسمه فارغاً.</p>
      <div id="pjPrices">${Pilgrimage.hotels(a).map(hotel).join('')}</div>
      <button type="button" id="pjAdd" class="btn sm sec">+ فندق آخر</button>
      <div class="grid2">${field('pct','نسبة المقدم ٪ (اتركها فارغة إن لم تُحدد)','number','min="0" max="99" step="0.01"')}${field('months','أشهر التقسيط دون فوائد','number','required min="1" max="120"')}</div>
      ${field('terms','الشروط وتنويهات الأسعار','area','')}
      <div role="alert" id="pjError"></div>
      <div class="acts"><button type="submit" class="btn">${o.status==='الطلب مقفول'?'تحديث الإعلان المنشور':'حفظ المسودة'}</button><button type="button" class="btn sec" data-close>إلغاء</button></div>
    </form>`,()=>{
      const list=$('#pjPrices'), form=$('#pjForm');
      form.querySelector('[data-close]').onclick=closeModal;
      const dates=form.elements;
      dates.depart.onchange=dates.back.onchange=()=>{
        if(dates.depart.value&&dates.back.value&&dates.back.value>=dates.depart.value)
          dates.days.value=1+(Date.parse(dates.back.value)-Date.parse(dates.depart.value))/86400000;
      };
      $('#pjAdd').onclick=()=>{list.insertAdjacentHTML('beforeend',hotel({rooms:[{name:'رباعي'},{name:'ثلاثي'},{name:'ثنائي'}]}));list.lastElementChild.querySelector('input').focus();};
      list.onclick=e=>{
        const b=e.target.closest('button'); if(!b)return;
        if(b.dataset.del==='room')b.closest('.pj-edit').remove();
        else if(b.dataset.del==='hotel')b.closest('.pj-hed').remove();
        else b.previousElementSibling.insertAdjacentHTML('beforeend',row());
      };
      form.onsubmit=async e=>{
        e.preventDefault();
        const {title,category,supplier,contact,order_open,order_close,...info}=formData(form);
        const fail=msg=>{$('#pjError').textContent=msg;};
        if(!info.depart)info.depart=oldDate;
        if(!info.depart)return fail('اختر تاريخ السفر من المفكرة.');
        if(info.back&&(info.depart===oldDate||info.back<info.depart))return fail('راجع تاريخ السفر والعودة.');
        if((order_open&&order_close&&order_open>order_close)||(info.depart!==oldDate&&(order_close>info.depart||order_open>info.depart)))return fail('راجع فترة الحجز وتاريخ السفر.');
        info.capacity=info.capacity?Number(info.capacity):null;
        const H=[...list.children].map(f=>({name:f.querySelector('[data-k=name]').value.trim(),access:f.querySelector('[data-k=access]').value.trim(),
          rooms:[...f.querySelectorAll('.pj-edit')].map(x=>[x.children[0].value.trim(),Number(x.children[1].value)])}));
        if(H.length>1&&H.some(h=>!h.name))return fail('اكتب اسم كل فندق.');
        if(H.some(h=>!h.rooms.length))return fail('أضف نوع غرفة واحداً على الأقل لكل فندق.');
        const named=H.length>0&&!!H[0].name;
        const prices=H.flatMap((h,i)=>h.rooms.map(([room,price])=>named?[h.name+' — '+room,price,i,room]:[room,price]));
        if(!prices.length||H.some(h=>h.rooms.some(x=>!x[0]))||new Set(prices.map(x=>x[0])).size!==prices.length)return fail('أضف فئة إقامة واحدة على الأقل بأسماء مختلفة.');
        const nums=contact.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).split(/[\s،,]+/);
        if(nums.some(n=>!/^\+?\d{7,15}$/.test(n)))return fail('راجع أرقام الحجز وافصلها بمسافات.');
        if(!title||!supplier||!info.depart||!info.includes||!info.summary)return fail('راجع بيانات الإعلان المطلوبة.');
        const days=info.days.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632);
        const notes=JSON.stringify({...info,pilgrimage:1,prices,...(named?{hotels:H.map(({name,access})=>({name,access}))}:{}),pct:info.pct===''?null:+info.pct,days:/^\d+$/.test(days)?+days:days,months:+info.months});
        const r=await busy(form.querySelector('[type=submit]'),()=>call('DEV_SAVE',{offer:{id:o.id,order_open,order_close,title,category,supplier,contact:nums.join(' '),notes}}));
        if(!r.success)return fail(r.message);
        closeModal();toast('تم حفظ الإعلان');render();
      };
    });
}

const pjPhase=o=>({open:'الحجز مفتوح',ended:'انتهى الحجز',soon:o.pj_open?'خارج فترة الحجز':'لم يُفتح الحجز بعد'})[Pilgrimage.phase(o)];

function pjAdmin(){
  const trips=S.devOffers.filter(Pilgrimage.read);
  const archive=trips.filter(o=>o.status==='منتهٍ');
  const card=o=>{
    const a=Pilgrimage.read(o), archived=o.status==='منتهٍ', draft=o.status==='مسودة';
    const btn=(op,label)=>`<button class="btn sm sec" data-act="pjState" data-op="${op}" data-id="${o.id}">${label}</button>`;
    return `<div class="card pj-record"><div class="pj-toolbar"><b>${esc(o.title)}</b>
      <span class="pill ${archived||draft?'':{open:'ok',ended:'bad',soon:'warn'}[Pilgrimage.phase(o)]}">${archived?'مؤرشفة':draft?'مسودة':pjPhase(o)}</span></div>
      <p>${[Pilgrimage.when(a),Pilgrimage.stay(a),(a.hotels||[]).length>1&&a.hotels.length+' فنادق',a.prices.length+' فئات إقامة',a.pct==null&&'المقدم غير محدد'].filter(Boolean).join(' · ')}</p>
      <div class="pj-tools"><a class="btn sm" href="#/devadmin/${o.id}">كشف الرحلة والحسابات</a>
        <button class="btn sm sec" data-act="pjPreview" data-id="${o.id}">معاينة</button>
        ${archived?btn('restore','استعادة'):`<button class="btn sm sec" data-act="pjEdit" data-id="${o.id}">تعديل</button>
        ${draft?btn('publish','نشر الإعلان'):o.pj_open?btn('close','إنهاء الحجز'):btn('open','فتح الحجز')+btn('archive','أرشفة')+btn('hide','إخفاء')}`}</div></div>`;
  };
  return `<div class="card pj-record"><div class="pj-toolbar"><h2>رحلات العمرة والحج</h2><button class="btn sm" data-act="pjNew">+ رحلة جديدة</button></div>
    <p>احفظ المسودة وراجعها، ثم انشر الإعلان وافتح الحجز. «إنهاء الحجز» يوقف الطلبات الجديدة وتظهر الرحلة للأعضاء «انتهى الحجز»، ويظل التحصيل متاحًا.</p></div>
    ${trips.filter(o=>o.status!=='منتهٍ').map(card).join('')}
    <details class="pj-archive"><summary>الأرشيف (${archive.length})</summary>${archive.map(card).join('')}</details>`;
}
function pjDashboard(o,rows){
  const a=Pilgrimage.read(o), {summary,cash,live,when,stay}=Pilgrimage;
  const active=rows.filter(live), confirmed=rows.filter(b=>b.state==='مؤكد');
  const seats=arr=>arr.reduce((s,b)=>s+b.travelers,0);
  const sum=k=>confirmed.reduce((s,b)=>s+summary(b)[k],0);
  const pct=sum('total')?Math.round(100*sum('paid')/sum('total')):0;
  const metrics=[['طلبات معلقة',active.length-confirmed.length],['حجوزات مؤكدة',confirmed.length],['مسافرون مؤكدون',seats(confirmed)],['مقاعد قيد المراجعة',seats(active)-seats(confirmed)],['المقاعد المتاحة',a.capacity?Math.max(0,a.capacity-seats(active)):'غير محددة'],['الملغي والمرفوض',rows.length-active.length]];
  const refunds=rows.flatMap(b=>b.payments).filter(x=>x.amount<0).reduce((s,x)=>s-Math.round(x.amount*100),0);
  return `<div id="pjDash"><a href="#/devadmin">‹ كل الرحلات</a>
    <div class="pj-banner"><small>${o.status==='منتهٍ'?'الأرشيف':o.status==='مسودة'?'مسودة':pjPhase(o)}</small>
    <h2>${esc(o.title)}</h2><div>${[when(a),stay(a),esc(o.supplier)].filter(Boolean).join(' · ')}</div></div>
    <div class="card pj-record"><h3>حركة الحجز والمقاعد</h3><div class="pj-kpis">${metrics.map(([label,v])=>`<div>${label}<b>${v}</b></div>`).join('')}</div>
    <details><summary>توزيع المسافرين حسب الإقامة</summary>
    ${[...new Set(active.map(b=>b.room))].map(room=>`<p>${esc(room)} · ${seats(confirmed.filter(b=>b.room===room))} مؤكد من ${seats(active.filter(b=>b.room===room))}</p>`).join('')||'لا توجد حجوزات نشطة'}</details></div>
    <section class="card pj-record"><div class="pj-toolbar"><h3>تحصيل الحجوزات المؤكدة</h3><b>${pct}٪</b></div>
      <progress max="100" value="${pct}"></progress>
      <div class="pj-ledger"><span>الإجمالي<b>${cash(sum('total'))}</b></span><span>صافي المسدد<b>${cash(sum('paid'))}</b></span><span>المتبقي<b>${cash(sum('due'))}</b></span></div>
      <p>${confirmed.length&&confirmed.every(b=>summary(b).tbd)?'المقدم لم يُحدد بعد. اكتب نسبته من «تعديل» لتظهر للحاجزين.':`المقدم المطلوب ${cash(sum('down'))} · المتبقي من المقدم ${cash(confirmed.reduce((s,b)=>s+Math.max(0,summary(b).down-summary(b).paid),0))}`}</p>
      <p>إجمالي المقبوض ${cash(sum('paid')+refunds)} · المردود ${cash(refunds)}</p>
    </section>
    <div class="card pj-record"><div class="pj-toolbar"><h3>كشف الحاجزين</h3><small>بحث وتقارير</small></div>
      <input type="search" class="input" id="pjSearch" placeholder="الاسم، الرقم الوظيفي، الهاتف أو الحجز" aria-label="بحث في الحجوزات">
      <select class="input" id="pjFilter" aria-label="تصفية"><option value="">كل الحالات</option>${['مطلوب','مؤكد','مرفوض','ملغى','باقي مبلغ','مكتمل السداد'].map(s=>`<option>${s}</option>`).join('')}</select>
      <div class="pj-exports">
        <select id="pjReportKind" aria-label="نوع التقرير" class="input"><option value="financial">الموقف المالي</option><option value="people">المسافرون والمرافقون</option><option value="payments">حركات السداد والرد</option></select>
        <div class="pj-tools"><button class="btn sm" id="pjPrint">طباعة / PDF</button><button class="btn sm sec" id="pjCSV">تنزيل CSV</button></div>
        <small>التقرير يشمل نتائج البحث والتصفية الحالية.</small>
      </div></div>
    <div id="pjRows"></div></div>`;
}
function pjPay(o,b){
  const q=Pilgrimage.summary(b);
  openModal(`<h3>تسجيل حركة مالية</h3><form id="pjPay" data-nodraft>
    <b>${esc(b.name)} · حجز ${b.ref}</b><p>المسدد ${Pilgrimage.cash(q.paid)} · المتبقي ${Pilgrimage.cash(q.due)}</p>
    <label class="f"><span>نوع الحركة</span><select class="input" name="kind">${options(['مقدم','قسط راتب','دفعة','رد مبلغ'],!q.due?'رد مبلغ':q.paid<q.down||(q.tbd&&!q.paid)?'مقدم':'قسط راتب',false)}</select></label>
    <label class="f"><span>المبلغ بالجنيه</span><input class="input" name="paid" type="number" step="0.01" min="0.01" required></label>
    <label class="f"><span>تاريخ الحركة</span><input class="input" type="date" readonly name="paid_on" min="${esc(b.created_at.slice(0,10))}" max="${todayEg()}" value="${todayEg()}"></label>
    <label class="f"><span>رقم الإيصال أو مرجع كشف الراتب</span><input class="input" name="receipt" maxlength="100" required></label>
    <p>سجّل المبالغ التي سُدّدت أو رُدّت بالفعل. لا يتم خصم من الراتب أو تحويل أموال من هذه الشاشة.</p>
    <div role="alert"></div><div class="acts"><button class="btn" type="submit">تسجيل الحركة</button><button class="btn sec" type="button" data-close>إلغاء</button></div></form>`,()=>{
    const form=$('#pjPay'), amount=form.elements.paid, kind=form.elements.kind;
    kind.onchange=()=>{
      amount.max=(kind.value==='رد مبلغ'?q.paid:q.due)/100;
      amount.value=kind.value==='مقدم'?(Math.max(0,q.down-q.paid)/100||''):kind.value==='قسط راتب'?Math.min(q.payment,q.due)/100:'';
    };
    kind.onchange();
    form.onsubmit=async e=>{
      e.preventDefault();
      const d=formData(form), fail=m=>{form.querySelector('[role=alert]').textContent=m;};
      if(!d.paid_on||!d.receipt)return fail('حدّد التاريخ ومرجع السداد.');
      if(!await uiConfirm({title:'تأكيد تسجيل الحركة',msg:d.kind+' بمبلغ '+d.paid+' جنيه للحجز '+b.ref+'؟'}))return;
      const r=await busy(form.querySelector('[type=submit]'),()=>call('DEV_PJ_PAY',{offerId:o.id,bookingId:b.id,amount:d.paid,kind:d.kind,receipt:d.receipt,paid_on:d.paid_on}));
      if(!r.success)return fail(r.message);
      closeModal();toast('سُجّلت الحركة');render();
    };
  });
}

function pjBindDash(o,rows){
  const input=$('#pjSearch'),filter=$('#pjFilter'),box=$('#pjRows');
  const {summary,ledger}=Pilgrimage;
  function matches(){
    const q=input.value.trim().replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632);
    return rows.filter(b=>[b.ref,b.name,b.phone,b.job,b.companions].join(' ').includes(q)&&
      (!filter.value||b.state===filter.value||(b.state==='مؤكد'&&filter.value===(summary(b).due?'باقي مبلغ':'مكتمل السداد'))));
  }
  input.oninput=filter.onchange=()=>{
    const list=matches();
    box.innerHTML=`<p>${list.length?list.length+' حجز':'لا توجد حجوزات مطابقة'}</p>`+list.map(b=>{
      const action=(op,label)=>`<button class="btn sm sec" data-op="${op}">${label}</button>`;
      return `<div class="card pj-record" data-row="${b.id}"><div class="pj-toolbar"><b>${esc(b.name)} · ${esc(b.job)}</b><span class="pill ${b.state==='مؤكد'?'ok':b.state==='مطلوب'?'warn':'bad'}">${esc(b.state)}</span></div>
      <p>حجز ${b.ref} · ${esc(b.room)} · عدد الأفراد ${b.travelers} · <bdi>${esc(b.phone)}</bdi></p>
      ${b.reason?`<p>${esc(b.reason)}</p>`:''}${ledger(b)}
      <div class="pj-tools">${b.state==='مطلوب'?action('مؤكد','تأكيد الحجز')+action('مرفوض','رفض'):b.state==='مؤكد'?action('pay','سداد / رد مبلغ')+(o.status==='منتهٍ'||summary(b).paid?'':action('ملغى','إلغاء الحجز')):''}</div></div>`;
    }).join('');
  };
  input.oninput();
  box.onclick=async e=>{
    const btn=e.target.closest('[data-op]');if(!btn)return;
    const b=rows.find(x=>x.id===btn.closest('[data-row]').dataset.row),op=btn.dataset.op;
    if(op==='pay')return pjPay(o,b);
    let reason='';
    if(op!=='مؤكد'){
      reason=await uiPrompt({title:'حجز '+b.ref,label:'السبب الذي سيظهر للعضو',msg:op==='ملغى'?'إلغاء الحجز':'رفض الطلب'});
      if(!reason)return;
    }else if(!await uiConfirm('تأكيد حجز '+b.name+' لعدد '+b.travelers+'؟ سيصل للعضو إشعار بالتأكيد.'))return;
    const r=await busy(btn,()=>call('DEV_PJ_DECIDE',{offerId:o.id,bookingId:b.id,reason,op}));
    if(!r.success)return toast(r.message,true);
    render();
  };
  function report(){
    const list=matches(),kind=$('#pjReportKind').value;
    const confirmed=list.filter(b=>b.state==='مؤكد');
    const value=c=>(c/100).toFixed(2);
    const total=k=>value(confirmed.reduce((s,b)=>s+summary(b)[k],0));
    if(kind==='payments'){
      const flows=list.flatMap(b=>b.payments.map(x=>[b.ref,b.name,b.job,x.paid_on,x.kind,x.receipt,Number(x.amount).toFixed(2)])).sort((x,y)=>y[3].localeCompare(x[3]));
      const sum=sign=>value(flows.reduce((s,row)=>s+Math.max(0,Math.round(+row[6]*100)*sign),0));
      return {title:'حركات السداد والرد',head:['رقم الحجز','الاسم','الوظيفي','التاريخ','الحركة','المرجع','المبلغ'],data:flows,
        totals:[['المقبوض',sum(1)],['المردود',sum(-1)],['صافي التحصيل',value(flows.reduce((s,x)=>s+Math.round(+x[6]*100),0))]]};
    }
    if(kind==='people')return {title:'كشف المسافرين والمرافقين',head:['الحجز','صاحب الحجز','الوظيفي','التليفون','الإقامة','العدد','المرافقون','الحالة'],
      data:list.map(b=>[b.ref,b.name,b.job,b.phone,b.room,b.travelers,b.companions.split('\n').join('، '),b.state]),
      totals:[['الحجوزات المعروضة',list.length],['المؤكدة',confirmed.length],['مسافرون مؤكدون',confirmed.reduce((s,b)=>s+b.travelers,0)]]};
    return {title:'الموقف المالي للحجوزات',head:['الحجز','الاسم','الوظيفي','الحالة','الأفراد','الإجمالي','المقدم','القسط','الشهور','المسدّد','المتبقي'],
      data:list.map(b=>{const q=summary(b);return [b.ref,b.name,b.job,b.state,b.travelers,value(q.total),q.tbd?'لم يُحدد':value(q.down),value(q.payment),b.months,value(q.paid),value(q.due)];}),
      totals:[['إجمالي المؤكد',total('total')],['المسدد للمؤكد',total('paid')],['متبقي المؤكد',total('due')]]};
  }
  $('#pjPrint').onclick=()=>{
    const {title,head,data,totals}=report();
    const rowsHtml=data.map(row=>`<tr>${row.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('');
    printDoc(`<div class="pj-print"><div class="pj-ph"><b>اللجنة النقابية باتصالات الدقهلية</b><span>تاريخ الإصدار ${dt(todayEg())}</span></div>
      <h2>${title} · ${esc(o.title)}</h2>
      <p>السفر ${Pilgrimage.when(Pilgrimage.read(o))} · ${esc(filter.value||'كل الحالات')} · ${data.length} سجل ${input.value?' · بحث عن '+esc(input.value):''}</p>
      <div class="pj-pt">${totals.map(([k,v])=>`<div>${k}<strong>${v}</strong></div>`).join('')}</div>
      <table><thead><tr>${head.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table>
      <p>المبالغ بالجنيه المصري · للاستخدام الإداري الداخلي</p>
      <div class="pj-ph"><span>إعداد المسؤول</span><span>المراجعة</span><span>اعتماد اللجنة</span></div></div>`,{landscape:true});
  };
  $('#pjCSV').onclick=()=>{
    const {title,head,data}=report();
    const cell=x=>{
      const raw=String(x??'');
      const safe=typeof x==='string'&&/^\s*[=+@-]/.test(raw)&&!/^-[0-9]+\.\d{2}$/.test(raw)?"'"+raw:raw;
      return '"'+safe.replaceAll('"','""')+'"';
    };
    const csv=[head,...data].map(row=>row.map(cell).join(',')).join('\r\n');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
    link.download=title+' - '+todayEg()+'.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),5000);
  };
}
