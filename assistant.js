'use strict';
/* Trợ lý ở góc màn hình: hỏi đáp, tổng kết số liệu, góp ý, tài khoản.
   Não: Claude Code (bản máy tính) hoặc Claude API (điện thoại/web); không có thì trả lời bằng số liệu trên máy. */
(()=>{
  const $=id=>document.getElementById(id),panel=$('panel'),fab=$('fab');
  if(DEMO){fab.hidden=true;return}
  let view='chat',chat=[],busy=false,ear=null;
  const Ear=()=>!window.webkit?.messageHandlers?.claude&&(window.SpeechRecognition||window.webkitSpeechRecognition);
  const quiet=()=>{window.Capacitor?.isNativePlatform?.()?Capacitor.nativePromise('TextToSpeech','stop',{}).catch(()=>{}):window.speechSynthesis?.cancel()};
  function read(text){
    if(window.nativeSpeak)return nativeSpeak(text,.5+S.set.rate);
    if(!window.speechSynthesis)return;
    const u=new SpeechSynthesisUtterance(text);u.lang='vi-VN';u.rate=.5+S.set.rate;speechSynthesis.cancel();speechSynthesis.speak(u);
  }
  function listen(){
    if(ear)return ear.stop();
    const R=Ear();if(!R||busy)return;
    quiet();
    let said='';const r=new R();r.lang='vi-VN';r.interimResults=true;
    r.onresult=e=>{const x=e.results[e.results.length-1];said=x[0].transcript;const i=panel.querySelector('[name=q]');if(i)i.value=said};
    r.onerror=e=>{if(e.error==='not-allowed')toast('Chưa được cấp quyền micro hoặc nhận giọng nói.')};
    r.onend=()=>{ear=null;draw();if(said)send(said,true)};
    ear=r;draw();r.start();
  }
  const NAMES={drive:'Lái xe',map:'Bản đồ',points:'Điểm lưu',trips:'Hành trình',settings:'Cài đặt'};
  const SYSTEM='Bạn là trợ lý trong app cảnh báo tốc độ cho người lái xe ở Việt Nam. Trả lời tiếng Việt, ngắn gọn, dễ hiểu. Chỉ dùng số liệu được cung cấp; không có thì nói không có. Không khẳng định một đoạn đường không giới hạn tốc độ chỉ vì app không có dữ liệu. Bạn chỉ trả lời, không điều khiển được app.';
  const address=()=>driver()?` Người dùng tên ${S.set.name.trim()}; luôn gọi họ là "${driver()}".`:'';
  const context=()=>JSON.stringify({manHinh:NAMES[tab],soLieu:FB.stats(),deXuat:FB.suggest(),chuyenGanDay:S.trips.slice(0,10).map(t=>({ngay:new Date(t.start).toLocaleDateString('vi-VN'),km:+t.km.toFixed(1),tocDoMax:t.max,vuotToc:t.over})),dangChay:S.running,tocDo:S.speed,gioiHan:S.limit});
  const brain=()=>window.webkit?.messageHandlers?.claude?'Claude Code trên máy này':Auth.key()?'Claude API':'Trả lời từ số liệu trên máy (chưa gắn Claude)';
  function local(q){
    const s=FB.stats(),t=q.toLowerCase();
    if(/vượt|tốc độ/.test(t))return `7 ngày qua vượt tốc ${s.over7} lần.${s.per100!=null?` Trung bình ${s.per100} lần/100 km.`:''}`;
    if(/cảnh báo|đúng|sai/.test(t))return `Đã cảnh báo ${s.alerts} lần. ${You()} đánh giá đúng ${s.correct}, sai ${s.wrong}. Đang tắt ${s.muted} điểm báo nhầm.`;
    if(/đề xuất|nâng|cải/.test(t))return '• '+FB.suggest().join('\n• ');
    return `Tổng kết: ${s.trips} chuyến, ${s.km} km, ${s.points} điểm lưu, ${s.alerts} cảnh báo, ${s.over7} lần vượt tốc trong 7 ngày.\n\n• ${FB.suggest().join('\n• ')}`;
  }
  async function ask(q){
    const prompt=`Số liệu hiện tại (JSON): ${context()}\n\n${chat.slice(-6).map(m=>(m.me?'Người lái: ':'Trợ lý: ')+m.text).join('\n')}\nNgười lái: ${q}`;
    const desk=window.webkit?.messageHandlers?.claude;
    if(desk)return desk.postMessage({system:SYSTEM+address(),prompt});
    if(!Auth.key())return local(q);
    const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',signal:AbortSignal.timeout(60000),headers:{'content-type':'application/json','x-api-key':Auth.key(),'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
      body:JSON.stringify({model:'claude-opus-5-6',max_tokens:4000,system:SYSTEM+address(),messages:[{role:'user',content:prompt}]})});
    const j=await r.json();
    if(!r.ok)throw new Error(r.status===401?'Khoá API không đúng.':j.error?.message||('Lỗi '+r.status));
    if(j.stop_reason==='refusal')return 'Claude từ chối trả lời câu này.';
    return j.content.filter(b=>b.type==='text').map(b=>b.text).join('')||'Claude không trả lời.';
  }
  async function send(q,voice){
    q=q.trim();if(!q||busy)return;busy=true;
    const history=chat.slice();chat.push({me:1,text:q},{text:'Đang trả lời...'});draw();
    let out;
    try{chat=history;out=await ask(q)}catch(e){out=`Không gọi được Claude: ${e.message||e}\n\n${local(q)}`}
    if(driver()&&!out.toLowerCase().includes(driver().toLowerCase()))out=`${Driver()} ơi, ${out}`;
    chat=[...history,{me:1,text:q},{text:out}];busy=false;draw();if(voice)read(out);
  }
  const esc2=s=>esc(String(s));
  const row=(k,v)=>`<span>${k}</span><b>${v??'--'}</b>`;
  const VIEWS={
    chat:()=>`<p class="note">Bộ não: ${brain()}. Khi dùng Claude, số liệu tổng hợp (không kèm toạ độ) được gửi đến Anthropic.</p>${chat.map(m=>`<div class="msg ${m.me?'me':''}">${esc2(m.text)}</div>`).join('')}
      <div class="chips">${['Tổng kết số liệu','Đề xuất nâng cấp','Tôi vượt tốc bao nhiêu lần?'].map(x=>`<button class="pb" data-q="${x}">${x}</button>`).join('')}</div>`,
    stats:()=>{
      const s=FB.stats(),last=FB.last(),mine={
        drive:[['Cảnh báo đã phát',s.alerts],['Đánh giá đúng',s.accuracy!=null?s.accuracy+'%':null],['Vượt tốc 7 ngày',s.over7]],
        map:[['Tìm đường thành công',s.routes.ok],['Tìm đường lỗi',s.routes.fail],['Đoạn đường có giới hạn',s.roads]],
        points:[['Điểm đã lưu',s.points],['Điểm bị tắt do báo sai',s.muted]],
        trips:[['Số chuyến',s.trips],['Tổng km',s.km],['Vượt tốc / 100 km',s.per100]],
        settings:[['Thời gian mở app',s.loadMs!=null?s.loadMs+' ms':null],['Sai số GPS trung bình',s.gps!=null?s.gps+' m':null],['Góp ý tốt / chưa tốt',s.good+' / '+s.bad]]
      };
      return (last?`<h4>Cảnh báo vừa rồi: ${esc2(last.label)}</h4><div class="row"><button class="pb" data-do="yes">👍 Đúng</button><button class="pb" data-do="no">👎 Sai</button></div>`:'')
        +[tab,...Object.keys(mine).filter(k=>k!==tab)].map(k=>`<h4>${NAMES[k]}${k===tab?' (đang mở)':''}</h4><div class="kv">${mine[k].map(r=>row(...r)).join('')}</div>`).join('')
        +`<h4>Góp ý màn "${NAMES[tab]}"</h4><input class="in" id="note" placeholder="Muốn sửa gì?"><div class="row"><button class="pb" data-do="good">👍 Tốt</button><button class="pb" data-do="bad">👎 Chưa tốt</button>${s.muted?'<button class="pb" data-do="unmute">Bật lại điểm đã tắt</button>':''}</div>
        <h4>Đề xuất</h4>${FB.suggest().map(x=>`<div class="msg">${esc2(x)}</div>`).join('')}`;
    },
    account:()=>{
      const me=Auth.me(),users=Auth.db.users;
      const form=(role,title)=>`<h4>${title}</h4><form data-form="user"><input type="hidden" name="role" value="${role}"><div class="row"><input class="in" name="u" placeholder="Tên đăng nhập" autocomplete="off"></div><div class="row"><input class="in" name="p" type="password" placeholder="Mật khẩu (từ 6 ký tự)" autocomplete="new-password"></div><button class="pb">Tạo tài khoản</button></form>`;
      if(!users.length)return `<p class="note">Chưa có tài khoản nên app đang mở toàn quyền. Tạo tài khoản chủ để khoá app và phân quyền. Quên mật khẩu chỉ còn cách xoá dữ liệu app.</p>${form('owner','Tài khoản chủ')}`;
      let h=`<div class="row"><span>${esc2(me?.name||'')} · ${me?.role==='owner'?'Chủ':'Nhân viên'}</span><button class="pb" data-do="logout">Đăng xuất</button></div>`;
      if(me?.role==='owner'){
        h+='<h4>Nhân viên</h4>'+users.filter(u=>u!==me).map(u=>`<div class="row"><span>${esc2(u.name)} · ${u.role==='owner'?'Chủ':'Nhân viên'}</span><button class="pb" data-do="del" data-n="${esc2(u.name)}">Xoá</button></div>`).join('')+form('staff','Thêm nhân viên');
        if(!window.webkit?.messageHandlers?.claude)h+=`<h4>Gắn Claude</h4><p class="note">Gói Claude trả phí không dùng được cho app điện thoại/web. Cần API key tạo tại platform.claude.com (tính tiền riêng). Khoá được mã hoá bằng mật khẩu của ${you()}.</p><form data-form="key"><div class="row"><input class="in" name="k" type="password" placeholder="${Auth.key()?'Đã lưu khoá. Để trống để xoá':'sk-ant-...'}" autocomplete="off"></div><div class="row"><input class="in" name="p" type="password" placeholder="Nhập lại mật khẩu của ${you()}" autocomplete="current-password"></div><button class="pb">Lưu khoá</button></form>`;
      }
      return h;
    }
  };
  function draw(){
    panel.innerHTML=`<header>${[['chat','Trợ lý'],['stats','Chỉ số'],['account','Tài khoản']].map(([k,n])=>`<button data-v="${k}" class="${view===k?'on':''}">${n}</button>`).join('')}<button class="x" data-do="close">✕</button></header><div id="body">${VIEWS[view]()}</div>${view==='chat'?'<form id="ask" data-form="ask">'+(Ear()?`<button type="button" class="pb mic ${ear?'on':''}" data-do="mic" aria-label="Hỏi bằng giọng nói">${ear?'⏹':'🎤'}</button>`:'')+`<input class="in" name="q" placeholder="${ear?`Đang nghe, ${you()} nói đi...`:'Hỏi trợ lý...'}" autocomplete="off"><button class="pb">Gửi</button></form>`:''}`;
    if(view==='chat')$('body').scrollTop=1e6;
  }
  fab.onclick=()=>{panel.hidden=false;fab.hidden=true;draw()};
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    const {v,q,do:act,n}=b.dataset;
    if(v){view=v;return draw()}
    if(q)return send(q);
    if(!act)return;
    if(act==='mic')return listen();
    if(act==='close'){ear?.stop();quiet();panel.hidden=true;fab.hidden=false;return}
    if(act==='yes'||act==='no'){FB.vote(act==='yes');toast('Đã ghi nhận.')}
    if(act==='good'||act==='bad'){FB.note(tab,act==='good',$('note').value);toast('Đã lưu góp ý.')}
    if(act==='unmute')FB.unmute();
    if(act==='logout'){Auth.logout();panel.hidden=true;fab.hidden=false;return}
    if(act==='del'&&confirm(`Xoá tài khoản ${n}?`))Auth.remove(n);
    draw();
  });
  panel.addEventListener('submit',async e=>{
    e.preventDefault();const f=e.target,x=Object.fromEntries(new FormData(f));
    try{
      if(f.dataset.form==='ask')return send(x.q);
      if(f.dataset.form==='user')await Auth.add(x.u,x.p,x.role);
      if(f.dataset.form==='key')await Auth.setKey(x.k.trim(),x.p);
      toast('Đã lưu.');draw();
    }catch(err){toast(err.message)}
  });
})();
