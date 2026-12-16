// One portrait document for the preview, PNG, system share sheet and printing.
window.Birthday = (() => {
  const person = () => window.NKB.S.me?.profile?.person || {};
  const female = () => person().gender === 'أنثى';
  const title = () => female() ? 'كل عام وأنتِ بخير' : 'كل عام وأنتَ بخير';
  const wish = () => female() ? 'نتمنى لكِ عامًا يقرّبكِ من أحلامكِ، وأيامًا تملؤها الصحة والفرحة مع من تحبّين.' :
    'نتمنى لكَ عامًا يقرّبكَ من أحلامكَ، وأيامًا تملؤها الصحة والفرحة مع من تحبّ.';
  const serviceTitle = y => (+y === 1 ? 'عام' : +y === 2 ? 'عامان' :
    window.NKB.numAr(y) + (+y >= 3 && +y <= 10 ? ' أعوام' : ' عامًا')) + ' من العطاء';
  const serviceWish = () => female() ? 'شكرًا لما قدّمتِ من جهد وخبرة، نفخر بكِ ونتمنى لكِ مزيدًا من النجاح.' :
    'شكرًا لما قدّمتَ من جهد وخبرة، نفخر بكَ ونتمنى لكَ مزيدًا من النجاح.';
  const avatar = () => 'img/av/' + (female() ? 'woman' : 'man') + '.webp';
  const photo = () => window.NKB.S.photos?.[person().id] || avatar();
  function load(src) {
    return new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }
  async function portrait() {
    const p = person(), n = window.NKB;
    let url = photo();
    if (p.has_photo && url === avatar()) {
      try {
        const r = await n.call('PHOTO_GET', {});
        if (r.success && r.url && p.id === person().id) url = n.S.photos[p.id] = r.url;
      } catch (_) { /* Use the local illustration offline. */ }
    }
    return await load(url) || load(avatar());
  }

  function draw(data, face, logo) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1350;
    const c = canvas.getContext('2d');
    c.textAlign = 'center'; c.direction = 'rtl';
    const gold = c.createLinearGradient(0, 0, 1080, 200);
    ['#b57c38','#ffdf95','#fff2c1','#e4ae5e','#ffe2a0'].forEach((v,i) => gold.addColorStop(i/4,v));
    const bg = c.createRadialGradient(540, 460, 0, 540, 440, 970);
    const colors = data.service ? ['#267c70','#0b4547','#05202f'] : ['#724093','#3c1b60','#1c1035'];
    [0,.55,1].forEach((stop,i)=>bg.addColorStop(stop,colors[i]));
    c.fillStyle = bg; c.fillRect(0,0,1080,1350);
    function stroke(color, width = 2) { c.strokeStyle = color; c.lineWidth = width; c.stroke(); }
    function line(x,y,X,Y,color) { c.beginPath(); c.moveTo(x,y); c.lineTo(X,Y); stroke(color); }
    function ring(x,y,r,color,width) { c.beginPath(); c.arc(x,y,r,0,2*Math.PI); stroke(color,width); }
    function star(x,y,r) {
      c.save(); c.translate(x,y); c.beginPath(); c.moveTo(0,-r);
      for (let i=0;i<4;i++) { c.quadraticCurveTo(1,-1,r,0); c.rotate(Math.PI/2); }
      c.fillStyle=gold; c.fill(); c.restore();
    }
    function disc(img,x,y,r) {
      c.save(); c.beginPath(); c.arc(x,y,r,0,2*Math.PI); c.clip();
      c.fillStyle='#fff7e4'; c.fillRect(x-r,y-r,r*2,r*2);
      if (img) {
        const w=img.naturalWidth,h=img.naturalHeight,d=Math.min(w,h);
        c.drawImage(img,(w-d)/2,(h-d)/2,d,d,x-r,y-r,r*2,r*2);
      }
      c.restore();
    }
    function text(value,x,y,size,max,color='#fff',font='BirthdayAlex',weight=700) {
      c.fillStyle=color;
      do { c.font=weight+' '+size+'px '+font+', Cairo, sans-serif'; size--; }
      while (size>25 && c.measureText(value).width>max);
      c.fillText(value,x,y,max);
    }
    // Symmetrical engraved arcs, hanging stars and an inset foil border.
    for (let i=0;i<16;i++) {
      ring(540, -770, 990+i*13,'#ffd69519',1.4);
      ring(540, 2040, 807+i*12,'#e9bc741c',1.6);
    }
    for (const inset of [30,42]) {
      c.beginPath(); c.roundRect(inset,inset,1080-2*inset,1350-2*inset,48);
      stroke(inset===30 ? gold : '#fbd88b69',inset===30 ? 3 : 1);
    }
    for (const side of [1,-1]) {
      const pos = x => side===1 ? x : 1080-x;
      if (data.service) {
        // A mirrored pair of laurel branches around the portrait.
        c.save(); c.translate(540,424); c.scale(side,1);
        c.beginPath(); c.moveTo(-58,182); c.bezierCurveTo(-240,158,-339,-2,-260,-165);
        stroke(gold,4);
        for(let i=1;i<14;i++){
          const t=i/14, u=1-t;
          const x=-58*u**3-720*u*u*t-1017*u*t*t-260*t**3;
          const y=182*u**3+474*u*u*t-6*u*t*t-165*t**3;
          for (const dir of [-1,1]) {
            c.save(); c.translate(x,y); c.rotate(-1.51+1.86*t+dir*.53);
            c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(20,-27,0,-62);
            c.quadraticCurveTo(-18,-32,0,0); c.fillStyle=gold; c.fill(); c.restore();
          }
        }
        c.restore();
        star(pos(134),421,22); star(pos(134),376,7); star(pos(134),466,7);
      } else {
        [255,412,328,195].forEach((y,i)=>{
          const x=pos(91+i*68);
          line(x,43,x,y,'#ffd9996b'); star(x,y,i===1?33:20); star(x,y-58,7);
        });
        for(let i=0;i<19;i++) {
          const x=pos(80+(i*i*29+i*67)%215),y=214+(i*i*47+i*19)%393;
          c.globalAlpha=.34+(i%4)*.15; star(x,y,3+(i%5)*1.5);
        }
      }
      c.globalAlpha=1;
      line(pos(310),861,pos(505),861,'#f6d58f88');
      star(pos(295),861,6);
    }
    disc(logo,540,113,45);
    text(data.org,540,207,32,590,'#ffedc9');
    ring(540,424,168,gold,4); ring(540,424,155,gold,9);
    disc(face,540,424,149);
    for(let i=0;i<72;i++){
      const a=i*Math.PI/36;
      line(540+177*Math.cos(a),424+177*Math.sin(a),540+(i%3?184:195)*Math.cos(a),424+(i%3?184:195)*Math.sin(a),'#ffda884f');
    }
    star(540,255,16); star(540,593,16);
    c.font='700 46px BirthdayAlex, sans-serif';
    const words=data.name.trim().split(/\s+/);
    if (words.length>1 && c.measureText(data.name).width>900) {
      let split=1, best=Infinity;
      for(let i=1;i<words.length;i++) {
        const delta=Math.abs(c.measureText(words.slice(0,i).join(' ')).width-c.measureText(words.slice(i).join(' ')).width);
        if (delta<best) { split=i; best=delta; }
      }
      text(data.title,540,690,76,850,'#fff','BirthdayMessiri');
      text(words.slice(0,split).join(' '),540,757,45,900,gold);
      text(words.slice(split).join(' '),540,819,45,900,gold);
    } else {
      text(data.title,540,708,87,850,'#fff','BirthdayMessiri');
      text(data.name,540,802,57,900,gold);
    }
    star(540,861,17);
    const [first,second] = data.wish.split('، ');
    text(first+'،',540,937,41,880,'#fffaee','BirthdayMessiri');
    text(second,540,1000,41,880,'#fffaee','BirthdayMessiri');
    const roles = [['رئيس اللجنة النقابية',data.signers.chair],['أمين الصندوق',data.signers.treasurer]].filter(x=>x[1]);
    roles.forEach(([label,name],i)=>{
      const x = roles.length===1 ? 540 : i===0 ? 760 : 320;
      line(x-135,1090,x+135,1090,'#f0c77e77');
      text(label,x,1144,28,402,gold);
      text(name,x,1202,33,407);
    });
    text(data.date,540,1282,29,550,'#f9dd9d','BirthdayMessiri');
    return canvas;
  }

  function preview(me, signers, org, today, welcome = false, service = false) {
    const n=window.NKB, id=person().id;
    const date = new Date(today || Date.now()).toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Cairo'});
    const data={title:title(),name:me.name || person().full_name || '',wish:wish(),org,signers:signers || {},date};
    if (service) {
      data.service = true;
      data.title = serviceTitle(me.anniv);
      data.wish = serviceWish();
      const hire = me.hire || person().hire_date;
      if (hire) data.date = 'تاريخ التعيين  ·  ' + new Date(hire).toLocaleDateString('ar-EG',{day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Cairo'});
    }
    const filename = service ? 'anniversary.png' : 'birthday.png';
    n.openModal(`<h3>${service?'ذكرى تعيين سعيدة':welcome?'هدية من نقابتك':'بطاقة عيد ميلادك'}</h3>
      <div class="bd-view"><div class="bd-art"><span>نجهّز بطاقتك…</span></div>
      <div class="bd-actions"><button disabled data-save>حفظ الصورة</button><button disabled data-share>مشاركة</button><button disabled data-print>طباعة</button></div>
      ${me.bday && me.anniv ? `<button class="btn sec" data-other>${service?'عرض بطاقة الميلاد':'عرض بطاقة ذكرى التعيين'}</button>` : ''}
      ${welcome?'<button type="button" class="btn" data-close>شكرًا لنقابتي ♥</button><small>بطاقتك موجودة على الرئيسية طوال اليوم</small>':''}</div>`,
      async modal=>{
        const view=modal.querySelector('.bd-view'), art=view.querySelector('.bd-art');
        const other = view.querySelector('[data-other]');
        if (other) other.onclick = () => preview(me, signers, org, today, welcome, !service);
        try {
          const [face,logo]=await Promise.all([portrait(),load('img/logo-union.png'),
            ...['BirthdayAlex','BirthdayMessiri'].map(f=>document.fonts.load('700 40px '+f,'عيد').catch(()=>[]))]);
          if (!view.isConnected || id!==person().id) return;
          const canvas=draw(data,face,logo);
          const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
          if (!blob || !view.isConnected) throw Error();
          const img=new Image();
          img.alt=data.title+'، '+data.name+'. '+data.wish;
          img.src=canvas.toDataURL('image/png');
          art.replaceChildren(img);
          const save=()=>{
            const a=document.createElement('a');
            a.href=img.src; a.download=filename; a.click();
          };
          const share=view.querySelector('[data-share]');
          const file=new File([blob],filename,{type:'image/png'});
          if (!navigator.share || !navigator.canShare?.({files:[file]})) share.hidden=true;
          share.onclick=async()=>{
            try { await navigator.share({files:[file]}); }
            catch(e) { if(e.name!=='AbortError') n.toast('احفظ الصورة وشاركها من المعرض'); }
          };
          view.querySelector('[data-save]').onclick=save;
          view.querySelector('[data-print]').onclick=()=>window.print();
          view.querySelectorAll('button').forEach(b=>b.disabled=false);
        } catch (_) { art.textContent='تعذّر تجهيز الصورة. افتح البطاقة مرة أخرى.'; }
      },'bd-modal');
  }
  return {title,wish,photo,preview,serviceTitle,serviceWish};
})();
