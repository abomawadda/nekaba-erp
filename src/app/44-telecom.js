// أسعار نشرة الإنترنت المنزلي للموظفين، بالقروش شاملة الضريبة.
// [السعة، الجمهور، الخط الأول، الخط الثاني]. لا نشتق أسعار البيع من نسبة الخصم.
const Telecom = (() => {
  const tiers = [
    ['سوبر',30,[
      [150,29640,13140,23140],[200,37620,19370,29370],[250,45030,25155,35155],
      [300,52440,30940,40940],[400,66120,41620,51620],[500,75240,48740,58740],
      [750,105450,72325,82325],[1500,188100,136850,146850]]],
    ['ميجا',70,[
      [150,50160,29160,39160],[250,67260,42510,52510],[500,102600,70100,80100],
      [750,133950,94575,104575],[1500,228000,168000,178000]]],
    ['ألترا',100,[
      [150,72960,46960,56960],[250,89490,59865,69865],[500,131100,92350,102350],[750,162450,116825,126825]]],
    ['ماكس',200,[[1500,267900,199150,209150]]]
  ];
  const plans = tiers.flatMap(([name,speed,rows]) => rows.map(([gb,...prices])=>({name,speed,gb,prices})));
  const data = [[0,0],[20,6840],[50,13680],[100,21660],[400,57000],[2000,228000]]
    .map(([gb,cost])=>[gb ? gb+' جيجا' : 'بدون إضافة',cost,gb]);
  const games = [['بدون إضافة',0],['PS 150 GB',13680],['PS 300 GB',27360],['Game On',4560]];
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
  function view(){
    return `<div class="net-unit">
      <div class="net-switch" aria-label="نوع الخدمة">
        <button type="button" data-net-tab="home" aria-pressed="true">${uiIcon('wifi')} الإنترنت المنزلي</button>
        <button type="button" data-net-tab="mobile" aria-pressed="false"><bdi dir="ltr">WE Gold</bdi> الموبايل</button>
      </div>
      ${WeGold.view()}
      <div id="netHome">
        <div class="net-switch net-group" aria-label="عرض الأسعار">
          ${['الخط الأول','الخط الثاني','الجمهور'].map((t,i)=>`<button type="button" data-net-rate="${[1,2,0][i]}" aria-pressed="${!i}">${t}</button>`).join('')}
        </div>
        <div class="net-hero"><div id="netSummary" aria-live="polite"></div>${illustration}</div>
        <div class="net-links"><button type="button" data-net-jump="Compare">قارن الباقات ‹</button><button type="button" data-net-jump="Data">احسب الإضافات ‹</button></div>
        <details class="net-help"><summary>إزاي بيتحسب دعم الشركة؟</summary><div id="netSupport"></div></details>
        <details class="net-pair"><summary>احسب دعم الخطين معًا</summary>
          <div class="net-panel"><p>اختار باقة لكل خط. الحساب للباقات الأساسية فقط، وخصم الـ 100 جنيه بيتحسب مرة واحدة للخط الأول.</p>
            ${['الخط الأول','الخط الثاني'].map((label,i)=>`<label>${label}<select id="netLine${i}">${options(plans.map(p=>title(p)+' · '+p.speed+' ميجا'),0)}</select></label>`).join('')}
            <div id="netPair" aria-live="polite"></div>
          </div>
        </details>
        <div class="net-layout">
          <section class="net-panel">
            <h3>اختار باقتك</h3><p>السرعة بالميجابت في الثانية، والسعة بالجيجابايت.</p>
            <div class="net-switch net-speeds" aria-label="السرعة">
              ${tiers.map(([n,v],i)=>`<button type="button" data-net-speed="${v}" aria-pressed="${!i}">${n}<b>${v}</b></button>`).join('')}
            </div>
            <div id="netPlans"></div>
            <details class="net-info"><summary>أزوّد السرعة ولا السعة؟</summary>
              <p><b>لو الباقة بتخلص بدري،</b> اختار سعة أكبر بنفس السرعة. سوبر 300 فيها ضعف سعة سوبر 150 بنفس سرعة 30.</p>
              <p><b>لو أكتر من جهاز بيستخدم الإنترنت في نفس الوقت،</b> قارن سرعة أعلى بنفس السعة. ميجا 150 سرعتها 70 بدل 30، لكن عدد الجيجابايت ثابت. السرعة الفعلية بتعتمد على قدرة الخط والشبكة.</p>
            </details>
          </section>
          <div>
            <section class="net-panel"><h3>قارن باقتين</h3><p>قارن اختيارك بباقة تانية بنفس نوع الخط.</p>
              <select id="netCompare" aria-label="الباقة الثانية للمقارنة"></select>
              <div id="netDiff" aria-live="polite"></div>
            </section>
            <section class="net-panel"><h3>احسب التكلفة مع الإضافات</h3>
              <div id="netBase"></div>
              ${[['netData','باقات إضافية',data],['netGames','باقات الألعاب',games]].map(([id,name,items])=>`<label>${name}<select id="${id}">${options(items.map(([label,c])=>'\u2068'+label+'\u2069'+(c?' — '+(c/100).toFixed(2)+' جنيه':'')),0)}</select></label>`).join('')}
              <div id="netTotal" aria-live="polite"></div>
              <p>الإضافات بسعرها المنشور. الحاسبة للمقارنة فقط ومش بتفعّل أي اشتراك.</p>
            </section>
          </div>
        </div>
        <div class="net-panel net-source"><b>دعم الموظفين</b><a dir="ltr" href="tel:142">142</a><a dir="ltr" href="mailto:employee.support@te.eg">employee.support@te.eg</a></div>
        <p class="net-foot">المصدر هو نشرة باقات الإنترنت المنزلي للموظفين من المركز الإعلامي للجنة النقابية بالدقهلية. الأسعار بالجنيه وشاملة ضريبة القيمة المضافة. راجع الدعم للتأكد من سريان العرض قبل الاشتراك.</p>
      </div>
    </div>`;
  }
  function bind(root){
    const el = id => root.querySelector('#net'+id);
    let plan=plans[0], rate=1, other=plans[8];
    function pair(){
      const a=plans[el('Line0').selectedIndex], b=plans[el('Line1').selectedIndex];
      const sum=a.prices[1]+b.prices[2], retail=a.prices[0]+b.prices[0];
      el('Pair').innerHTML=priceRow('الخط الأول',money(a.prices[1]))+priceRow('الخط الثاني',money(b.prices[2]))+
        priceRow('إجمالي سعر الجمهور',money(retail))+`<div class="net-total">${priceRow('هتدفع للخطين',money(sum))}${priceRow('إجمالي التوفير',money(retail-sum))}</div>`;
    }
    function total(){
      const [,cost,gb]=data[el('Data').selectedIndex];
      const base=plan.prices[rate], extra=cost+games[el('Games').selectedIndex][1];
      // قارن فقط السعة العامة لنفس السرعة. تكلفة الألعاب ثابتة في الاختيارين.
      const alternative=gb && plans.find(p=>p.speed===plan.speed && p.gb>=plan.gb+gb && p.prices[rate]<base+cost);
      el('Base').innerHTML=priceRow(title(plan),money(base));
      el('Total').innerHTML=(extra?priceRow('الإضافات',money(extra)):'')+`<div class="net-total">${priceRow('الإجمالي شامل الضريبة',money(base+extra))}</div>`;
      if(alternative) el('Total').innerHTML+=`<aside class="net-tip"><b>ممكن توفّر ${money(base+cost-alternative.prices[rate])}</b>
        <div>باقة ${title(alternative)} بنفس السرعة بسعر ${money(alternative.prices[rate])} بدل ${plan.gb+gb} جيجا مع الإضافة بسعر ${money(base+cost)}.</div>
        <small>المقارنة قبل إضافات الألعاب. اتأكد من مدة صلاحية الإضافة قبل الاختيار.</small></aside>`;
    }
    function compare(){
      const delta=other.prices[rate]-plan.prices[rate];
      const cap=other.gb-plan.gb, speed=other.speed-plan.speed;
      const diff=(v,label,unit)=>!v?'نفس '+label:label+' '+(v>0?'أعلى':'أقل')+' بـ '+Math.abs(v)+' '+unit;
      el('Diff').innerHTML=`<table><thead><tr><th>الباقة</th><th>${plan.name} ${plan.gb}</th><th>${other.name} ${other.gb}</th></tr></thead>
        <tbody><tr><th>السعة (جيجا)</th><td>${plan.gb}</td><td>${other.gb}</td></tr>
        <tr><th>السرعة (ميجا)</th><td>${plan.speed}</td><td>${other.speed}</td></tr>
        <tr><th>السعر (جنيه)</th><td>${(plan.prices[rate]/100).toFixed(2)}</td><td>${(other.prices[rate]/100).toFixed(2)}</td></tr></tbody></table>
        <div class="net-delta"><b>${title(other)} ${delta?(delta>0?'أغلى':'أوفر')+' بـ '+money(Math.abs(delta)):'بنفس السعر'}</b>
        <div>${diff(cap,'السعة','جيجا')}، ${diff(speed,'السرعة','ميجابت/ث')}.</div></div>`;
    }
    function draw(){
      const [pub,first,second]=plan.prices, price=plan.prices[rate];
      el('Summary').innerHTML=`<span>${rate?'دعم الشركة · '+(rate===1?'الخط الأول':'الخط الثاني'):'سعر الجمهور'} </span>
        <h2>${title(plan)} <small>· ${plan.speed} ميجا</small></h2>
        <strong>${money(price)}</strong>
        <div>${rate?'وفّرت '+money(pub-price)+' عن الجمهور':'شامل ضريبة القيمة المضافة'}</div>`;
      el('Support').innerHTML=`<p>الشركة بتدعم خطين للموظف. الخصم 25٪ لكل خط، ومعاه 100 جنيه إضافية للخط الأول فقط. مش شرط يكون الخط الثاني باسم الموظف.</p>
        <b>تفصيل ${title(plan)}</b>${priceRow('سعر الجمهور',money(pub))}${priceRow('قيمة خصم الـ 25٪',money(pub-second))}
        ${priceRow('سعر الخط الثاني',money(second))}${priceRow('الخط الأول بعد خصم 100 جنيه',money(first))}
        <p>أسعار النشرة تتوافق حسابيًا مع خصم 25٪ من السعر قبل ضريبة 14٪، ثم طرح الخصم من السعر الشامل للضريبة. بنعرض الأسعار كما وردت في الجدول.</p>`;
      el('Plans').innerHTML=`<div class="net-row net-head"><span>السعة</span><span>${rate?'الجمهور':'السرعة'}</span><span>${['السعر','الخط الأول','الخط الثاني'][rate]}</span></div>`+
        plans.map((p,i)=>p.speed!==plan.speed?'':`<button type="button" data-net-plan="${i}" aria-pressed="${p===plan}">
          <span><i></i>${p.gb} جيجا</span><span>${rate?(p.prices[0]/100).toFixed(2):p.speed+' ميجا'}</span><b>${(p.prices[rate]/100).toFixed(2)}</b></button>`).join('')+
          '<p>كل الأسعار بالجنيه وشاملة الضريبة.</p>';
      el('Compare').innerHTML=plans.map((p,i)=>p===plan?'':`<option value="${i}" ${other===p?'selected':''}>${title(p)} · ${p.speed} ميجا</option>`).join('');
      compare();total();
    }
    function choose(p){
      if(p===other) other=plan;
      plan=p;
    }
    WeGold.bind(root);
    function tab(gold){
      el('Home').hidden=gold;
      el('Mobile').hidden=!gold;
      root.querySelectorAll('[data-net-tab]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.netTab==='mobile')===gold)));
    }
    tab(location.hash==='#/telecom/gold');
    root.querySelector('.net-unit').onclick=e=>{
      const b=e.target.closest('button');if(!b || b.closest('#netMobile'))return;
      const d=b.dataset;
      if(b.getAttribute('aria-pressed')==='true')return;
      if(b.closest('.net-switch')) b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      if(d.netJump){
        const panel=el(d.netJump).closest('section');
        panel.tabIndex=-1;
        panel.focus({preventScroll:true});
        panel.scrollIntoView({block:'start'});
        return;
      }
      if(d.netTab){
        const gold=d.netTab==='mobile';
        tab(gold);
        history.replaceState(history.state,'',gold?'#/telecom/gold':'#/telecom');
        return;
      }
      if(d.netRate!=null) rate=+d.netRate;
      if(d.netSpeed){
        const group=plans.filter(p=>p.speed===+d.netSpeed);
        choose(group.find(p=>p.gb>=plan.gb)||group[group.length-1]);
      }
      if(d.netPlan!=null)choose(plans[+d.netPlan]);
      draw();
      if(d.netPlan!=null)el('Plans').querySelector('[aria-pressed=true]').focus({preventScroll:true});
    };
    el('Compare').onchange=e=>{other=plans[+e.target.value];compare();};
    el('Line0').onchange=el('Line1').onchange=pair;
    pair();
    el('Data').onchange=el('Games').onchange=total;
    draw();
  }
  return {view,bind};
})();
