// WE Gold — أسعار النشرة المعدّلة بالجنيه. اسم الباقة ليس إجمالي الفاتورة.
const WeGold = (() => {
  const tiers=[600,890,1200,1500,2300];
  let staffPlans=[],publicPlans=[];
  const benefits = {
    300: {family:1,air:150,international:0,roaming:1,finance:5000},
    600: {family:2,air:150,international:25,roaming:1.5,finance:10000},
    890: {family:3,air:150,international:35,roaming:1.5,finance:15000,iphone:30000},
    1200:{family:4,air:250,international:45,roaming:2,finance:25000,iphone:40000},
    1500:{family:5,air:250,international:60,roaming:4,finance:25000,iphone:60000,flight:'4 دقائق مرتين'},
    2300:{family:6,air:650,international:75,roaming:6,finance:25000,iphone:80000,flight:'6 دقائق 3 مرات'}
  };
  const pounds = n => Number.isInteger(n)?String(n):n.toFixed(2);
  const grossText = p => p.gross==null?'غير متاح':p.gross;
  function breakdown(p){
    const {tier,fee,net,gross,employee}=p;
    const item=(name,v)=>`<div class="net-row"><span>${name}</span><b>${pounds(v)} جنيه</b></div>`;
    const base=item('اشتراك الفئة',tier)+(fee?item('ترقية الإنترنت المنزلي',fee):'')+item('الإجمالي قبل الضريبة',net);
    if(gross==null)return base+'<p>مفيش سعر مقابل في نشرة الموظفين للفئة دي، فالسعر الشامل للضريبة غير متاح.</p>';
    const half=net/2, calculated=employee+half;
    return base+item('سعر الجمهور شامل الضريبة',gross)+item('خصم 50٪ من السعر قبل الضريبة',half)+
      item('سعر الموظف شامل الضريبة',employee)+
      `<div class="net-delta">سعر الموظف + نصف السعر قبل الضريبة
      <bdi dir="ltr">${employee} + ${pounds(half)} = ${pounds(calculated)}</bdi></div>`+
      (calculated!==gross?`<p>الحساب يختلف عن النشرة بمقدار ${pounds(Math.abs(calculated-gross))} جنيه. اعتمدنا سعر النشرة في العرض والمقارنة.</p>`:'')+
      '<p>العميل بيتحمّل الضريبة كاملة. الخصم لا يشمل الباقات الإضافية.</p>';
  }
  function official(tier,voucher){
    const b=benefits[tier];
    const fact=(t,v)=>`<div><small>${t}</small><b>${v}</b></div>`;
    return `<div class="wg-facts">
      ${fact('خطوط العيلة',b.family)}${fact('دقائق دولية شهريًا',b.international||'—')}
      ${fact('تجوال أسبوعي',b.roaming+' جيجا')}${fact('بديل المنزلي',tier===300?'خصم 50٪ على WE Air 150':'WE Air '+b.air)}
      ${fact('المشاهدة',tier>=1200?'TOD HD':'TOD Mobile')}${fact('شامل من فيزيتا',tier>=890?'عائلي':'فردي')}
    </div>
    <details><summary>العيلة واستهلاك الدقائق والإنترنت</summary>
      <p>خطوط العيلة لمشاركة الدقائق ونت الموبايل داخل الباقة. عددها مختلف عن حدّ 5 خطوط المستفيدة من كود خصم الموظف.</p>
      <ul><li>10,000 دقيقة داخل المجموعة. الفرد الإضافي بـ10 جنيه شهريًا حسب الشروط. إدارة الحدود من My WE أو <bdi dir="ltr">*800#</bdi> أو 500.</li>
      <li>الرسالة بدقيقة. بعد نفاد نت الموبايل، كل ميجابايت بدقيقة، وبعد نفاد الاثنين يمكن استخدام 20 ميجابايت من المنزلي لكل ميجابايت موبايل. المتبقي من جيجابايت الموبايل يترحّل للشهر التالي.</li>
      <li>بعد الاستهلاك، الدقيقة أو الرسالة بـ14 قرش. للإنترنت باقات Nitro أو 5 جنيه لكل 200 ميجابايت.</li></ul>
    </details>
    <details><summary>الإنترنت المنزلي وWE Air والأرضي</summary>
      <p>أقل سعة معروضة في فئة ${tier} هو سوبر ${publicPlans.find(p=>p.tier===tier)?.home} جيجا. تختار المنزلي أو WE Air فقط. التحويل في الفرع بعد سداد المستحقات وأقساط الراوتر، وتُطبق رسوم الشريحة والتشغيل. سعة WE Air لا تُشارك مع العيلة.</p>
      <p>الخط الأرضي اختياري. ${tier>=1200?'الفئة تشمل WE Ardy 20، ويمكن الانتقال إلى WE Ardy 35 مقابل 15 جنيه إضافية شهريًا.':'باقات WE Ardy 20 و35 و65 متاحة برسوم إضافية.'}</p>
    </details>
    <details><summary>القسيمة السنوية وتقسيط الأجهزة</summary>
      <p>${voucher?`قيمة القسيمة السنوية ${voucher} جنيه. أول قسيمة بعد 12 شهر وسداد 12 فاتورة كاملة غير جزئية، وبدون فواتير مستحقة. صالحة سنة لمنتج واحد من الأجهزة أو الإكسسوارات في فروع بي تك، ولا تُستخدم للفاتورة أو التجديد أو شراء خط.`:'القسيمة السنوية تبدأ من فئة 600.'}</p>
      <p>حد تقسيط الموبايل ${b.finance} جنيه${b.iphone?'، ولـ iPhone 17 حتى '+b.iphone+' جنيه بمقدم 20٪':''}. التقسيط حتى 12 شهرًا بدون فوائد. للعملاء الجدد بالفئة دي يبدأ بعد ${tier>=890?6:12} شهور بشرط عدم وجود مستحقات، وتطبق شروط الأهلية.</p>
    </details>
    <details><summary>تفعيل TOD وشامل من فيزيتا</summary>
      <p>لـ TOD ابعت رقم 5 في رسالة إلى 111 وافتح رابط التسجيل برقم WE Gold. ${tier===300?'الهدية متاحة 3 مرات فقط لفئة 300.':'الاشتراك هدية شهرية.'}</p>
      <p>لتفعيل شامل لمدة سنة، ابعت رقم 1 إلى 111 وسجّل في تطبيق فيزيتا برقم WE Gold. للدعم 16676.</p>
    </details>
    <details><summary>السفر والتجوال والمكافآت</summary>
      <p>باقتان للتجوال سنويًا، كل واحدة ${b.roaming} جيجا لمدة أسبوع من التفعيل عبر My WE أو <bdi dir="ltr">*800#</bdi> أو 500. راجع الدول المشمولة قبل السفر. ${b.international?'الدقائق الدولية لا تُرحّل للشهر التالي.':''} ${b.flight?'خدمة WE Flight على الرحلات المدعومة تمنحك '+b.flight+' في السنة.':''}</p>
      <p>مقابل كل جنيه مسدد باستثناء الضرائب والأقساط، تحصل على ${tier>=1500?'نقطتين':'نقطة واحدة'} من WE Bonus. كل 100 نقطة تساوي 5 جنيه. يشمل النظام ${tier>=1200?60:20} دقيقة شهريًا لدليل 140.</p>
    </details>
    <details><summary>التعاقد والفاتورة وتغيير الفئة</summary>
      <p>الاشتراك أو التحويل من الفرع حسب مستندات القدرة على الدفع. سعر الخط 81.23 جنيه. الفاتورة تصدر يوم 1 أو 16 حسب الدورة، والنزول لفئة أقل بعد 6 شهور وقد يصل الانتظار إلى 12 شهرًا حسب الفئة أو الرقم المميز.</p>
    </details>`;
  }
  const label = p => `<bdi dir="ltr">WE Gold ${p.tier}</bdi>`;
  function configure(rows){
    publicPlans=rows.map(({tier,gb:home,mobile,minutes,voucher,net,retail,staff})=>
      ({tier,home,mobile,minutes,voucher,net,fee:net-tier,gross:retail||undefined,employee:staff||undefined}));
    staffPlans=publicPlans.filter(p=>p.employee).map(p=>({...p,before:p.gross,after:p.employee}));
  }
  function view(promos=''){
    if(!publicPlans.length)return `<div id="netMobile" hidden>${promos}<div class="card">لا توجد باقات منشورة حاليًا.</div></div>`;
    return `<div id="netMobile" class="wg" hidden>${promos}
      <div class="net-switch wg-mode" role="group" aria-label="نوع عرض جولد">
        <button type="button" data-wg-mode="staff" aria-pressed="true">عرض الموظفين</button>
        <button type="button" data-wg-mode="public" aria-pressed="false">باقات الجمهور</button>
      </div>
      <section class="wg-hero">
        <div class="wg-brand"><bdi dir="ltr">WE <b>GOLD</b></bdi><span id="wgBadge">خصم حتى 50٪ مدى الحياة</span></div>
        <div id="wgQuote" aria-live="polite"></div>
      </section>
      <div class="wg-intro wg-staff">لموظفي الشركة والعاملين بنظام التعهيد، حتى <b>5 خطوط</b> للأقارب والأصدقاء.</div>
      <div id="wgTaxNote" class="wg-intro wg-public"></div>
      <div class="net-links"><button type="button" data-wg-go="Compare">قارن الباقات ‹</button><button type="button" data-wg-go="Official">المزايا والتفعيل ‹</button><button class="wg-staff" type="button" data-wg-go="Steps">الاشتراك ‹</button></div>
      <div class="net-layout">
        <div>
          <section class="net-panel">
            <h3>اختار نظامك</h3>
            <div class="wg-levels" role="group" aria-label="فئة WE Gold"><button type="button" class="wg-public" data-wg-tier="300">300</button>${tiers.map(t=>`<button type="button" data-wg-tier="${t}">${t}</button>`).join('')}</div>
            <div id="wgPerks"></div>
            <h3>سعة الإنترنت المنزلي</h3>
            <div class="wg-grid wg-head wg-staff"><span>جيجا</span><span>الجمهور</span><span>الموظف</span></div>
            <div class="wg-grid wg-head wg-public"><span>جيجا</span><span>قبل الضريبة</span><span>شامل الضريبة</span></div>
            <div id="wgRows"></div>
            <p class="wg-staff">السعران بالجنيه وشاملان للضريبة حسب نشرة الموظفين.</p>
            <details><summary>إزاي اتحسب السعر والخصم؟</summary>
              <div id="wgSaving"></div>
            </details>
          </section>
          <section class="net-panel">
            <h3>قارن باختيارك الحالي</h3>
            <label>الباقة التانية<select id="wgCompare"></select></label>
            <div id="wgDiff" aria-live="polite"></div>
          </section>
        </div>
        <div class="wg-guide">
          <section class="net-panel wg-faq wg-official">
            <h3 id="wgOfficial">مزايا الفئة من WE</h3>
            <p class="wg-staff">دي مزايا النظام العام. اتأكد من انطباقها على عرض الموظفين عند التعاقد.</p>
            <div id="wgFacts"></div>
            <a href="https://te.eg/web/guest/personal/mobile/we-gold" target="_blank" rel="noopener noreferrer">التفاصيل والشروط على موقع WE</a>
          </section>
          <section class="net-panel wg-staff">
            <h3 id="wgSteps">طريقة الاشتراك</h3>
            <ol>
              <li>صاحب الخط يتعاقد أولًا على <bdi dir="ltr">WE Gold 600</bdi> حسب تعليمات العرض. لو اخترت فئة أعلى، اتأكد من خطوات التحويل قبل التعاقد.</li>
              <li>الموظف يطلب الكود من رقم الموبايل الخاص به اللي بيبدأ بـ <bdi>015</bdi> للحصول على كود خصم واحد لحد 5 خطوط.
                <code dir="ltr">*1555#</code></li>
              <li>بعد التعاقد، صاحب الخط يطلب الصيغة دي من رقم الموبايل المتعاقد عليه، ويستبدل «كود الخصم» بالأرقام اللي وصلته.
                <code dir="ltr">*0505*<bdi dir="rtl">كود الخصم</bdi>#</code></li>
              <li>حسب النشرة، الخصم بيتطبّق مباشرة على الباقة المختارة.</li>
            </ol>
            <p>ما تدخلش كودك هنا. التطبيق للمقارنة والشرح فقط.</p>
          </section>
          <section class="net-panel wg-faq wg-staff">
            <details><summary>شروط الخطوط والفاتورة</summary>
              <ul><li>مش لازم الخطوط تكون باسم الموظف. ممكن تمنح الخصم لأفراد العيلة أو الأصدقاء.</li>
              <li>لا يمكن الجمع مع دعم الشركة على نفس خط الموبايل أو الأرضي.</li>
              <li>الفاتورة مش بتتخصم من مرتب الموظف، سواء لخطه أو لخطوط المستفيدين.</li>
              <li>النظام دفع مؤجل، ومهلة السداد تصل إلى 20 يوم من تاريخ إصدار الفاتورة.</li></ul>
            </details>
            <p>نشرة الموظفين بتذكر قسيمة شهرية، بينما موقع WE بيحدّد قسيمة سنوية للنظام العام. اتأكد من دورية قسيمة عرض الموظفين قبل التعاقد.</p>
          </section>
          <p class="net-foot wg-staff">المصدر نشرة اللجنة النقابية وجدول أسعار WE Gold بعد التعديل. اتأكد من سريان العرض وشروطه مع الشركة قبل التعاقد.</p>
        </div>
      </div>
    </div>`;
  }
  function bind(root){
    const el = id=>root.querySelector('#wg'+id);
    if(!publicPlans.length)return;
    let plans=staffPlans.length?staffPlans:publicPlans, retail=!staffPlans.length;
    if(retail){
      root.querySelector('#netMobile').classList.add('wg-retail');
      root.querySelector('.wg-mode').hidden=true;
    }
    let plan=plans[0], other=plans[5]||plans[1]||plan;
    const saved = {staff:[plan,other], public:[publicPlans[0],publicPlans[5]||publicPlans[1]||publicPlans[0]]};
    function compare(){
      const inclusive=retail && plan.gross!=null && other.gross!=null;
      const key=retail?(inclusive?'gross':'net'):'after';
      const basis=retail?(inclusive?'شامل الضريبة':'قبل الضريبة'):'بعد خصم الموظف';
      const diff=other[key]-plan[key];
      const row=(name,k)=>`<tr><th>${name}</th><td>${k==='gross'?grossText(plan):plan[k]??benefits[plan.tier][k]}</td><td>${k==='gross'?grossText(other):other[k]??benefits[other.tier][k]}</td></tr>`;
      el('Diff').innerHTML=`<table><thead><tr><th>الفئة</th><th>${plan.tier}</th><th>${other.tier}</th></tr></thead><tbody>
        ${row('منزلي (جيجا)','home')}${row('موبايل (جيجا)','mobile')}${row('دقائق','minutes')}${row('قسيمة (جنيه)','voucher')}${row('خطوط العيلة','family')}${row('دولي (دقيقة)','international')}${row('تجوال (جيجا)','roaming')}${retail?row('قبل الضريبة','net')+row('شامل الضريبة','gross'):row('الجمهور','before')+row('الموظف','after')}</tbody></table>
        <div class="net-delta">الاختيار التاني <b>${diff?(diff>0?'أغلى':'أوفر')+' بـ '+Math.abs(diff)+' جنيه':'بنفس السعر'}</b> ${basis}.</div>`;
    }
    function draw(next){
      if(!next)return;
      root.querySelectorAll('[data-wg-tier]').forEach(b=>b.hidden=!plans.some(p=>p.tier===+b.dataset.wgTier));
      if(next===other)other=plan;
      plan=next;
      const {tier,home,mobile,minutes,voucher,before,after}=plan;
      const savings=retail?0:before-after;
      el('Official').textContent='مزايا WE Gold '+tier+' من الشركة';
      el('Facts').innerHTML=official(tier,voucher);
      const pub=retail?plan:publicPlans.find(p=>p.tier===tier && p.home===home);
      const inclusive=pub.gross!=null;
      el('Badge').textContent=retail?(inclusive?'الجمهور · شامل الضريبة':'الجمهور · قبل الضريبة'):'خصم حتى 50٪ مدى الحياة';
      el('TaxNote').textContent=inclusive?'السعر قبل الضريبة من WE، والشامل من نشرة الموظفين لنفس الفئة والسعة.':'أسعار فئة 300 قبل الضريبة فقط لعدم وجودها في نشرة الموظفين.';
      const price=retail?(pub.gross??pub.net):after;
      const detail=retail?(inclusive?`قبل الضريبة ${pub.net} جنيه`:`فرق الترقية ${pub.fee} جنيه`):`وفّرت ${savings} جنيه`;
      el('Quote').innerHTML=`<div>${label(plan)} · ${home} جيجا منزلي</div>
        <div class="wg-cost"><strong>${price} <small>${retail?'جنيه شهريًا':'جنيه'}</small></strong>${retail?'':`<del>${before} جنيه</del>`}<span>${detail}</span></div>`;
      root.querySelectorAll('[data-wg-tier]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.wgTier===tier)));
      el('Perks').innerHTML=[['phone',mobile,'جيجا موبايل'],['call',minutes,'دقيقة أو رسالة'],['gift',voucher||'—',retail?'قسيمة سنوية':'جنيه قسيمة']].map(([icon,n,t])=>`<div>${uiIcon(icon)}<b>${n}</b><small>${t}</small></div>`).join('');
      el('Rows').innerHTML=plans.map((p,i)=>{
        if(p.tier!==tier)return '';
        const prices=retail?`قبل الضريبة ${p.net} جنيه، شامل الضريبة ${grossText(p)}`:`الموظف ${p.after} جنيه بدل ${p.before}`;
        return `<button type="button" class="wg-grid" data-wg-plan="${i}" aria-pressed="${p===plan}" aria-label="${p.home} جيجا منزلي، ${prices}"><span><i></i>${p.home}</span><span>${retail?p.net:p.before}</span><b>${retail?grossText(p):p.after}</b></button>`;
      }).join('');
      el('Saving').innerHTML=breakdown(pub);
      el('Compare').innerHTML=plans.map((p,i)=>p===plan?'':`<option value="${i}" ${p===other?'selected':''}>فئة ${p.tier} · ${p.home} جيجا منزلي</option>`).join('');
      el('Compare').closest('section').hidden=plans.length<2;
      if(plans.length>1)compare();
    }
    root.querySelector('#netMobile').onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.wgMode){
        saved[retail?'public':'staff']=[plan,other];
        retail=b.dataset.wgMode==='public';
        plans=retail?publicPlans:staffPlans;
        [plan,other]=saved[b.dataset.wgMode];
        root.querySelector('#netMobile').classList.toggle('wg-retail',retail);
        root.querySelectorAll('[data-wg-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
        draw(plan);
      }else if(b.dataset.wgGo){
        const section=el(b.dataset.wgGo).closest('section');
        section.tabIndex=-1;
        section.focus({preventScroll:true});
        section.scrollIntoView({block:'start'});
      }else if(b.dataset.wgTier){
        const list=plans.filter(p=>p.tier===+b.dataset.wgTier);
        draw(list.find(p=>p.home>=plan.home)||list[list.length-1]);
      } else if(b.dataset.wgPlan!=null){
        draw(plans[+b.dataset.wgPlan]);
        el('Rows').querySelector('[aria-pressed=true]').focus({preventScroll:true});
      }
    };
    el('Compare').onchange=e=>{other=plans[+e.target.value];compare();};
    draw(plan);
  }
  return {view,bind,configure};
})();
