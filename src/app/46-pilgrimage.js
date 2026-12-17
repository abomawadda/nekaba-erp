// إعلانات الحجز الهاتفي تستخدم حقل الملاحظات بإصدار محدد. العروض القديمة لها مسارها وحجوزاتها.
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
  function view(o){
    const a=read(o);
    const phones=(o.contact||'').match(/\+?\d{7,15}/g)||[];
    return `<article class="pj">
      <div class="pj-hero"><div><small>${esc(o.category)} · ${esc(a.days)} يوم</small>
      <h2>${esc(o.title)}</h2>${esc(a.summary)}</div>${art}
      <footer><b>السفر ${esc(a.depart)}</b><span>مقدم ${esc(a.pct)}٪ · ${esc(a.months)} شهر</span></footer></div>
      <p>تقدّم اللجنة الرحلة بالتعاون مع ${esc(o.supplier)}</p>
      <button class="pj-go" type="button">للفرد من ${cash(Math.round(Math.min(...a.prices.map(x=>x[1]))*100))} · احسب القسط ↓</button>
      <section><h3>البرنامج والإقامة</h3>
      ${[['الذهاب',a.depart],['العودة',a.back||'لم يُحدّد الموعد'],['الطيران',a.flight],['المسار',a.route],['مكة',a.makkah],['المدينة',a.madinah]].filter(x=>x[1]).map(([k,v])=>`<div class="pj-line"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}
      <h4>السعر يشمل</h4><div class="pj-list">${a.includes.split('\n').filter(Boolean).map(x=>`<span>✓ ${esc(x)}</span>`).join('')}</div>
      </section>
      <section class="pj-calc"><h3>احسب تكلفة الرحلة</h3>
      <p>اختار نوع الغرفة. الأسعار للفرد بالجنيه.</p>
      <div class="pj-options">${a.prices.map(([label,c],i)=>`<button type="button" aria-pressed="${i===0}" data-pj="${i}">${esc(label)}<bdi>${Number(c).toLocaleString('en-US')}</bdi></button>`).join('')}</div>
      <div class="pj-count"><b>عدد المسافرين</b><div><button type="button" aria-label="زيادة فرد" data-step="1">+</button><input type="text" inputmode="numeric" maxlength="3" aria-label="عدد المسافرين" value="1"><button type="button" aria-label="نقص فرد" data-step="-1">−</button></div></div>
      <div class="pj-result" aria-live="polite"></div>
      <p>القسط يُخصم من الراتب بدون فوائد. الحساب لنفس فئة الإقامة لكل فرد ولا يُعدّ حجزًا.</p></section>
      <section><h3>الشروط والحجز</h3><p style="white-space:pre-line">${esc(a.terms)}</p>
      <h4>اتصل للحجز والاستفسار</h4><div class="pj-phones">${phones.map(t=>`<a href="tel:${t}"><bdi>${t}</bdi> ☎</a>`).join('')}</div></section>
    </article>`;
  }
  function bind(root,offers){
    root.querySelectorAll('.pj').forEach((card,index)=>{
      const a=read(offers[index]), input=card.querySelector('input'), result=card.querySelector('.pj-result');
      let selected=0;
      function calc(){
        const raw=input.value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632), n=Number(raw);
        card.querySelector('[data-step="-1"]').disabled=!(n>1);
        card.querySelector('[data-step="1"]').disabled=n>=999;
        if(!/^\d{1,3}$/.test(raw)||n<1){result.textContent='اكتب عددًا صحيحًا من 1 إلى 999.';return;}
        const {total,down,balance,payment,last}=quote(a.prices[selected][1],n,a.pct,a.months);
        result.innerHTML=`<div>الإجمالي <b>${cash(total)}</b></div>
          <div>المقدم (${a.pct}٪) <b>${cash(down)}</b></div>
          <div>المتبقي <b>${cash(balance)}</b></div>
          <div>القسط × ${last===payment?a.months:a.months-1} شهر <b>${cash(payment)}</b></div>
          ${last!==payment?`<div>القسط الأخير <b>${cash(last)}</b></div>`:''}`;
      }
      input.oninput=calc;
      card.querySelector('.pj-go').onclick=()=>card.querySelector('.pj-calc').scrollIntoView({block:'start'});
      card.querySelectorAll('[data-pj],[data-step]').forEach(b=>b.onclick=()=>{
        if(b.dataset.step)input.value=Math.min(999,Math.max(1,(Number(input.value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632))||0)+Number(b.dataset.step)));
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
  return {read,view,bind,visible,quote};
})();
