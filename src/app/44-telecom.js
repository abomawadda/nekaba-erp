// أسعار نشرة الإنترنت المنزلي للموظفين، بالقروش شاملة الضريبة.
// [السعة، الجمهور، الخط الأول، الخط الثاني]. لا نشتق أسعار البيع من نسبة الخصم.
const Telecom = (() => {
  const tiers=[['سوبر',30],['ميجا',70],['ألترا',100],['ماكس',200]];
  let plans=[],data=[['بدون إضافة',0,0]],games=[['بدون إضافة',0]];
  const money = n => `<bdi dir="ltr">${(n/100).toFixed(2)}</bdi> <small>جنيه</small>`;
  const title = p => `${p.name} ${p.gb} جيجا`;
  const options = (values, index) => values.map((v,i)=>`<option value="${i}" ${i===index?'selected':''}>${v}</option>`).join('');
  const priceRow = (k,v) => `<div class="net-row"><span>${k}</span><b>${v}</b></div>`;
  const illustration = `<svg class="net-art" aria-hidden="true" viewBox="0 0 130 120" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="65" cy="65" r="52" fill="#ffffff0d" stroke="#ffffff22"/>
    <path d="M16 79V47L65 11l49 36v32" stroke="#e8d6ff" stroke-width="2"/>
    <path d="M42 49q23-20 46 0M50 57q15-13 30 0M58 65q7-6 14 0" stroke="#ffd16a" stroke-width="4"/>
    <circle cx="65" cy="72" r="2.5" fill="#ffd16a"/>
    <path d="M30 85V61m70 24V61" stroke="#f5edff" stroke-width="4"/>
    <rect x="20" y="83" width="90" height="20" rx="7" fill="#eee4ff"/>
    <path d="M30 94h23" stroke="#55298a" stroke-width="4"/><path d="M83 94h1m7 0h1m7 0h1" stroke="#148370" stroke-width="4"/>
  </svg>`;
  const rates=['الجمهور','الخط الأول','الخط الثاني'];
  function extras(id,items){
    if(items.length===1)return '<p>لا توجد إضافات منشورة حاليًا.</p>';
    return `<div class="net-extras" id="net${id}">${items.slice(1).map(([label,c],i)=>`<button type="button" data-net-extra="${id}" data-index="${i+1}" aria-pressed="false">
      <bdi>${label}</bdi><small>${money(c)}</small></button>`).join('')}</div>`;
  }
  // كل بديل يتضمن باقة أساسية وإضافة عامة واحدة على الأكثر. لا تدخل الألعاب في سعة التصفح.
  function cheapest(rate,need,min,max,withExtra){
    const choices=[];
    for(const p of plans){
      if(p.speed<min || p.speed>max)continue;
      for(const [index,[,price,gb]] of data.entries()){
        if((index&&!withExtra)||p.gb+gb<need)continue;
        choices.push({p,index,capacity:p.gb+gb,cost:p.prices[rate]+price});
      }
    }
    return choices.sort((a,b)=>a.cost-b.cost||a.index-b.index||b.capacity-a.capacity)[0];
  }
  // جدول WE Business المرفق. الأسعار بالقروش كما وردت دون استنتاج نسبة ضريبة.
  const business={Value:[],Internet:[]};
  function businessView(promos){
    const metric=(n,label)=>`<div><bdi>${n==null?'—':n.toLocaleString('en-US')}</bdi>${label}</div>`;
    return `<section id="netBusiness" hidden>${promos}
      <div class="net-benefit wb-intro">
        <div><h3 dir="ltr">WE Business</h3><small>بيانات أولية</small></div>
        <p>الأسعار بالجنيه. شروط الاشتراك ومدة الباقات لسه غير مؤكدة.</p>
      </div>
      <div class="net-switch wb-switch" role="group" aria-label="نوع باقة الأعمال">
        <button type="button" data-wb="Value" aria-pressed="true"><bdi>Value</bdi> · وحدات ونت</button>
        <button type="button" data-wb="Internet" aria-pressed="false"><bdi>Internet</bdi> · نت فقط</button>
      </div>
      ${Object.entries(business).map(([family,rows])=>`
        <div class="wb-list" data-wb-list="${family}" ${family==='Internet'?'hidden':''}>
          ${!rows.length?'لا توجد باقات منشورة حاليًا.':''}
          ${rows.map(([name,mb,discount,taxed,units,minutes])=>`
            <article>
              <div class="wb-name"><h3 dir="ltr">${family} ${name}</h3>
                <span>بعد الضرائب <strong>${money(taxed)}</strong></span>
              </div>
              <div class="wb-metrics">
                ${metric(mb,'ميجابايت موبايل')}
                ${units?metric(units,'وحدة')+metric(minutes,'دقيقة داخل الشركة'):''}
                ${!units?metric((discount/100).toFixed(2),'جنيه بعد الخصم'):''}
              </div>
              ${units?`<div class="wb-before">السعر بعد الخصم وقبل الضرائب <b>${money(discount)}</b></div>`:''}
            </article>`).join('')}
        </div>`).join('')}
      <p class="net-foot">الشرطة (—) تعني أن الجدول لم يذكر قيمة لهذا البند.</p>
    </section>`;
  }

  function view(catalog){
    const list=kind=>catalog.filter(r=>r.kind===kind).map(r=>r.info).sort((a,b)=>(a.tier-b.tier)||(a.gb-b.gb)||(a.price-b.price));
    const cents=n=>Math.round(n*100);
    const promos=section=>catalog.filter(r=>r.kind==='offer'&&r.info.section===section).map(({info:v})=>
      `<section class="net-panel net-promo"><small>عرض ${v.end?'حتى '+dt(v.end):'متاح'}</small><h3>${esc(v.name)}</h3>
        <p>${esc(v.details)}</p>${v.price?`<b>${money(cents(v.price))}</b>`:''}</section>`).join('');
    {
      plans=list('home').map(v=>({name:tiers.find(t=>t[1]===v.tier)[0],speed:v.tier,gb:v.gb,prices:[v.retail,v.first,v.second].map(cents)}));
      data=[data[0],...list('extra').map(v=>[v.gb+' جيجا',cents(v.price),v.gb])];
      games=[games[0],...list('game').map(v=>[esc(v.name),cents(v.price)])];
      for(const k of ['Value','Internet'])business[k]=list(k).map(v=>[v.tier,v.mb,cents(v.price),cents(v.taxed),v.units,v.minutes||null]);
      WeGold.configure(list('gold'));
    }
    return `<div class="net-unit">
      <div class="net-switch wb-nav" role="group" aria-label="نوع الخدمة">
        <button type="button" data-net-tab="home" aria-pressed="true">الإنترنت المنزلي</button>
        <button type="button" data-net-tab="mobile" aria-pressed="false"><bdi dir="ltr">WE Gold</bdi></button>
        <button type="button" data-net-tab="business" aria-pressed="false"><bdi dir="ltr">WE Business</bdi></button>
      </div>
      ${businessView(promos('business'))}
      ${WeGold.view(promos('mobile'))}
      <div id="netHome">${promos('home')}
        <section class="net-benefit">
          <div><small>ميزة لموظفي الشركة</small><h3>دعم الإنترنت على خطّين</h3></div>
          <div class="net-benefit-grid">
            <div><b>خصم 25٪</b>على كل خط قبل الضريبة</div>
            <div><b>100 جنيه إضافية</b>خصم على الخط الأول</div>
          </div>
          <div class="net-benefit-foot">الخط التاني مش لازم يكون باسمك.<button type="button" data-net-jump="Line0">احسب دعمك ↓</button></div>
        </section>
        <div class="net-switch net-group" aria-label="عرض الأسعار">
          ${['الخط الأول','الخط الثاني','الجمهور'].map((t,i)=>`<button type="button" data-net-rate="${[1,2,0][i]}" aria-pressed="${!i}">${t}</button>`).join('')}
        </div>
        <section class="net-hero" id="netHero" hidden><div id="netSummary" aria-live="polite"></div>${illustration}</section>
        <section class="net-catalog">
          <div class="net-tit"><h3>الباقات الأساسية</h3><span>${plans.length} باقة</span></div>
          <p>الأسعار بالجنيه شاملة الضريبة. اختار السعة من أي سرعة.</p>
          <div class="net-shortcuts">
            <button type="button" data-net-jump="Extras">الباقات الإضافية ↓</button>
            <button type="button" data-net-jump="Finder">رشّح لي باقة ↓</button>
            <button type="button" data-net-jump="Compare">قارن ↓</button>
            <button type="button" data-net-jump="Contact">الدعم ↓</button>
          </div>
          <div id="netPlans"></div>
        </section>
        <section class="net-panel" id="netExtras">
          <div class="net-tit"><h3>الباقات الإضافية</h3><button type="button" data-net-jump="Plans">الأساسية ↑</button></div>
          <p>الأسعار للإضافة وحدها. اضغط مرة تانية لإلغاء الاختيار.</p>
          <h4>إنترنت إضافي</h4>${extras('Data',data)}
          <aside id="netAdvice" class="net-tip" hidden>
            <b>بتشحن الإضافة دي كل شهر؟</b>
            <div id="netSaving" aria-live="polite"></div>
            <details><summary>عدّل باقة المقارنة</summary>
              <label>باقتك الحالية<select id="netMonthly">${options(plans.map(title),0)}</select></label>
              <label>نوع السعر<select id="netMonthlyRate">${options(rates,1)}</select></label>
            </details>
          </aside>
          <h4>باقات الألعاب</h4>${extras('Games',games)}
          <p id="netGameNote" aria-live="polite"></p>
        </section>
        <section class="net-panel net-guide">
          <h3>فهم الباقات والدعم</h3>
          <details><summary>أزوّد السرعة ولا السعة؟</summary>
            <p>لو الباقة بتخلص بدري، اختار جيجابايت أكتر. سوبر 300 فيها ضعف سعة سوبر 150 بنفس السرعة. لو أجهزة كتير بتشتغل مع بعض، ميجا 150 بترفع السرعة من 30 إلى 70 ميجابت في الثانية بنفس السعة. اتأكد إن خطك يدعم السرعة.</p>
          </details>
          <details class="net-help"><summary>إزاي بيتحسب دعم الشركة؟</summary><div id="netSupport"></div></details>
        <details class="net-pair"><summary>احسب دعم الخطين معًا</summary>
          <div class="net-panel"><p>اختار باقة لكل خط. الحساب للباقات الأساسية فقط، وخصم الـ 100 جنيه بيتحسب مرة واحدة للخط الأول.</p>
            ${['الخط الأول','الخط الثاني'].map((label,i)=>`<label>${label}<select id="netLine${i}">${options(plans.map(p=>title(p)+' · '+p.speed+' ميجا'),0)}</select></label>`).join('')}
            <div id="netPair" aria-live="polite"></div>
          </div>
        </details>
        </section>
        <div class="net-layout">
          <section id="netFinder" class="net-panel">
            <div class="net-tit"><h3>أنسب باقة ليك</h3><span class="net-for"></span></div>
            <p>حدّد احتياجك عشان نرتّب الاختيارات حسب أقل تكلفة.</p>
            <label>استهلاكك بالجيجا<input id="netNeed" type="text" inputmode="numeric" maxlength="6" value="200" autocomplete="off"></label>
            <div class="net-fields"><label>أقل سرعة محتاجها<select id="netMin">${options(tiers.map(t=>t[1]+' ميجا'),0)}</select></label>
            <label>أقصى سرعة للخط<select id="netMax">${options(tiers.map(t=>t[1]+' ميجا'),3)}</select></label></div>
            <label class="net-check"><input id="netInclude" type="checkbox" checked> احسب كمان باقة مع إضافة إنترنت واحدة</label>
            <div id="netResult" aria-live="polite"></div>
            <p>الترشيح حسب الأسعار المنشورة، من غير إضافات الألعاب. اتأكد من صلاحية الإضافة قبل الاختيار.</p>
          </section>
          <section class="net-panel">
            <div class="net-tit"><h3>قارن باقتين</h3><span class="net-for"></span></div>
            <p>الأسعار للباقات الأساسية بدون إضافات.</p>
            <label>الباقة المختارة<select id="netCurrent">${options(plans.map(title),0)}</select></label>
            <label>الباقة التانية<select id="netCompare"></select></label>
            <div id="netDiff" aria-live="polite"></div>
          </section>
        </div>
        <p class="net-foot">الاختيارات للحساب والمقارنة فقط، ومش بتفعّل أي اشتراك.</p>
        <section class="net-panel" id="netContact">
          <h3>خدمة العملاء</h3>
          <div class="net-calls">
            <a href="tel:142"><b>142</b>دعم الموظفين</a>
            <a href="tel:111"><b>111</b>خدمة عملاء <bdi>WE</bdi></a>
          </div>
          <div class="net-source"><a dir="ltr" href="mailto:employee.support@te.eg">employee.support@te.eg</a></div>
          <h4>تطبيق <bdi>My WE</bdi></h4>
          <p>تابع استهلاكك وجدّد باقتك من التطبيق أو الموقع.</p>
          <div class="net-stores">
            <a href="https://play.google.com/store/apps/details?id=com.ucare.we" target="_blank" rel="noopener">Google Play</a>
            <a href="https://apps.apple.com/eg/app/my-we/id1413151505" target="_blank" rel="noopener">App Store</a>
            <a href="https://my.te.eg/" target="_blank" rel="noopener">الموقع</a>
          </div>
        </section>
        <p class="net-foot">المصدر هو نشرة باقات الإنترنت المنزلي للموظفين من المركز الإعلامي للجنة النقابية بالدقهلية. الأسعار بالجنيه وشاملة ضريبة القيمة المضافة. راجع الدعم للتأكد من سريان العرض قبل الاشتراك.</p>
      </div>
    </div>`;
  }
  function bind(root){
    const el = id => root.querySelector('#net'+id);
    let plan=plans[0], rate=1, other=plans[8]||plans[1]||plans[0];
    function pair(){
      const a=plans[el('Line0').selectedIndex], b=plans[el('Line1').selectedIndex];
      const sum=a.prices[1]+b.prices[2], retail=a.prices[0]+b.prices[0];
      el('Pair').innerHTML=priceRow('الخط الأول',money(a.prices[1]))+priceRow('الخط الثاني',money(b.prices[2]))+
        priceRow('إجمالي سعر الجمهور',money(retail))+`<div class="net-total">${priceRow('هتدفع للخطين',money(sum))}${priceRow('إجمالي التوفير',money(retail-sum))}</div>`;
    }
    let extra=0, game=0, best;
    function finder(){
      const value=el('Need').value.trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
      const need=Number(value), min=tiers[el('Min').selectedIndex][1],max=tiers[el('Max').selectedIndex][1];
      const result=el('Result');
      best=null;
      if(!/^\d+$/.test(value)||need<1){result.textContent='اكتب عدد جيجابايت أكبر من صفر.';return;}
      if(min>max){result.textContent='السرعة المطلوبة أعلى من قدرة الخط. غيّر حدود السرعة.';return;}
      best=cheapest(rate,need,min,max,el('Include').checked);
      if(!best){result.textContent='السعة المطلوبة أكبر من المتاح بالاختيارات دي. جرّب تغيير السعة أو السماح بإضافة.';return;}
      const {p,index,capacity,cost}=best;
      const base=cheapest(rate,need,min,max,false);
      const alt=index&&base ? `<div>أوفر بـ ${money(base.cost-cost)} من ${title(base.p)} بدون إضافات.</div>`:'';
      result.innerHTML=`<div class="net-delta"><b>الأوفر · ${title(p)}${index?' + '+data[index][0]:''}</b>
        <div>${capacity} جيجا بسرعة ${p.speed} ميجا · ${money(cost)}</div>${alt}
        <div>${capacity>need?'زيادة عن احتياجك بـ '+(capacity-need)+' جيجا':'بتغطي احتياجك بالضبط'}</div></div>
        <button type="button" data-net-use>اعرض الترشيح</button>`;
    }
    function advice(){
      el('Advice').hidden=!extra||!plan;
      if(extra&&plan){
        const current=plans[+el('Monthly').value], r=+el('MonthlyRate').value;
        const [,cost,gb]=data[extra], need=current.gb+gb;
        const upgrade=cheapest(r,need,current.speed,current.speed,false);
        const saving=upgrade && current.prices[r]+cost-upgrade.cost;
        let note='مفيش باقة أساسية بنفس السرعة تغطّي '+need+' جيجا.';
        if(upgrade) note=saving>0
          ? `جرّب <b>${title(upgrade.p)}</b> بنفس السرعة. هتوفّر <b>${money(saving)} شهريًا</b> لو بتشحن مرة واحدة كل شهر.`
          : 'مفيش ترقية أوفر بنفس السرعة تغطّي '+need+' جيجا. خليك على الإضافة لو محتاجها.';
        el('Saving').innerHTML=`<small>لو باقتك ${title(current)} · ${rates[r]}</small><div>${note}</div>`;
      }
      el('GameNote').textContent=game?'لو بتشحن للألعاب كل شهر، راجع استخدامك في My WE. إضافة الألعاب مش بديل مباشر لجيجات التصفح.':'باقات الألعاب منفصلة عن سعة التصفح.';
      root.querySelectorAll('[data-net-extra]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.index===(b.dataset.netExtra==='Data'?extra:game))));
    }
    function compare(){
      const delta=other.prices[rate]-plan.prices[rate];
      const cap=other.gb-plan.gb, speed=other.speed-plan.speed;
      const diff=(v,label,unit)=>!v?'نفس '+label:label+' '+(v>0?'أعلى':'أقل')+' بـ '+Math.abs(v)+' '+unit;
      el('Diff').innerHTML=`<table><thead><tr><th>الباقة</th><th>${plan.name} ${plan.gb}</th><th>${other.name} ${other.gb}</th></tr></thead>
        <tbody><tr><th>السعة (جيجا)</th><td>${plan.gb}</td><td>${other.gb}</td></tr>
        <tr><th>السرعة (ميجا)</th><td>${plan.speed}</td><td>${other.speed}</td></tr>
        <tr><th>جنيه لكل جيجا</th><td>${(plan.prices[rate]/100/plan.gb).toFixed(2)}</td><td>${(other.prices[rate]/100/other.gb).toFixed(2)}</td></tr>
        <tr><th>السعر (جنيه)</th><td>${(plan.prices[rate]/100).toFixed(2)}</td><td>${(other.prices[rate]/100).toFixed(2)}</td></tr></tbody></table>
        <div class="net-delta"><b>${title(other)} ${delta?(delta>0?'أغلى':'أوفر')+' بـ '+money(Math.abs(delta)):'بنفس السعر'}</b>
        <div>${diff(cap,'السعة','جيجا')}، ${diff(speed,'السرعة','ميجابت/ث')}.</div></div>`;
    }
    function draw(reveal=false){
      const [pub,first,second]=plan.prices;
      el('Summary').innerHTML=`<span>${rate?'دعم الشركة · '+(rate===1?'الخط الأول':'الخط الثاني'):'سعر الجمهور'} </span>
        <h2>${title(plan)} <small>· ${plan.speed} ميجا</small></h2>
        <strong>${money(plan.prices[rate])}</strong>
        <div>${rate?'وفّرت '+money(pub-plan.prices[rate])+' عن الجمهور':'شامل ضريبة القيمة المضافة'}</div>`;
      el('Monthly').value=plans.indexOf(plan);
      el('MonthlyRate').value=rate;
      el('Current').value=plans.indexOf(plan);
      root.querySelectorAll('.net-for').forEach(s=>s.textContent=rates[rate]);
      el('Support').innerHTML=`<p>الشركة بتدعم خطين للموظف. الخصم 25٪ لكل خط، ومعاه 100 جنيه إضافية للخط الأول فقط. مش شرط يكون الخط الثاني باسم الموظف.</p>
        <b>تفصيل ${title(plan)}</b>${priceRow('سعر الجمهور',money(pub))}${priceRow('فرق سعر الجمهور والخط الثاني',money(pub-second))}
        ${priceRow('سعر الخط الثاني',money(second))}${priceRow('سعر الخط الأول',money(first))}
        <p>الخصم الأساسي محسوب على السعر قبل الضريبة. القيم المعروضة حسب آخر تحديث للباقة.</p>`;
      const expanded=new Set([...el('Plans').querySelectorAll('details[open]')].map(d=>+d.dataset.speed));
      if(!el('Plans').children.length)expanded.add(plans[0]?.speed);
      if(reveal)expanded.add(plan.speed);
      el('Plans').innerHTML=tiers.filter(([,speed])=>plans.some(p=>p.speed===speed)).map(([name,speed])=>`<details class="net-tier" data-speed="${speed}" ${expanded.has(speed)?'open':''}>
        <summary><b>${uiIcon('wifi')} ${name}</b><span>${speed} ميجابت/ث</span></summary>
        <div class="net-head"><span>جيجا</span>${rates.map((t,i)=>`<span class="${rate===i?'net-active':''}">${t}</span>`).join('')}</div>
        ${plans.map((p,i)=>p.speed!==speed?'':`<button type="button" data-net-plan="${i}" aria-pressed="${p===plan}" aria-label="${title(p)}، ${rates[rate]} ${p.prices[rate]/100} جنيه">
          <span><i></i>${p.gb}</span>${p.prices.map((v,k)=>`<bdi class="${rate===k?'net-active':''}">${(v/100).toFixed(2)}</bdi>`).join('')}</button>`).join('')}
        </details>`).join('');
      el('Compare').innerHTML=plans.map((p,i)=>p===plan?'':`<option value="${i}" ${other===p?'selected':''}>${title(p)} · ${p.speed} ميجا</option>`).join('');
      if(plans.length>1)compare();else el('Compare').closest('section').hidden=true;
      advice();finder();
    }
    function choose(p){
      el('Hero').hidden=false;
      if(p===other) other=plan;
      plan=p;
    }
    WeGold.bind(root);
    const paths={home:'#/telecom',mobile:'#/telecom/gold',business:'#/telecom/business'};
    function tab(active){
      el('Home').hidden=active!=='home';
      el('Mobile').hidden=active!=='mobile';
      el('Business').hidden=active!=='business';
      root.querySelectorAll('[data-net-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.netTab===active)));
    }
    tab(Object.keys(paths).find(k=>paths[k]===location.hash)||'home');
    root.querySelector('.net-unit').onclick=e=>{
      const b=e.target.closest('button');if(!b || b.closest('#netMobile'))return;
      const d=b.dataset;
      if(b.closest('.net-switch') && b.getAttribute('aria-pressed')==='true')return;
      if(b.closest('.net-switch')) b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      if(d.netExtra){
        const index=+d.index;
        if(d.netExtra==='Data')extra=extra===index?0:index;
        else game=game===index?0:index;
        advice();return;
      }
      if(d.netUse!=null && best){
        extra=best.index;choose(best.p);draw(true);
        jump(extra?'Extras':'Hero');return;
      }
      if(d.netJump){
        jump(d.netJump);return;
      }
      if(d.netTab){
        tab(d.netTab);
        history.replaceState(history.state,'',paths[d.netTab]);
        return;
      }
      if(d.wb){
        el('Business').querySelectorAll('[data-wb-list]').forEach(list=>list.hidden=list.dataset.wbList!==d.wb);
        return;
      }
      if(d.netRate!=null) rate=+d.netRate;
      if(d.netPlan!=null)choose(plans[+d.netPlan]);
      draw();
      if(d.netPlan!=null)jump('Hero');
    };
    if(!plans.length){
      el('Plans').textContent='لا توجد باقات أساسية منشورة.';
      root.querySelectorAll('.net-layout,.net-group,.net-guide,.net-shortcuts,#netExtras .net-tit button').forEach(x=>x.hidden=true);
      return;
    }
    el('Compare').onchange=e=>{other=plans[+e.target.value];compare();};
    el('Line0').onchange=el('Line1').onchange=pair;
    pair();
    function jump(id){
      const panel=el(id).closest(id==='Line0'?'details':'section');
      if(id==='Line0'){
        el(id).closest('details').open=true;
      }
      panel.tabIndex=-1;
      panel.focus({preventScroll:true});
      panel.scrollIntoView({block:'start'});
    }
    el('Current').onchange=e=>{choose(plans[+e.target.value]);draw(true);};
    el('Monthly').onchange=el('MonthlyRate').onchange=advice;
    el('Need').oninput=finder;
    el('Min').onchange=el('Max').onchange=el('Include').onchange=finder;
    draw();
  }
  return {view,bind};
})();
