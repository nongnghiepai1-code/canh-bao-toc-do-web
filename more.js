'use strict';
/* 4.6: khu vực CSGT hay kiểm tra · ghi nhớ lời dặn · tính nhẩm · sổ các câu app còn bí. */
(()=>{
  const me=()=>you();
  const say=text=>{const on=S.set.sound;S.set.sound=true;const done=speak(text);S.set.sound=on;toast(text);return done};
  const HERE=/chỗ này|đoạn này|khúc này|ở đây|chỗ ni|đường này/;

  /* ================= khu vực CSGT hay kiểm tra ================= */
  const PKEY='thang_police_v1';
  let mine=load(PKEY,[]);
  SPOT.police=['shield-alert','CSGT hay kiểm tra','Khu vực phía trước cảnh sát giao thông hay kiểm tra, mình chạy đúng tốc độ',0,'Theo thông tin công khai và điểm tự lưu'];
  const zones=()=>(window.POLICE||[]).concat(mine.map(m=>({n:'điểm tự lưu '+m.at,r:400,p:[[m.lat,m.lng]],h:m.h})));
  function closest(z){
    let best=null,d0=Infinity;
    for(const [lat,lng] of z.p){
      if(Math.abs(lat-S.lat)>.06||Math.abs(lng-S.lng)>.06)continue;
      const d=dist(S,{lat,lng});if(d<d0){d0=d;best={lat,lng}}
    }
    return{p:best,d:d0};
  }
  const said={};
  function watch(){
    if(S.speed<15)return;
    for(const z of zones()){
      let p=null,d=Infinity;
      for(const [lat,lng] of z.p){const s=roadHit({lat,lng},60,z.r);if(s!=null&&s<d){d=s;p={lat,lng}}}
      if(!p)continue;
      if(d<S.nearDist){S.near={type:'police',id:'police_'+z.n,...p,heading:null};S.nearDist=d}
      /* một đoạn dài chỉ nhắc một lần mỗi giờ */
      if(S.over||Date.now()-(said[z.n]||0)<3600000)continue;
      said[z.n]=Date.now();if(!window.QUEN?.quiet('police',p))speak(SPOT.police[2]);
    }
  }
  const baseSpot=spotAlert;
  spotAlert=()=>{baseSpot();watch()};
  function police(t){
    if(!/chốt|công an|cảnh sát|csgt|giao thông đứng|bắn tốc độ/.test(t)||/trụ sở|đồn|phạt bao nhiêu|mức phạt/.test(t))return false;
    if(/(xóa|xoá|bỏ|hết) .*(chốt|công an|cảnh sát)|không (còn|có) (chốt|công an|cảnh sát)$/.test(t)&&!/\?/.test(t)){
      const i=mine.findIndex(m=>dist(S,m)<600);
      if(i<0)say('Quanh đây em không có điểm nào mình tự lưu.');else{mine.splice(i,1);save(PKEY,mine);say('Em xoá điểm đó rồi.')}
      return true;
    }
    const asking=/(không|chưa|đâu|nào|hả)(\s+(em|vậy|nghen))*$/.test(t);
    if(!asking&&(HERE.test(t)||/^(lưu|nhớ|ghi)/.test(t))){
      if(!S.fix)say('Chưa có sóng GPS nên em chưa ghi được.');
      else{mine.push({lat:S.lat,lng:S.lng,h:S.heading,at:new Date().toLocaleDateString('vi-VN')});save(PKEY,mine);say(`Em nhớ rồi, khúc này công an hay đứng. Lần sau em nhắc ${me()}.`)}
      return true;
    }
    if(!S.fix){say('Bật GPS rồi em mới xem được quanh mình.');return true}
    let best=Infinity;
    for(const z of zones()){const {p,d}=closest(z);if(p&&d<best&&(d<300||S.heading==null||angle(S.heading,bearing(S,p))<70))best=d}
    say(best<5000?`Phía trước khoảng ${best<950?Math.max(50,Math.round(best/50)*50)+' mét':vn(best/1000)+' cây số'} là khu vực công an hay kiểm tra, mình chạy đúng tốc độ.`:'Em không có thông tin chốt nào gần đây. Danh sách của em rất ít, nên đừng coi là không có.');
    return true;
  }

  /* ================= ghi nhớ lời dặn: app tự khôn thêm theo người dùng ================= */
  const NKEY='thang_notes_v1';
  let notes=load(NKEY,[]);
  window.NOTES=()=>notes;
  function note(q,t){
    const m=q.trim().match(/^(?:em )?(?:nhớ là|nhớ giúp (?:anh|chị|tôi|mình)?|nhớ (?:dùm|giùm|hộ) (?:anh|chị|tôi|mình)?|ghi chú là|ghi chú|nhắc (?:anh|chị|tôi|mình) (?:là )?)\s*(.{4,})$/i);
    if(m&&!/camera|biển \d|chốt|công an/i.test(m[1])){notes=[...notes,m[1].trim()].slice(-30);save(NKEY,notes);say('Em ghi rồi: '+m[1].trim());return true}
    if(/(dặn|nhờ|bảo) (em )?(nhớ )?(những )?gì|em nhớ (những )?gì|đọc ghi chú/.test(t)){say(notes.length?`${me()} dặn em: ${notes.slice(-5).join('. ')}.`:`${me()} chưa dặn gì hết. Nói: nhớ là, rồi nói điều cần nhớ.`);return true}
    if(/^(xóa|xoá|quên) (hết )?(ghi chú|lời dặn)/.test(t)){notes=[];save(NKEY,notes);say('Em xoá hết lời dặn rồi.');return true}
    return false;
  }

  /* ================= tính nhẩm ================= */
  function math(t){
    const m=t.replace(/,/g,'.').match(/^(?:tính )?(\d+(?:\.\d+)?)\s*(cộng|trừ|nhân|chia|\+|-|x|\*|\/)\s*(\d+(?:\.\d+)?)\s*(?:bằng (?:mấy|bao nhiêu))?$/);
    if(!m)return false;
    const a=+m[1],b=+m[3],r={'cộng':a+b,'+':a+b,'trừ':a-b,'-':a-b,'nhân':a*b,'x':a*b,'*':a*b,'chia':a/b,'/':a/b}[m[2]];
    say(Number.isFinite(r)?`Bằng ${(+r.toFixed(2)).toLocaleString('vi-VN')}.`:'Không chia cho không được đâu.');
    return true;
  }

  /* ================= Gemini gói miễn phí: khoá do chính chủ xe tạo và tự dán vào ================= */
  const GKEY='thang_gemini_v1';
  let gkey=load(GKEY,''),gstate='';
  const past=[];
  async function gemini(q){
    const system=`Bạn là cô bạn đồng hành nói chuyện với người đang lái xe ở Việt Nam. Câu trả lời sẽ được đọc thành tiếng: tối đa 3 câu ngắn, không ký hiệu, không danh sách, không rủ nhìn màn hình. Không kết câu bằng chữ "nghen". Xưng em, gọi người lái là "${driver()||you()}" (chỉ dùng "${you()}", không bao giờ gọi là "bạn" nếu cách xưng hô khác). Bây giờ là ${new Date().toLocaleString('vi-VN')}. Người lái đã dặn: ${notes.slice(-10).join('; ')||'không có'}. Không biết chắc hoặc cần tin mới thì nói thật.`;
    const contents=[...past.slice(-6),{role:'user',parts:[{text:q}]}];
    for(const [model,search] of [['gemini-flash-latest',true],['gemini-flash-latest',false],['gemini-flash-lite-latest',false]]){
      const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{method:'POST',signal:AbortSignal.timeout(20000),headers:{'content-type':'application/json','x-goog-api-key':gkey},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents,...(search?{tools:[{google_search:{}}]}:{})})});
      if(search&&!r.ok)continue;
      if(r.status===429||r.status===404||r.status>=500){gstate=r.status===429?'limit':'';continue}
      if(!r.ok){gstate='key';return null}
      const out=(await r.json()).candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('').replace(/[*#_`]/g,'').trim();
      if(out){gstate='';past.push(contents.at(-1),{role:'model',parts:[{text:out}]});return out}
    }
    return null;
  }
  const local_=ASK.unknown;
  ASK.unknown=async q=>{
    if(gkey){try{const a=await gemini(q);if(a)return a}catch(e){}}
    const a=await local_(q);
    if(!gkey&&a.startsWith('Câu này em chưa'))return'Câu này em chưa trả lời được vì chưa có khoá Gemini. Dừng xe, bấm Lấy khoá Gemini rồi bấm Dán khoá, làm một lần thôi.';
    return a.startsWith('Câu này em chưa')&&gstate?(gstate==='limit'?'Google chưa cho khoá này dùng miễn phí, hoặc đã hết lượt hôm nay. Lát hỏi lại em.':'Khoá Gemini không dùng được, mình kiểm tra lại khoá.'):a;
  };
  /* mở app Claude hoặc Gemini để dùng gói đang trả: chỉ khi xe đứng yên vì phải nhìn màn hình */
  function openApp(q,t){
    const m=t.match(/^(?:mở|hỏi) (claude|clo|klot|gemini|giê mi ni|giêmini)\s*(.*)$/);
    if(!m)return false;
    if(S.speed>5){say('Đang chạy xe thì em không mở, dừng xe rồi hẵng xem.');return true}
    const claude=/claude|clo|klot/.test(m[1]),ask=q.trim().slice(q.trim().length-m[2].length);
    say(claude?'Em mở Claude.':'Em mở Gemini.'+(ask?' Câu hỏi em chép sẵn, dán vô là được.':''));
    if(!claude&&ask)navigator.clipboard?.writeText(ask).catch(()=>{});
    window.open(claude?'https://claude.ai/new'+(ask?'?q='+encodeURIComponent(ask):''):'https://gemini.google.com/app','_blank');
    return true;
  }

  /* ================= câu còn bí: ghi lại để cải tiến ================= */
  const UKEY='thang_unknown_v1';
  let missed=load(UKEY,[]);
  const unknown=ASK.unknown;
  ASK.unknown=async q=>{
    const a=await unknown(q);
    if(a.startsWith('Câu này em chưa')){missed=[q,...missed.filter(x=>x!==q)].slice(0,8);save(UKEY,missed)}
    return a;
  };
  const voice=V.voice;
  V.voice=()=>{
    const [h]=voice();
    let extra=C('Bộ não Gemini (miễn phí)',55,2330,44,800)+C(gkey?'Đã gắn khoá. Câu khó sẽ hỏi Gemini.':'Dán khoá Gemini của chính mình vào đây. Khoá chỉ lưu trong máy này.',55,2400,32,400,'gray','width:1097px;line-height:1.4')
      +`<input id="ai-key" class="a" type="password" autocomplete="off" placeholder="${gkey?'•••••••• (dán khoá mới để đổi)':'Dán khoá vào đây'}" style="left:55px;top:2500px;width:1097px;height:110px;border:2.5px solid #34466a;border-radius:30px;padding:0 30px;font-size:38px;background:#121b2e;color:#f4f7fc">`
      +box('btn',55,2635,532,115,I('key-round',44)+'Lấy khoá','','data-act="gkeyget"')+box('btn',619,2635,533,115,I('trash-2',44)+'Gỡ khoá','','data-act="gkeydel"');
    if(missed.length){extra+=C('Câu em còn bí (chụp gửi để em học thêm)',55,2800,40,800);missed.forEach((q,i)=>extra+=C('• '+esc(q),96,2880+i*70,34,400,'gray','width:1015px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'))}
    return[h+extra,(missed.length?2880+missed.length*70:2750)+350];
  };
  ACT.gkeyget=()=>window.open('https://aistudio.google.com/apikey','_blank');
  ACT.gkeydel=()=>{gkey='';save(GKEY,'');toast('Đã gỡ khoá Gemini.');render()};
  async function setKey(v){
    v=(v||'').trim();
    if(v.length<20||/\s/.test(v))return say('Cái vừa chép chưa phải khoá. Bấm lấy khoá, chép nguyên dòng khoá rồi bấm dán lại.');
    toast('Đang thử khoá...');
    let r;
    try{r=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',{signal:AbortSignal.timeout(15000),headers:{'x-goog-api-key':v}})}catch(e){return say('Mạng yếu nên em chưa thử được khoá, lát bấm dán lại.')}
    if(!r.ok)return say('Google không nhận khoá này, mình chép lại cho đủ.');
    gkey=v;save(GKEY,v);gstate='';render();say('Xong rồi, giờ em dùng Gemini. Hỏi em gì cũng được.');
  }
  ACT.gkeypaste=async()=>{
    let v='';
    try{v=await navigator.clipboard.readText()}catch(e){return toast('iPhone chưa cho dán. Kéo xuống dưới, dán vào ô Khoá Gemini.')}
    setKey(v);
  };
  document.addEventListener('change',e=>{if(e.target.id!=='ai-key')return;const v=e.target.value;e.target.blur();setKey(v)});

  window.GEMINI={on:()=>!!gkey};
  const next=TALK.hear;
  TALK.hear=q=>{
    const t=q.toLowerCase().trim().replace(/[?.!]+$/,'');
    heard=q.charAt(0).toUpperCase()+q.slice(1);
    if(openApp(q,t)||note(q,t)||police(t)||math(t)){render();return}
    return next(q);
  };
})();
