// تُحفظ تفاصيل البرنامج في الملاحظات وتُدار الطلبات والمدفوعات بشكل مستقل.
const Pilgrimage = (() => {
  function read(o){
    if(!o || !['عمرة','حج'].includes(o.category))return null;
    try{
      const a=JSON.parse(o.notes);
      return a?.pilgrimage===1 && Array.isArray(a.prices) && a.prices.length && typeof a.includes==="string" && Number.isInteger(a.months) && a.months>0 && Number.isFinite(a.pct) ? a : null;
    }catch{return null;}
  }
  const cash=c=>`<bdi>${(c/100).toLocaleString('en-US',{maximumFractionDigits:2})}</bdi> جنيه`;
  function quote(price,n,pct,months){
    const total=Math.round(price*100)*n, down=Math.round(total*pct/100);
    const balance=total-down, payment=Math.floor(balance/months);
    return {total,down,balance,payment,last:balance-payment*(months-1)};
  }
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
  const tripDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)?dt(v):esc(v);
  function summary(b){
    const q=quote(+b.unit_price,b.travelers,+b.pct,b.months);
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
      <p>المقدم ${cash(q.down)} · ${b.months} شهر · القسط ${cash(q.payment)}${q.last!==q.payment?' · الأخير '+cash(q.last):''}</p>
      ${b.companions?`<p>المرافقون — ${esc(b.companions).replaceAll('\n','، ')}</p>`:''}
      ${b.payments.map(x=>`<div class="pj-move"><span>${esc(x.kind)} · ${dt(x.paid_on)}<br>مرجع ${esc(x.receipt)}</span><b>${cash(Math.round(x.amount*100))}</b></div>`).join('')||'<p>لم يُسجّل سداد بعد.</p>'}</details>`;
  }
  function mine(){
    if(S.pjMineError)return `<div class="card">${esc(S.pjMineError)}</div>`;
    return (S.pjMine||[]).map(b=>`<div class="card pj-record pj-mine"><div class="pj-toolbar"><b>حجزي رقم ${b.ref}</b><span class="pill ${b.state==='مؤكد'?'ok':b.state==='مطلوب'?'warn':'bad'}">${b.state==='مطلوب'?'بانتظار التأكيد':esc(b.state)}</span></div>
      <h3>${esc(b.title)}</h3>${esc(b.room)} · عدد المسافرين ${b.travelers}
      ${b.state==='مطلوب'?'<p>هنبلّغك في الإشعارات أول ما اللجنة تأكد الحجز.</p>':b.state==='مؤكد'?`<p>تم التأكيد ${dt(b.decided_at)} · ${summary(b).due?'تابع دفعاتك من سجل السداد':'اكتمل السداد'}</p>`:''}
      ${b.reason?`<p>${esc(b.reason)}</p>`:''}${ledger(b)}
      ${b.state==='مطلوب'?`<button class="btn sec sm" data-act="pjCancel" data-id="${b.id}">إلغاء الطلب</button>`:''}</div>`).join('');
  }
  function available(o){
    const date=todayEg(),a=read(o);
    return o.pj_open&&o.status==='الطلب مقفول'&&(!o.order_open||o.order_open<=date)&&(!o.order_close||o.order_close>=date)&&(!/^\d{4}-/.test(a.depart)||a.depart>=date);
  }
  function booking(o){
    if(S.pjMineError)return '<p>تعذّر التحقق من حجوزاتك. أعد المحاولة قبل الحجز.</p>';
    if((S.pjMine||[]).some(b=>live(b)&&b.offer_id===o.id))return '<p>حجزك مسجّل. راجع حالته أعلى الصفحة.</p>';
    if(!available(o))return '<p>الحجز من التطبيق غير متاح حاليًا.</p>';
    return `<button type="button" class="pj-book">راجع الحجز وأرسله</button>
      ${o.order_close?`<p>آخر يوم للحجز ${dt(o.order_close)}</p>`:''}`;
  }
  function request(o,a,i,n){
    const [room,price]=a.prices[i], q=quote(price,n,a.pct,a.months);
    openModal(`<h3>مراجعة طلب الحجز</h3><form id="pjRequest" data-nodraft>
      <div class="pj-banner"><small>رحلة ${tripDate(a.depart)}</small><h2>${esc(o.title)}</h2></div>
      <p>${esc(room)} · عدد المسافرين ${n} بمن فيهم صاحب الطلب</p>
      <div class="pj-ledger"><span>الإجمالي<b>${cash(q.total)}</b></span><span>المقدم<b>${cash(q.down)}</b></span><span>قسط الشهر<b>${cash(q.payment)}</b></span></div>
      <p>المتبقي بعد المقدم ${cash(q.balance)} على ${a.months} شهر${q.last!==q.payment?' · آخر قسط '+cash(q.last):''}</p>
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

  function view(o,preview=false){
    const a=read(o);
    const phones=(o.contact||'').match(/\+?\d{7,15}/g)||[];
    return `<article class="pj">
      <div class="pj-hero"><div><small>${esc(o.category)} · ${esc(a.days)} يوم</small>
      <h2>${esc(o.title)}</h2>${esc(a.summary)}</div>${art}
      <footer><b>السفر ${tripDate(a.depart)}</b><span>مقدم ${esc(a.pct)}٪ · ${esc(a.months)} شهر</span></footer></div>
      <p>تقدّم اللجنة الرحلة بالتعاون مع ${esc(o.supplier)}</p>
      <button class="pj-go" type="button">للفرد من ${cash(Math.round(Math.min(...a.prices.map(x=>x[1]))*100))} · احسب القسط ↓</button>
      <section class="pj-itinerary"><h3>البرنامج والإقامة</h3>
      ${[['الذهاب',a.depart],['العودة',a.back||'لم يُحدّد الموعد'],['الطيران',a.flight],['المسار',a.route],['مكة',a.makkah],['المدينة',a.madinah]].filter(x=>x[1]).map(([k,v])=>`<div class="pj-line"><span>${k}</span><b>${tripDate(v)}</b></div>`).join('')}
      <h4>السعر يشمل</h4><div class="pj-list">${a.includes.split('\n').filter(Boolean).map(x=>`<span>✓ ${esc(x)}</span>`).join('')}</div>
      </section>
      <section class="pj-calc"><h3>اختر الإقامة واحسب التكلفة</h3>
      <p>السعر للفرد بالجنيه · اختار الغرفة وعدد المسافرين</p>
      <div class="pj-options">${a.prices.map(([label,c],i)=>`<button type="button" aria-pressed="${i===0}" data-pj="${i}">${esc(label)}<bdi>${Number(c).toLocaleString('en-US')}</bdi></button>`).join('')}</div>
      <div class="pj-count"><b>عدد المسافرين</b><div><button type="button" aria-label="زيادة فرد" data-step="1">+</button><input type="text" inputmode="numeric" maxlength="2" aria-label="عدد المسافرين" value="1"><button type="button" aria-label="نقص فرد" data-step="-1">−</button></div></div>
      <div class="pj-result" aria-live="polite"></div>
      <p>تقسيط من الراتب بدون فوائد. الحجز يشمل نفس فئة الإقامة لكل المسافرين.</p>${preview===true?'':booking(o)}</section>
      <section><h3>الشروط والحجز</h3><p style="white-space:pre-line">${esc(a.terms)}</p>
      <h4>للاستفسار عن الرحلة</h4><div class="pj-phones">${phones.map(t=>`<a href="tel:${t}"><bdi>${t}</bdi> ☎</a>`).join('')}</div></section>
    </article>`;
  }
  function bind(root,offers){
    root.querySelectorAll('.pj').forEach((card,index)=>{
      const a=read(offers[index]), input=card.querySelector('input'), result=card.querySelector('.pj-result');
      let selected=0;
      function calc(){
        const raw=input.value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632), n=Number(raw);
        card.querySelector('[data-step="-1"]').disabled=!(n>1);
        card.querySelector('[data-step="1"]').disabled=n>=20;
        if(!/^\d{1,3}$/.test(raw)||n<1||n>20){result.textContent='اكتب عددًا صحيحًا من 1 إلى 20.';return;}
        const {total,down,balance,payment,last}=quote(a.prices[selected][1],n,a.pct,a.months);
        result.innerHTML=`<div>الإجمالي <b>${cash(total)}</b></div>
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
        request(offers[index],a,selected,+raw);
      };
      card.querySelector('.pj-go').onclick=()=>card.querySelector('.pj-calc').scrollIntoView({block:'start'});
      card.querySelectorAll('[data-pj],[data-step]').forEach(b=>b.onclick=()=>{
        if(b.dataset.step)input.value=Math.min(20,Math.max(1,(Number(input.value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632))||0)+Number(b.dataset.step)));
        else {
          selected=Number(b.dataset.pj);
          card.querySelectorAll('[data-pj]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
        }
        calc();
      });
      calc();
    });
  }
  const visible=()=> (S.devOffers||[]).filter(o=>read(o)&&o.status==='الطلب مقفول');
  return {read,view,bind,visible,quote,ledger,mine,summary,cash,live,available,tripDate};
})();
