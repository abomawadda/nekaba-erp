// الإعلان الهاتفي المنشور متاح للقراءة مع إغلاق الطلب الإلكتروني.
function pjAdmin(){
  return `<div class="card"><h2>إعلانات العمرة والحج</h2>
    <p class="muted">احفظ الإعلان كمسودة ثم راجعه وانشره للأعضاء. الحجز لهذه الإعلانات عبر الهاتف.</p>
    <button class="btn" data-act="pjNew">+ إعلان رحلة</button></div>`+
    S.devOffers.filter(Pilgrimage.read).map(o=>{
      const a=Pilgrimage.read(o), live=o.status==='الطلب مقفول';
      return `<div class="card"><h2>${esc(o.title)} <span class="pill">${live?'منشور':'مسودة'}</span></h2>
        <p>${esc(a.depart)} · ${esc(a.days)} يوم · ${a.prices.length} فئات إقامة</p>
        <div class="row" style="flex-wrap:wrap">
        <button class="btn sm sec" data-act="pjPreview" data-id="${o.id}">معاينة</button>
        <button class="btn sm sec" data-act="pjEdit" data-id="${o.id}">تعديل</button>
        <button class="btn sm" data-act="devStatus" data-s="${live?'مسودة':'الطلب مقفول'}" data-id="${o.id}">${live?'إخفاء الإعلان':'نشر للأعضاء'}</button></div></div>`;
    }).join('');
}
function pjPreview(o){
  openModal('<h3>معاينة الإعلان</h3>'+Pilgrimage.view(o),()=>Pilgrimage.bind($('#modal'),[o]));
}
function pjEdit(o={}){
  const a=Pilgrimage.read(o)||{pct:25,months:12,prices:[['رباعي أو خماسي',''],['ثلاثي',''],['ثنائي','']]};
  const field=(key,label,type='text',attrs='required')=>{
    const value=esc(a[key]??o[key]??'');
    return `<label class="f"><span>${label}</span>${type==='area'?`<textarea class="input" name="${key}" rows="3" ${attrs}>${value}</textarea>`:`<input class="input" name="${key}" type="${type}" value="${value}" ${attrs}>`}</label>`;
  };
  const row=([name='',price=''])=>`<div class="pj-edit"><input class="input" aria-label="نوع الإقامة" placeholder="نوع الإقامة" required value="${esc(name)}"><input class="input" type="number" aria-label="سعر الفرد" min="1" step="0.01" max="9999999" placeholder="سعر الفرد" required value="${esc(price)}"><button class="btn sm sec" type="button" aria-label="حذف الفئة">×</button></div>`;
  openModal(`<h3>${o.id?'تعديل الإعلان':'إعلان رحلة جديد'}</h3>
    <form id="pjForm">
      <label class="f"><span>نوع الرحلة</span><select class="input" name="category">${options(['عمرة','حج'],o.category||'عمرة',false)}</select></label>
      ${field('title','عنوان الإعلان')}${field('supplier','الجهة المتعاونة')}${field('summary','نبذة والفئة المستفيدة')}
      ${field('contact','أرقام الحجز مفصولة بمسافات','text','required dir="ltr"')}
      <h4>المواعيد والبرنامج</h4>
      <div class="grid2">${field('depart','تاريخ السفر')}${field('back','العودة إن عُرفت','text','')}</div>
      ${field('days','المدة بالأيام','number','required min="1" max="365"')}
      ${field('flight','الطيران / وسيلة السفر')}${field('route','مسار الرحلة')}
      ${field('makkah','إقامة مكة والمسافة للحرم','area')}${field('madinah','إقامة المدينة','text','')}
      ${field('includes','السعر يشمل، بند لكل سطر','area')}
      <h4>فئات الإقامة وسعر الفرد بالجنيه</h4>
      <div id="pjPrices">${a.prices.map(row).join('')}</div>
      <button type="button" id="pjAdd" class="btn sm sec">+ فئة إقامة</button>
      <div class="grid2">${field('pct','نسبة المقدم ٪','number','required min="0" max="99" step="0.01"')}${field('months','أشهر التقسيط دون فوائد','number','required min="1" max="120"')}</div>
      ${field('terms','الشروط وتنويهات الأسعار','area','')}
      <div role="alert" id="pjError"></div>
      <div class="acts"><button type="submit" class="btn">${o.status==='الطلب مقفول'?'تحديث الإعلان المنشور':'حفظ المسودة'}</button><button type="button" class="btn sec" data-close>إلغاء</button></div>
    </form>`,()=>{
      const list=$('#pjPrices'), form=$('#pjForm');
      form.querySelector('[data-close]').onclick=closeModal;
      $('#pjAdd').onclick=()=>list.insertAdjacentHTML('beforeend',row([]));
      list.onclick=e=>{if(e.target.closest('button'))e.target.closest('.pj-edit').remove();};
      form.onsubmit=async e=>{
        e.preventDefault();
        const {title,category,supplier,contact,...info}=formData(form);
        const fail=msg=>{$('#pjError').textContent=msg;};
        const prices=[...list.children].map(r=>[r.children[0].value.trim(),Number(r.children[1].value)]);
        if(!prices.length||prices.some(x=>!x[0])||new Set(prices.map(x=>x[0])).size!==prices.length)return fail('أضف فئة إقامة واحدة على الأقل بأسماء مختلفة.');
        const nums=contact.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).split(/[\s،,]+/);
        if(nums.some(n=>!/^\+?\d{7,15}$/.test(n)))return fail('راجع أرقام الحجز وافصلها بمسافات.');
        if(!title||!supplier||!info.depart||!info.includes||!info.summary)return fail('راجع بيانات الإعلان المطلوبة.');
        const notes=JSON.stringify({...info,pilgrimage:1,prices,pct:+info.pct,days:+info.days,months:+info.months});
        const r=await busy(form.querySelector('[type=submit]'),()=>call('DEV_SAVE',{offer:{id:o.id,title,category,supplier,contact:nums.join(' '),notes}}));
        if(!r.success)return fail(r.message);
        closeModal();toast('تم حفظ الإعلان');render();
      };
    });
}
