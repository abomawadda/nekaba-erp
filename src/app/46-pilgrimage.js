// تُحفظ تفاصيل البرنامج في الملاحظات وتُدار الطلبات والمدفوعات بشكل مستقل.
const Pilgrimage = (() => {
  function read(o){
    if(!o || !['عمرة','حج'].includes(o.category))return null;
    try{
      const a=JSON.parse(o.notes);
      return a?.pilgrimage===1 && Array.isArray(a.prices) && a.prices.length && typeof a.includes==="string" && Number.isInteger(a.months) && a.months>0 && (a.pct==null || Number.isFinite(a.pct)) ? a : null;
    }catch{return null;}
  }
  const cash=c=>`<bdi>${(c/100).toLocaleString('en-US',{maximumFractionDigits:2})}</bdi> جنيه`;
  // tbd: المقدم لم تحدده الجهة المنظمة بعد ⇒ القسط المعروض هو الحد الأقصى (كامل المبلغ على الشهور)
  function quote(price,n,pct,months){
    const tbd=pct==null, total=Math.round(price*100)*n, down=Math.round(total*(pct||0)/100);
    const balance=total-down, payment=tbd?Math.ceil(balance/months):Math.floor(balance/months);
    return {total,down,balance,payment,last:tbd?payment:balance-payment*(months-1),tbd};
  }
  const IC={
    bus:'<rect x="4" y="4" width="16" height="13" rx="3"/><path d="M4 11h16M8 17v3M16 17v3M8 14h.01M16 14h.01"/>',
    walk:'<circle cx="13" cy="4" r="1.7"/><path d="M12.5 8.2 10 13.5l3.6 2.4L15 21M10 13.5 8.6 17 6 20M12.5 8.2l2.8 3.3 2.7.6M12.5 8.2 9 9.6 8 12.2"/>',
    pin:'<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/>',
    plane:'<path d="M21 15.5v-2l-7.5-4.7V4.2a1.5 1.5 0 0 0-3 0v4.6L3 13.5v2l7.5-2.3V18l-2 1.5V21l3.5-1 3.5 1v-1.5l-2-1.5v-4.8z"/>',
    hotel:'<path d="M5 21V4.5h14V21M3 21h18M10 21v-4h4v4M9 8.5h1.5M13.5 8.5H15M9 12.5h1.5M13.5 12.5H15"/>',
    pay:'<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10.5h18M7 15h4"/>',
    clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    call:'<path d="M6.5 3.5h3l1.5 4-2 1.6a12 12 0 0 0 5.9 5.9l1.6-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z"/>',
    mail:'<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7.5 7.5 5.5 7.5-5.5"/>',
    share:'<path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12"/>'};
  const svg=k=>`<svg class="pj-i" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
  const route=t=>/باص|حافل/.test(t)?'bus':/متر|مشي/.test(t)?'walk':'pin';
  // فنادق مكة بغرفها؛ prices تبقى قائمة واحدة لأن الخادم يطابق الحجز برقم الفئة: [الاسم الكامل، السعر، رقم الفندق، نوع الغرفة]
  function hotels(a){
    const rooms=a.prices.map((p,k)=>({k,name:p[3]||p[0],price:Number(p[1]),h:p[2]}));
    const list=(Array.isArray(a.hotels)?a.hotels:[]).map((h,i)=>({name:h.name,access:h.access||'',rooms:rooms.filter(x=>x.h===i)})).filter(h=>h.rooms.length);
    return list.reduce((n,h)=>n+h.rooms.length,0)===rooms.length?list:[{name:'',access:'',rooms}];
  }
  const fromPrice=a=>Math.min(...a.prices.map(x=>Number(x[1])));
  const art=`<svg viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="64" r="48" fill="#fff" opacity=".08"/>
    <path d="M12 103V56Q12 35 60 9Q108 35 108 56V103" fill="none" stroke="#f9da92" opacity=".62"/>
    <path d="M47 26a11 11 0 1 0 17-10 10 10 0 0 1-17 10M81 35l2 5 5 2-5 2-2 5-2-5-5-2 5-2" fill="#ffde94"/>
    <path fill="#16182a" d="M23 56L69 44 98 55V97L69 109 23 98Z"/>
    <path fill="#323349" d="M23 56L69 44V109L23 98Z"/>
    <path fill="#f3c573" d="M23 64L69 54 98 64V70L69 60 23 70ZM53 73L64 72V94L53 93Z"/>
    <path fill="none" stroke="#f3c573" d="M23 74L69 64 98 74"/>
  </svg>`;
  const live=b=>['مطلوب','مؤكد'].includes(b.state);
  const isoDay=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'');
  const tripDate=v=>isoDay(v)?new Intl.DateTimeFormat('ar-EG-u-nu-latn',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T12:00:00Z')).replace('،',''):esc(v);
  const people=n=>n===1?'مسافر واحد':n===2?'مسافران':n<11?n+' مسافرين':n+' مسافراً';
  // موعد هجري في الإعلان ⇒ هو الأصل، والميلادي تقريبي
  const when=a=>a.depart_label?`${esc(a.depart_label)}${isoDay(a.depart)?` (نحو ${tripDate(a.depart)})`:''}`:tripDate(a.depart);
  const stay=a=>!a.days?'':/^\d+$/.test(a.days)?a.days+' يوم':esc(a.days);
  function daysLeft(a){
    if(!isoDay(a.depart))return '';
    const n=Math.round((Date.parse(a.depart)-Date.parse(todayEg()))/864e5), near=a.depart_label?'نحو ':'';
    return n<0?'':n===0?'السفر اليوم':n===1?'السفر غداً':'باقي '+near+(n===2?'يومين':n<11?n+' أيام':n+' يوماً');
  }
  function summary(b){
    const q=quote(+b.unit_price,b.travelers,b.pct==null?null:+b.pct,b.months);
    const paid=b.payments.reduce((s,x)=>s+Math.round(x.amount*100),0);
    return {...q,paid,due:live(b)?q.total-paid:0};
  }
  function ledger(b){
    const q=summary(b);
    return `<div class="pj-ledger">
      <span>الإجمالي<b>${cash(q.total)}</b></span><span>المسدد<b>${cash(q.paid)}</b></span>
      <span>المتبقي<b>${cash(q.due)}</b></span></div>
      <details class="pj-history"><summary>تفاصيل الحجز وحركات السداد (${b.payments.length})</summary>
      <p>تاريخ الطلب ${dt(b.created_at)} · سعر الفرد ${cash(Math.round(+b.unit_price*100))}</p>
      <p>${q.tbd?`المقدم تحدده الجهة المنظمة · ${b.months} شهر · القسط بحد أقصى ${cash(q.payment)}`:`المقدم ${cash(q.down)} · ${b.months} شهر · القسط ${cash(q.payment)}${q.last!==q.payment?' · الأخير '+cash(q.last):''}`}</p>
      ${b.companions?`<p>المرافقون — ${esc(b.companions).replaceAll('\n','، ')}</p>`:''}
      ${b.payments.map(x=>`<div class="pj-move"><span>${esc(x.kind)} · ${dt(x.paid_on)}<br>مرجع ${esc(x.receipt)}</span><b>${cash(Math.round(x.amount*100))}</b></div>`).join('')||'<p>لم يُسجّل سداد بعد.</p>'}</details>`;
  }
  function mine(offer){
    if(S.pjMineError)return `<div class="card">${esc(S.pjMineError)}</div>`;
    return (S.pjMine||[]).filter(b=>!offer||b.offer_id===offer).map(b=>`<div class="card pj-record pj-mine"><div class="pj-toolbar"><b>حجزي رقم ${b.ref}</b><span class="pill ${b.state==='مؤكد'?'ok':b.state==='مطلوب'?'warn':'bad'}">${b.state==='مطلوب'?'بانتظار التأكيد':esc(b.state)}</span></div>
      <h3>${esc(b.title)}</h3>${esc(b.room)} · عدد المسافرين ${b.travelers}
      ${b.state==='مطلوب'?'<p>هنبلّغك في الإشعارات أول ما اللجنة تأكد الحجز.</p>':b.state==='مؤكد'?`<p>تم التأكيد ${dt(b.decided_at)} · ${summary(b).due?'تابع دفعاتك من سجل السداد':'اكتمل السداد'}</p>`:''}
      ${b.reason?`<p>${esc(b.reason)}</p>`:''}${ledger(b)}
      ${b.state==='مطلوب'?`<button class="btn sec sm" data-act="pjCancel" data-id="${b.id}">إلغاء الطلب</button>`:''}</div>`).join('');
  }
  function available(o){
    const date=todayEg(),a=read(o);
    return o.pj_open&&o.status==='الطلب مقفول'&&(!o.order_open||o.order_open<=date)&&(!o.order_close||o.order_close>=date)&&(!/^\d{4}-/.test(a.depart)||a.depart>=date);
  }
  // open الحجز مفتوح · ended انتهى الحجز (بقرار المسئول أو بمرور الموعد) · soon لم يُفتح بعد
  function phase(o){
    const date=todayEg(),a=read(o);
    if(o.pj_ended_at||o.status==='منتهٍ'||(o.order_close&&o.order_close<date)||(isoDay(a.depart)&&a.depart<date))return 'ended';
    return available(o)?'open':'soon';
  }
  const PHASE={open:['ok','الحجز مفتوح'],ended:['bad','انتهى الحجز'],soon:['warn','الحجز يُفتح قريباً']};
  const phasePill=o=>{const [c,t]=PHASE[phase(o)];return `<span class="pill ${c}">${t}</span>`;};
  function booking(o){
    if(S.pjMineError)return '<p>تعذّر التحقق من حجوزاتك. أعد المحاولة قبل الحجز.</p>';
    if((S.pjMine||[]).some(b=>live(b)&&b.offer_id===o.id))return '<p>حجزك مسجّل. راجع حالته أعلى الصفحة.</p>';
    if(!available(o))return `<p>${phase(o)==='ended'?'انتهى الحجز على هذه الرحلة.':o.order_open&&o.order_open>todayEg()?'الحجز يبدأ '+tripDate(o.order_open)+'.':'الحجز لم يُفتح بعد. تابع الصفحة لمعرفة موعد فتحه.'}</p>`;
    return `<button type="button" class="pj-book">راجع الحجز وأرسله</button>
      ${o.order_close?`<p>آخر يوم للحجز ${dt(o.order_close)}</p>`:''}`;
  }
  function request(o,a,i,n){
    const [room,price]=a.prices[i], q=quote(price,n,a.pct,a.months);
    openModal(`<h3>مراجعة طلب الحجز</h3><form id="pjRequest" data-nodraft>
      <div class="pj-banner"><small>السفر ${when(a)}</small><h2>${esc(o.title)}</h2></div>
      <p>${esc(room)} · عدد المسافرين ${n} بمن فيهم صاحب الطلب</p>
      <div class="pj-ledger"><span>الإجمالي<b>${cash(q.total)}</b></span><span>المقدم<b>${q.tbd?'يُحدد لاحقاً':cash(q.down)}</b></span><span>قسط الشهر${q.tbd?' بحد أقصى':''}<b>${cash(q.payment)}</b></span></div>
      <p>${q.tbd?`تقسيط على ${a.months} شهر بدون فوائد. قيمة المقدم تؤكدها الجمعية قبل تأكيد الحجز، وكل مقدم يقلّل القسط.`:`المتبقي بعد المقدم ${cash(q.balance)} على ${a.months} شهر${q.last!==q.payment?' · آخر قسط '+cash(q.last):''}`}</p>
      ${n>1?`<label class="f"><span>أسماء المرافقين (${n-1})، كل اسم في سطر</span><textarea class="input" required maxlength="1600" rows="4" name="companions"></textarea></label>`:''}
      <p class="muted">الطلب ينتظر تأكيد اللجنة. لن يُخصم أي مبلغ عند إرسال الطلب.</p>
      <div role="alert"></div><div class="acts"><button type="submit" class="btn">إرسال طلب الحجز</button><button type="button" class="btn sec" data-close>رجوع</button></div></form>`,()=>{
      const form=$('#pjRequest');
      form.onsubmit=async e=>{
        e.preventDefault();
        const names=(formData(form).companions||'').split('\n').map(x=>x.trim()).filter(Boolean);
        const error=form.querySelector('[role=alert]');
        if(names.length!==n-1){error.textContent='اكتب اسمًا لكل مرافق في سطر مستقل.';return;}
        const r=await busy(form.querySelector('[type=submit]'),()=>call('DEV_PJ_BOOK',{offerId:o.id,choice:i,travelers:n,companions:names.join('\n'),room,price,pct:a.pct,months:a.months}));
        if(!r.success){error.textContent=r.message;return;}
        closeModal();toast('تم إرسال طلب الحجز رقم '+r.ref);render();
      };
    });
  }

  // بطاقة الرحلة في القائمة
  function tile(o){
    const a=read(o),ph=phase(o),d=isoDay(a.depart)?new Date(a.depart+'T12:00:00Z'):null;
    const hj=String(a.depart_label||'').match(/^(\d+)\s+(\S+)/);
    const [day,month]=hj?[hj[1],hj[2]]:d?[d.getUTCDate(),new Intl.DateTimeFormat('ar-EG',{month:'long',timeZone:'UTC'}).format(d)]:['🕋',''];
    const H=hotels(a), left=ph==='open'?daysLeft(a):'';
    return `<a class="pj-tile ${ph}" href="#/umrah/${o.id}">
      <span class="pj-day"><small>السفر</small><b>${esc(day)}</b><i>${esc(month)}</i></span>
      <span class="pj-main"><b>${esc(o.title)}</b><small>${hj&&d?'نحو '+tripDate(a.depart):when(a)}</small>
        <span class="pj-tags">${phasePill(o)}${left?`<i>${left}</i>`:''}${stay(a)?`<i>${stay(a)}</i>`:''}${H.length>1?`<i>${H.length} فنادق بمكة</i>`:''}</span></span>
      <span class="pj-from"><small>للفرد من</small><b>${fromPrice(a).toLocaleString('en-US')}</b><small>جنيه</small></span></a>`;
  }
  function list(){
    const all=visible(); if(!all.length)return '';
    const live=all.filter(o=>phase(o)!=='ended'), off=all.filter(o=>phase(o)==='ended');
    const months=[...new Set(live.map(o=>read(o).months))];
    return `<div class="pj"><div class="pj-hero"><div><small>للعاملين وأسرهم</small><h2>رحلات العمرة والحج</h2>
        ${live.length?`${live.length===1?'رحلة متاحة':live.length===2?'رحلتان متاحتان':live.length<11?live.length+' رحلات متاحة':live.length+' رحلة متاحة'}${months.length===1?` · تقسيط ${months[0]} شهر بدون فوائد`:' · تقسيط بدون فوائد'}`:'لا توجد رحلات مفتوحة للحجز الآن. الرحلات الجديدة تظهر هنا فور إعلانها.'}</div>${art}</div>
      ${live.map(tile).join('')}
      ${off.length?`<h3 class="pj-sep">انتهى الحجز عليها</h3>${off.map(tile).join('')}`:''}</div>`;
  }
  function shareText(o){
    const a=read(o);
    return [`🕋 ${o.title}`,`السفر: ${when(a)}`,a.flight&&'الطيران: '+a.flight,
      ...hotels(a).map(h=>`\n${h.name?`🏨 ${h.name}${h.access?` (${h.access})`:''}\n`:''}${h.rooms.map(x=>`• ${x.name}: ${x.price.toLocaleString('en-US')} جنيه`).join('\n')}`),
      `\nالسعر للفرد، بالتقسيط على ${a.months} شهر بدون فوائد`,o.contact&&'للاستفسار والحجز: '+o.contact,a.email&&'البريد: '+a.email,
      `الحجز من تطبيق ${APP_NAME}: ${location.origin}/#/umrah/${o.id}`].filter(Boolean).join('\n');
  }
  function view(o,preview=false){
    const a=read(o), H=hotels(a), ph=phase(o), ended=ph==='ended'&&preview!==true, left=ph==='open'?daysLeft(a):'';
    const phones=(o.contact||'').match(/\+?\d{7,15}/g)||[];
    const facts=[['plane','الطيران',a.flight],['hotel','المدينة',a.madinah],['pay','التقسيط',`${esc(a.months)} شهر بدون فوائد`],['clock',a.pct==null?'المقدم':'المقدم المطلوب',a.pct==null?'تؤكده الجمعية':esc(a.pct)+'٪']].filter(x=>x[2]);
    const lines=[['الذهاب',when(a)],['العودة',a.back?tripDate(a.back):'لم يُحدد بعد'],['المسار',a.route&&esc(a.route)],['مكة',a.makkah&&esc(a.makkah)],['المدينة',a.madinah&&esc(a.madinah)]].filter(x=>x[1]);
    return `<article class="pj" data-pjid="${o.id||''}">
      <div class="pj-hero"><div><small>${esc(o.category)}${stay(a)?' · '+stay(a):''}</small>
      <h2>${esc(o.title)}</h2>${esc(a.summary)}</div>${art}
      <footer><b>السفر ${when(a)}</b>${ended?'<span class="pill bad">انتهى الحجز</span>':left?`<span class="pj-left">${left}</span>`:''}</footer></div>
      ${ended?'<div class="pj-ended"><b>انتهى الحجز على هذه الرحلة</b><span>الأسعار معروضة للاطلاع فقط. <a href="#/umrah">شاهد الرحلات المتاحة</a></span></div>':''}
      <div class="pj-facts">${facts.map(([k,l,v])=>`<div>${svg(k)}<span>${l}<b>${v}</b></span></div>`).join('')}</div>
      <section class="pj-calc"><h3>${H[0].name?(ended?'فنادق مكة وأسعارها':'اختر فندق مكة ونوع الغرفة'):(ended?'أسعار الإقامة':'اختر الإقامة واحسب التكلفة')}</h3>
      <p>السعر للفرد بالجنيه، يبدأ من ${fromPrice(a).toLocaleString('en-US')}</p>
      ${H.map((h,i)=>`<div class="pj-hotel${h.name?'':' plain'}${i===0&&!ended?' on':''}">${h.name?`<header>${svg('hotel')}<b>${esc(h.name)}</b>${h.access?`<span>${svg(route(h.access))}${esc(h.access)}</span>`:''}</header>`:''}
        <div class="pj-options${h.rooms.length===4?' four':''}">${h.rooms.map(x=>ended?`<div>${esc(x.name)}<bdi>${x.price.toLocaleString('en-US')}</bdi></div>`:`<button type="button" aria-pressed="${x.k===H[0].rooms[0].k}" data-pj="${x.k}">${esc(x.name)}<bdi>${x.price.toLocaleString('en-US')}</bdi></button>`).join('')}</div></div>`).join('')}
      ${ended?'':`<div class="pj-count"><b>عدد المسافرين</b><div><button type="button" aria-label="زيادة فرد" data-step="1">+</button><input type="text" inputmode="numeric" maxlength="2" aria-label="عدد المسافرين" value="1"><button type="button" aria-label="نقص فرد" data-step="-1">−</button></div></div>
      <div class="pj-result" aria-live="polite"></div>
      <p>${a.pct==null?`قيمة المقدم تؤكدها الجمعية قبل تأكيد الحجز، وكل مقدم يقلّل القسط. `:'تقسيط من الراتب بدون فوائد. '}الحجز يشمل نفس فئة الإقامة لكل المسافرين.</p>${preview===true?'':booking(o)}`}</section>
      <section class="pj-itinerary"><h3>برنامج الرحلة</h3>
      ${lines.map(([k,v])=>`<div class="pj-line"><span>${k}</span><b>${v}</b></div>`).join('')}
      ${a.includes.trim()?`<h4>السعر يشمل</h4><div class="pj-list">${a.includes.split('\n').filter(Boolean).map(x=>`<span>✓ ${esc(x)}</span>`).join('')}</div>`:''}
      </section>
      ${ended?'':`<section class="pj-how"><h3>خطوات الحجز</h3><ol><li>اختر الفندق والغرفة وعدد المسافرين</li><li>راجع التكلفة وأرسل الطلب</li><li>اللجنة تؤكد الحجز ويصلك إشعار</li><li>تابع المقدم والأقساط من نفس الصفحة</li></ol></section>`}
      <section><h3>الشروط والتواصل للحجز</h3><p style="white-space:pre-line">${esc(a.terms)}</p>
      <p>تنظيم ${esc(o.supplier)}</p>
      <div class="pj-phones">${phones.map(t=>`<a href="tel:${t}">${svg('call')}<bdi>${t}</bdi></a>`).join('')}${a.email?`<a class="pj-mail" href="mailto:${esc(a.email)}?subject=${encodeURIComponent('استفسار عن '+o.title)}">${svg('mail')}<bdi dir="ltr">${esc(a.email)}</bdi></a>`:''}${ended||preview===true?'':`<a class="pj-share" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(shareText(o))}">${svg('share')}مشاركة واتساب</a>`}</div></section>
    </article>`;
  }
  // صفحة رحلة واحدة: #/umrah/<id>
  function page(id){
    const o=visible().find(x=>x.id===id); if(!o)return '';
    return `<a class="pj-back" href="#/umrah">‹ كل الرحلات</a>${mine(id)}${view(o)}`;
  }
  function bind(root,offers){
    root.querySelectorAll('.pj[data-pjid]').forEach(card=>{
      const o=offers.find(x=>String(x.id||'')===card.dataset.pjid), input=card.querySelector('.pj-count input'), result=card.querySelector('.pj-result');
      if(!o||!input)return;
      const a=read(o);
      let selected=Number(card.querySelector('[data-pj][aria-pressed=true]').dataset.pj);
      function calc(){
        const raw=input.value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632), n=Number(raw);
        card.querySelector('[data-step="-1"]').disabled=!(n>1);
        card.querySelector('[data-step="1"]').disabled=n>=20;
        if(!/^\d{1,3}$/.test(raw)||n<1||n>20){result.textContent='اكتب عددًا صحيحًا من 1 إلى 20.';return;}
        const {total,down,balance,payment,last,tbd}=quote(a.prices[selected][1],n,a.pct,a.months);
        const pick=`<div class="pj-pick">${esc(a.prices[selected][0])}${n>1?' · '+people(n):''}</div>`;
        if(tbd){
          result.innerHTML=pick+`<div>الإجمالي <b>${cash(total)}</b></div><div>المقدم <b>تؤكده الجمعية</b></div>
            <div>القسط على ${a.months} شهر، بحد أقصى <b>${cash(payment)}</b></div>`;
          return;
        }
        result.innerHTML=pick+`<div>الإجمالي <b>${cash(total)}</b></div>
          <div>المقدم (${a.pct}٪) <b>${cash(down)}</b></div>
          <div>المتبقي <b>${cash(balance)}</b></div>
          <div>القسط × ${last===payment?a.months:a.months-1} شهر <b>${cash(payment)}</b></div>
          ${last!==payment?`<div>القسط الأخير <b>${cash(last)}</b></div>`:''}`;
      }
      input.oninput=calc;
      const book=card.querySelector('.pj-book');
      if(book)book.onclick=()=>{
        const raw=input.value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632);
        if(!/^\d+$/.test(raw)||+raw<1||+raw>20)return toast('الحجز من 1 إلى 20 مسافرًا في الطلب.',true);
        request(o,a,selected,+raw);
      };
      card.querySelectorAll('[data-pj],[data-step]').forEach(b=>b.onclick=()=>{
        if(b.dataset.step)input.value=Math.min(20,Math.max(1,(Number(input.value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632))||0)+Number(b.dataset.step)));
        else {
          selected=Number(b.dataset.pj);
          card.querySelectorAll('[data-pj]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
          card.querySelectorAll('.pj-hotel').forEach(x=>x.classList.toggle('on',x.contains(b)));
        }
        calc();
      });
      calc();
    });
  }
  const visible=()=> (S.devOffers||[]).filter(o=>read(o)&&o.status==='الطلب مقفول').sort((x,y)=>String(read(x).depart).localeCompare(String(read(y).depart)));
  return {read,view,list,page,bind,visible,quote,ledger,mine,summary,cash,live,available,phase,tripDate,when,stay,hotels};
})();
