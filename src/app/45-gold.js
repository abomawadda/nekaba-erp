// WE Gold — أسعار النشرة المعدّلة بالجنيه. اسم الباقة ليس إجمالي الفاتورة.
const WeGold = (() => {
  // اسم الباقة، إنترنت الموبايل، الدقائق، القسيمة، ثم [المنزلي، قبل، بعد].
  const tiers = [
    [600,20,3700,1000,[[150,752,452],[200,845,507],[250,931,559],[400,1159,694],[750,1553,928]]],
    [890,30,6000,1500,[[250,1110,665],[400,1338,800],[750,1732,1035]]],
    [1200,65,8000,2000,[[250,1492,892],[400,1720,1027],[750,2114,1261]]],
    [1500,70,9000,3000,[[400,1861,1111],[750,2256,1345],[1500,3180,1895]]],
    [2300,130,10000,5000,[[750,2847,1697],[1500,3771,2246]]]
  ];
  const plans = tiers.flatMap(([tier,mobile,minutes,voucher,rows]) =>
    rows.map(([home,before,after])=>({tier,mobile,minutes,voucher,home,before,after})));
  const label = p => `<bdi dir="ltr">WE Gold ${p.tier}</bdi>`;
  function view(){
    return `<div id="netMobile" class="wg" hidden>
      <section class="wg-hero">
        <div class="wg-brand"><bdi dir="ltr">WE <b>GOLD</b></bdi><span>خصم حتى 50٪ مدى الحياة</span></div>
        <div id="wgQuote" aria-live="polite"></div>
      </section>
      <div class="wg-intro">لموظفي الشركة والعاملين بنظام التعهيد، حتى <b>5 خطوط</b> للأقارب والأصدقاء.</div>
      <div class="net-links"><button type="button" data-wg-go="Compare">قارن الباقات ‹</button><button type="button" data-wg-go="Steps">طريقة الاشتراك ‹</button></div>
      <div class="net-layout">
        <div>
          <section class="net-panel">
            <h3>اختار نظامك</h3>
            <div class="wg-levels" role="group" aria-label="فئة WE Gold">${tiers.map(([t])=>`<button type="button" data-wg-tier="${t}">${t}</button>`).join('')}</div>
            <div id="wgPerks"></div>
            <h3>سعة الإنترنت المنزلي</h3>
            <div class="wg-grid wg-head"><span>جيجا</span><span>قبل الخصم</span><span>بعد الخصم</span></div>
            <div id="wgRows"></div>
            <p>الأسعار بالجنيه حسب النشرة المعدّلة. الرقم في اسم النظام بيحدد الفئة، والسعر بيتغيّر مع سعة الإنترنت المنزلي.</p>
            <details><summary>ليه التوفير مش نص الفاتورة؟</summary>
              <div id="wgSaving"></div>
              <p>الخصم على قيمة الباقة الأساسية فقط. العميل بيتحمّل الضريبة، والباقات الإضافية خارج الخصم. الأسعار المعروضة من الجدول مباشرة.</p>
            </details>
          </section>
          <section class="net-panel">
            <h3>قارن باختيارك الحالي</h3>
            <label>الباقة التانية<select id="wgCompare"></select></label>
            <div id="wgDiff" aria-live="polite"></div>
          </section>
        </div>
        <div class="wg-guide">
          <section class="net-panel">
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
          <section class="net-panel wg-faq">
            <details><summary>شروط الخطوط والفاتورة</summary>
              <ul><li>مش لازم الخطوط تكون باسم الموظف. ممكن تمنح الخصم لأفراد العيلة أو الأصدقاء.</li>
              <li>لا يمكن الجمع مع دعم الشركة على نفس خط الموبايل أو الأرضي.</li>
              <li>الفاتورة مش بتتخصم من مرتب الموظف، سواء لخطه أو لخطوط المستفيدين.</li>
              <li>النظام دفع مؤجل، ومهلة السداد تصل إلى 20 يوم من تاريخ إصدار الفاتورة.</li></ul>
            </details>
            <details><summary>الموبايل والإنترنت ومشاركة العيلة</summary>
              <ul><li>الموبايل والإنترنت المنزلي والأرضي في فاتورة واحدة.</li>
              <li>تقدر تضيف أفراد العيلة وتوزّع الدقائق والإنترنت بينهم على نفس الفاتورة.</li>
              <li>المتبقي من إنترنت الموبايل بيترحّل للشهر التالي.</li></ul>
            </details>
            <details><summary>القسيمة والتقسيط والمشاهدة</summary>
              <ul><li>قيمة القسيمة المعروضة حسب الفئة. النشرة بتذكر قسيمة شهرية لصاحب الخط، فراجع دورية الصرف وشروط الاستخدام عند التعاقد. القسيمة مش خصم إضافي على الفاتورة.</li>
              <li>خصم دائم على شراء خط جديد حسب الباقة، وإمكانية تقسيط موبايل حتى 12 شهر بدون فوائد حسب النظام.</li>
              <li>النشرة بتذكر اشتراك مجاني في <bdi>TOD beIN SPORTS</bdi> لمتابعة المباريات. راجع الإتاحة والمدة قبل الاشتراك.</li></ul>
            </details>
          </section>
          <p class="net-foot">المصدر نشرة اللجنة النقابية وجدول أسعار WE Gold بعد التعديل. اتأكد من سريان العرض وشروطه مع الشركة قبل التعاقد.</p>
        </div>
      </div>
    </div>`;
  }
  function bind(root){
    const el = id=>root.querySelector('#wg'+id);
    let plan=plans[0], other=plans[5];
    function compare(){
      const diff=other.after-plan.after;
      const row=(name,k)=>`<tr><th>${name}</th><td>${plan[k]}</td><td>${other[k]}</td></tr>`;
      el('Diff').innerHTML=`<table><thead><tr><th>الفئة</th><th>${plan.tier}</th><th>${other.tier}</th></tr></thead><tbody>
        ${row('منزلي (جيجا)','home')}${row('موبايل (جيجا)','mobile')}${row('دقائق','minutes')}${row('قسيمة (جنيه)','voucher')}${row('بعد الخصم (جنيه)','after')}</tbody></table>
        <div class="net-delta">الاختيار التاني <b>${diff?(diff>0?'أغلى':'أوفر')+' بـ '+Math.abs(diff)+' جنيه':'بنفس السعر'}</b> بعد الخصم.</div>`;
    }
    function draw(next){
      if(next===other)other=plan;
      plan=next;
      const {tier,home,mobile,minutes,voucher,before,after}=plan;
      const savings=before-after;
      el('Quote').innerHTML=`<div>${label(plan)} · ${home} جيجا منزلي</div>
        <div class="wg-cost"><strong>${after} <small>جنيه</small></strong><del>${before} جنيه</del><span>وفّرت ${savings} جنيه</span></div>`;
      root.querySelectorAll('[data-wg-tier]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.wgTier===tier)));
      el('Perks').innerHTML=[['phone',mobile,'جيجا موبايل'],['call',minutes,'دقيقة'],['gift',voucher,'جنيه قسيمة']].map(([icon,n,t])=>`<div>${uiIcon(icon)}<b>${n}</b><small>${t}</small></div>`).join('');
      el('Rows').innerHTML=plans.map((p,i)=>p.tier!==tier?'':`<button type="button" class="wg-grid" data-wg-plan="${i}" aria-pressed="${p===plan}" aria-label="${p.home} جيجا منزلي بسعر ${p.after} جنيه بدل ${p.before}"><span><i></i>${p.home}</span><span>${p.before}</span><b>${p.after}</b></button>`).join('');
      el('Saving').innerHTML=`<div class="net-delta">الفرق بين ${before} و${after} جنيه هو <b>${savings} جنيه</b>، يعني وفّرت <b>${(100*savings/before).toFixed(1)}٪</b> من السعر المنشور قبل الخصم.</div>`;
      el('Compare').innerHTML=plans.map((p,i)=>p===plan?'':`<option value="${i}" ${p===other?'selected':''}>فئة ${p.tier} · ${p.home} جيجا منزلي</option>`).join('');
      compare();
    }
    root.querySelector('#netMobile').onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.wgGo){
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
  return {view,bind};
})();
