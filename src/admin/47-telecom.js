const NetAdmin=(()=>{
  const types={home:'الإنترنت المنزلي',extra:'سعات إضافية',game:'الألعاب',gold:'WE Gold',Value:'Business Value',Internet:'Business Internet',offer:'العروض'};
  const sections={home:'الإنترنت المنزلي',mobile:'WE Gold',business:'WE Business'};
  const speeds={30:'سوبر',70:'ميجا',100:'ألترا',200:'ماكس'};
  const labels={name:'الاسم',gb:'السعة المنزلية بالجيجا',tier:'الفئة',retail:'سعر الجمهور شامل الضريبة',first:'الخط الأول',second:'الخط الثاني',mobile:'نت الموبايل بالجيجا',minutes:'الدقائق',voucher:'قيمة القسيمة',net:'السعر قبل الضريبة',staff:'سعر الموظف شامل الضريبة',price:'السعر بالجنيه',taxed:'بعد الضرائب',mb:'سعة الموبايل بالميجابايت',units:'الوحدات',section:'مكان العرض',details:'التفاصيل والشروط',start:'تاريخ البداية',end:'تاريخ النهاية'};
  const schema={home:'tier gb retail first second',extra:'gb price',game:'name price',gold:'tier gb mobile minutes voucher net retail staff',Value:'tier mb units minutes price taxed',Internet:'tier mb price taxed',offer:'section name details price start end'};
  const describe=({kind,info:v})=>({
    home:speeds[v.tier]+' · '+v.gb+' جيجا',extra:v.gb+' جيجا إضافية',game:v.name,
    gold:'WE Gold '+v.tier+' · '+v.gb+' جيجا',Value:'Value '+v.tier,Internet:'Internet '+v.tier,offer:v.name
  })[kind];
  const opts=(obj,val)=>Object.entries(obj).map(([k,name])=>`<option value="${esc(k)}" ${String(val)===k?'selected':''}>${esc(name)}</option>`).join('');
  let rows=[],category='home',search='';
  function view(){
    return `<div id="tcAdmin"><div class="pj-banner"><small>إدارة الخدمات</small><h2>الإنترنت والموبايل</h2>
      <div>${rows.filter(x=>x.published).length} منشور · ${rows.filter(x=>!x.published).length} غير منشور</div>
      <div class="pj-tools"><button class="btn" id="tcAdd">+ باقة جديدة</button><button class="btn" id="tcPromo">+ عرض جديد</button></div></div>
      <div class="pj-toolbar"><select class="input" id="tcKind" aria-label="نوع الباقة">${opts(types,category)}</select>
        <input type="search" id="tcSearch" class="input" aria-label="بحث" placeholder="بحث في الفئة" value="${esc(search)}"></div>
      <div id="tcList"></div></div>`;
  }
  function draw(){
    const amount=n=>Number(n).toFixed(2);
    const list=rows.filter(x=>x.kind===category&&describe(x).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>(a.info.tier-b.info.tier)||(a.info.gb-b.info.gb));
    $('#tcList').innerHTML=list.map(r=>{
      const v=r.info, price=v.first||v.taxed||v.staff||v.price||v.net;
      const state=!r.published?'غير منشور':v.start>todayEg()?'مجدول':v.end&&v.end<todayEg()?'انتهى':'منشور';
      return `<article class="card pj-record" data-tc="${esc(r.id)}"><div class="pj-toolbar"><b>${esc(describe(r))}</b><span class="pill ${state==='منشور'?'ok':''}">${state}</span></div>
        <p>${r.kind==='offer'?esc(sections[v.section])+' · '+esc(v.details):r.kind==='home'?'الجمهور '+amount(v.retail)+' · الخط الثاني '+amount(v.second):r.kind==='gold'?v.mobile+' جيجا موبايل · '+v.minutes+' دقيقة':v.mb?v.mb+' ميجابايت · بعد الخصم '+amount(v.price):types[r.kind]}</p>
        ${r.kind==='offer'?`<p>${v.start?'من '+dt(v.start):''} ${v.end?'حتى '+dt(v.end):''}</p>`:''}
        <div class="pj-toolbar"><b>${price?amount(price)+' جنيه':''} <small>${r.kind==='home'?'للخط الأول':v.staff?'للموظف':v.net?'قبل الضريبة':''}</small></b>
        <div><button class="btn sm sec" data-edit>تعديل</button> <button class="btn sm" data-toggle>${r.published?'إخفاء':'نشر'}</button></div></div></article>`;
    }).join('')||'<div class="card">لا توجد نتائج في هذه الفئة.</div>';
  }
  async function save(btn,r,info,published){
    const res=await busy(btn,()=>call('DEV_NET_SAVE',{id:r.id,rev:r.rev,kind:r.kind,info,published}));
    if(!res.success)return toast(res.message,true);
    category=r.kind;search='';closeModal();toast(published?'تم الحفظ والنشر':'تم الحفظ دون نشر');render();
  }
  function edit(r){
    const v=r.info||{};
    openModal(`<h3>${r.id?'تعديل':r.kind==='offer'?'إضافة عرض':'إضافة باقة'}</h3>
      <form id="tcForm" data-nodraft>
        <label class="f">النوع<select class="input" id="tcType" ${r.id?'disabled':''}>${opts(types,r.kind)}</select></label>
        <div id="tcFields"></div>
        <label class="pj-toolbar"><span>نشر للأعضاء</span><input type="checkbox" id="tcPublish" ${r.published?'checked':''}></label>
        <div class="acts"><button type="submit" class="btn">حفظ</button><button type="button" class="btn sec" data-close>إلغاء</button></div>
      </form>`,()=>{
      const form=$('#tcForm'), type=$('#tcType'), fields=$('#tcFields');
      function populate(){
        const k=type.value;
        const keys=schema[k].split(' ');
        fields.innerHTML=keys.map(key=>{
          const val=v[key]??'', date=['start','end'].includes(key), text=key==='name';
          const select=key==='section'?sections:key==='tier'&&k==='home'?speeds:key==='tier'&&k==='gold'?Object.fromEntries([300,600,890,1200,1500,2300].map(t=>[t,t])):null;
          const label=key==='tier'&&k==='home'?'السرعة':key==='price'&&['Value','Internet'].includes(k)?'بعد الخصم وقبل الضرائب':key==='minutes'&&k==='Value'?'دقائق داخل الشركة (0 لغير المتاح)':labels[key];
          const common=`class="input" name="${key}" ${date?'readonly':k==='offer'&&key==='price'?'':'required'}`;
          return `<label class="f"><span>${label}</span>${select?`<select ${common}>${opts(select,val)}</select>`:key==='details'?`<textarea ${common} rows="4" maxlength="1500">${esc(val)}</textarea>`:`<input ${common} type="${date?'date':text?'text':'number'}" value="${esc(val)}" ${text?'maxlength="90"':date?'':'min="0" step="0.01"'}>`}</label>`;
        }).join('');
        if(k==='gold'){
          const t=fields.querySelector('[name=tier]');
          t.onchange=()=>{for(const key of ['staff','retail']){
            const input=fields.querySelector('[name='+key+']');input.readOnly=t.value==='300';
            if(input.readOnly)input.value='0';else if(input.value==='0')input.value='';
          }};
          t.onchange();
        }
        enhanceUI(fields);
      }
      type.onchange=populate;populate();
      form.onsubmit=e=>{
        e.preventDefault();
        const info=formData(fields);
        for(const key of Object.keys(info))if(!['name','details','section','start','end'].includes(key))info[key]=info[key]===''?null:Number(info[key]);
        save(form.querySelector('[type=submit]'),{...r,kind:type.value},info,$('#tcPublish').checked);
      };
    });
  }
  function bind(){
    if(!$('#tcAdmin'))return;
    $('#tcKind').onchange=e=>{category=e.target.value;search=$('#tcSearch').value='';draw();};
    $('#tcSearch').oninput=e=>{search=e.target.value;draw();};
    $('#tcAdd').onclick=()=>edit({kind:category==='offer'?'home':category});
    $('#tcPromo').onclick=()=>edit({kind:'offer'});
    $('#tcList').onclick=async e=>{
      const btn=e.target.closest('button');if(!btn)return;
      const r=rows.find(x=>x.id===btn.closest('[data-tc]').dataset.tc);
      if(btn.hasAttribute('data-edit'))return edit(r);
      if(await uiConfirm(btn.textContent+' '+describe(r)+'؟'))save(btn,r,r.info,!r.published);
    };
    draw();
  }
  ADM.routes.netadmin=async()=>{
    const title='إدارة الإنترنت والموبايل';
    if(!can('telecom.manage'))return {title,body:'غير مسموح'};
    const res=await call('DEV_NET_ADMIN');
    rows=res.catalog||[];
    return {title,body:res.success?view():esc(res.message)};
  };
  return {bind};
})();
