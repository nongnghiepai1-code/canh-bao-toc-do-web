'use strict';
/* 5.5: học đoạn chưa rõ, biển cấm vượt / hết khu dân cư, sổ vượt tốc, màn tối giản, chia sẻ dữ liệu, đọc biển bằng camera. */
(()=>{
  const TODO='thang_todo_v1',SIGNS='thang_signs_v1',LOG='thang_over_v1';
  let todo=load(TODO,[]),signs=load(SIGNS,[]),log=load(LOG,[]);
  const LIMITS=[40,50,60,70,80,90,100,120];
  const KINDS={nopass:['Cấm vượt','Khúc này cấm vượt, mình đừng vượt'],endpass:['Hết cấm vượt','Hết đoạn cấm vượt'],endtown:['Hết khu dân cư','Hết khu dân cư, vẫn giữ tốc độ an toàn']};
  const btn=(text,act,value,extra='')=>`<button data-a="${act}" data-v="${value??''}" style="border:0;border-radius:18px;background:#25314a;color:#fff;font:800 18px inherit;padding:16px 10px;${extra}">${text}</button>`;
  const full='width:100%;margin-top:10px';
  /* bảng phủ toàn màn hình, nằm ngoài khung app nên không bị vẽ lại khi xe đang chạy */
  function sheet(title,body,on){
    document.getElementById('plus-sheet')?.remove();
    const box=document.createElement('div');box.id='plus-sheet';
    box.style.cssText='position:fixed;inset:0;z-index:99;overflow:auto;background:#0a0f1c;color:#fff;padding:calc(env(safe-area-inset-top) + 20px) 18px 60px';
    box.innerHTML=`<div style="font-size:23px;font-weight:800;margin-bottom:14px">${title}</div>${body}${btn('Đóng','close','',full)}`;
    box.onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;if(b.dataset.a==='close')return box.remove();on(b.dataset.a,b.dataset.v,box)};
    document.body.append(box);return box;
  }
  const names={};
  async function roadName(p){
    const k=p.lat.toFixed(4)+','+p.lng.toFixed(4);
    if(!names[k])try{
      const j=await (await fetch(`https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?f=json&langCode=vi&location=${p.lng},${p.lat}`,{signal:AbortSignal.timeout(8000)})).json();
      names[k]=(j.address?.LongLabel||'').split(',').slice(0,3).join(',')||k;
    }catch(e){return k}
    return names[k];
  }
  const fill=(box,list)=>list.forEach(async(p,i)=>{const t=await roadName(p),el=box.querySelector(`[data-name="${i}"]`);if(el)el.textContent=t});

  /* ================= 1. đoạn còn phải ước tính: dừng xe thì xác nhận một lần, lần sau đúng ================= */
  function remember(seen){
    if(S.heading==null)return;
    const k=roadKey(S,S.heading);if(!k||fixes[k])return;
    const old=todo.find(t=>t.k===k);
    if(old){if(seen&&old.seen!==seen){old.seen=seen;save(TODO,todo)}return}
    todo=[{k,lat:S.lat,lng:S.lng,at:Date.now(),shown:S.limit,seen},...todo].slice(0,40);save(TODO,todo);
  }
  function review(){
    if(S.speed>5)return toast('Dừng xe rồi hẵng xác nhận.');
    const list=todo.filter(t=>!fixes[t.k]).slice(0,15);
    const box=sheet('Đoạn đường chưa chắc giới hạn',list.length?list.map((t,i)=>`<div style="background:#141d30;border-radius:22px;padding:14px;margin-bottom:12px"><div data-name="${i}" style="font-weight:700">Đang tìm tên đường…</div>
      <div style="color:#8d9ab3;font-size:15px;margin:4px 0 10px">${new Date(t.at).toLocaleString('vi-VN')} · ${t.seen?`camera thấy biển ${t.seen}`:t.shown?`đang ước tính ${t.shown}`:'chưa có số'}</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${LIMITS.map(v=>btn(v,'set',i+':'+v,v===t.seen?'background:#1a73e8':'')).join('')}</div>${btn('Bỏ qua','skip',i,full)}</div>`).join(''):'<p>Chưa có đoạn nào cần xác nhận.</p>',
      (a,v)=>{
        const [i,limit]=v.split(':').map(Number),t=list[i];
        if(a==='set'){fixes[t.k]=limit;save(XKEY,fixes)}
        todo=todo.filter(x=>x.k!==t.k);save(TODO,todo);review();
      });
    fill(box,list);
  }

  /* ================= 4. biển cấm vượt, hết khu dân cư do mình lưu ================= */
  function addSign(type){
    if(!S.fix)return toast('Chưa có sóng GPS nên chưa lưu được.');
    signs=[...signs,{type,lat:S.lat,lng:S.lng,h:S.heading}].slice(-500);save(SIGNS,signs);
    said[type+S.lat+S.lng]=Date.now();toast('Đã lưu biển: '+KINDS[type][0]);speak('Đã lưu biển '+KINDS[type][0].toLowerCase());
  }
  const said={};
  function watchSigns(){
    if(S.speed<15||S.over)return;
    for(const s of signs){
      if(Math.abs(s.lat-S.lat)>.004||Math.abs(s.lng-S.lng)>.004)continue;
      const d=dist(S,s),key=s.type+s.lat+s.lng;
      if(d>180||(s.h!=null&&S.heading!=null&&angle(S.heading,s.h)>50)||(d>30&&S.heading!=null&&angle(S.heading,bearing(S,s))>70))continue;
      if(Date.now()-(said[key]||0)>300000){said[key]=Date.now();if(!window.QUEN?.quiet(s.type,s))speak(KINDS[s.type][1])}
    }
  }

  /* ================= 8. sổ vượt tốc ================= */
  let was=false;
  function record(){
    if(S.sim)return;
    if(S.over&&!was){log=[{at:Date.now(),lat:S.lat,lng:S.lng,limit:S.limit,max:S.speed,est:!!S.est},...log].slice(0,200);save(LOG,log)}
    else if(S.over&&log[0]&&S.speed>log[0].max){log[0].max=S.speed;save(LOG,log)}
    was=S.over;
  }
  function spots(){
    const out=[];
    for(const e of log.filter(e=>Date.now()-e.at<7*864e5)){
      const g=out.find(g=>dist(g,e)<300);
      if(g){g.n++;g.over=Math.max(g.over,e.max-e.limit)}else out.push({lat:e.lat,lng:e.lng,n:1,over:e.max-e.limit,limit:e.limit,est:e.est});
    }
    return out.sort((a,b)=>b.n-a.n||b.over-a.over).slice(0,8);
  }
  function overReport(){
    const list=spots();
    const box=sheet('Chỗ hay vượt tốc (7 ngày)',list.length?list.map((g,i)=>`<div style="background:#141d30;border-radius:22px;padding:14px;margin-bottom:10px"><div data-name="${i}" style="font-weight:700">Đang tìm tên đường…</div><div style="color:#ffc66b;margin-top:4px">${g.n} lần · cao nhất vượt ${g.over} km/h (giới hạn ${g.limit}${g.est?', ước tính':''})</div></div>`).join(''):'<p>Tuần này chưa ghi nhận lần vượt tốc nào.</p>',()=>{});
    fill(box,list);
  }

  /* ================= 6. màn lái tối giản ================= */
  let dark=null,dismissed=false,timer;
  function paint(){
    if(!dark)return;
    const a=alertInfo(),est=S.est?'ước tính':'';
    dark.innerHTML=`<div style="font:800 min(46vw,46vh)/1 inherit;font-size:min(48vw,40vh);font-weight:800;color:${S.over?'#ff4d55':'#e8fff8'}">${shownSpeed()}</div>
      <div style="width:36vw;height:36vw;max-width:22vh;max-height:22vh;border-radius:50%;border:min(3.4vw,2vh) solid #c4302a;background:#e9e9e9;color:#111;display:flex;align-items:center;justify-content:center;font-size:min(15vw,9vh);font-weight:800;margin-top:2vh">${S.limit??'--'}</div>
      <div style="color:#8d9ab3;font-size:18px;height:24px">${est}</div>
      <div style="color:#ffc66b;font-size:22px;font-weight:800;text-align:center;height:60px">${a?`${a.title} · ${a.d} ${a.u}`:''}</div>
      <div style="color:#4a5570;font-size:15px">Chạm để thoát</div>`;
  }
  function minimal(on){
    if(!on){dark?.remove();dark=null;clearInterval(timer);return}
    if(dark)return;
    dark=document.createElement('div');
    dark.style.cssText='position:fixed;inset:0;z-index:98;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px';
    dark.onclick=()=>{dismissed=true;minimal(false)};
    document.body.append(dark);paint();timer=setInterval(paint,500);
  }

  /* ================= 7. chia sẻ dữ liệu cho người quen, không qua máy chủ nào ================= */
  async function share(){
    const points=S.points.filter(p=>!p.demo).map(({type,value,lat,lng,heading})=>({type,value,lat,lng,heading}));
    const n=Object.keys(fixes).length+signs.length+points.length;
    if(!n)return toast('Chưa có biển nào mình lưu hay sửa để chia sẻ.');
    const text=JSON.stringify({app:'ThangGPS',v:1,fixes,signs,points});
    try{if(navigator.share)await navigator.share({title:'Dữ liệu Thắng GPS',text});else{await navigator.clipboard.writeText(text);toast('Đã chép, dán gửi cho bạn bè qua Zalo.')}}catch(e){}
  }
  const ok=(lat,lng)=>Math.abs(lat)<=90&&Math.abs(lng)<=180;
  function receive(text){
    try{
      const d=JSON.parse(text);if(d.app!=='ThangGPS')throw 0;
      let n=0;
      for(const [k,v] of Object.entries(d.fixes||{}))if(/^-?[\d.]+,-?[\d.]+\|-?[\d.]+,-?[\d.]+\|[01]$/.test(k)&&LIMITS.includes(v)&&fixes[k]==null){fixes[k]=v;n++}
      for(const s of (d.signs||[]).slice(0,500))if(KINDS[s.type]&&ok(s.lat,s.lng)&&!signs.some(x=>x.type===s.type&&dist(x,s)<50)){signs.push({type:s.type,lat:+s.lat,lng:+s.lng,h:Number.isFinite(s.h)?s.h:null});n++}
      save(XKEY,fixes);save(SIGNS,signs);n+=merge((d.points||[]).slice(0,2000).map(p=>({...p,source:'import'})));
      toast(n?`Đã nhận ${n} mục mới.`:'Không có gì mới so với máy mình.');render();
    }catch(e){toast('Nội dung vừa chép không phải dữ liệu Thắng GPS.')}
  }
  const paste=async()=>{try{receive(await navigator.clipboard.readText())}catch(e){toast('iPhone chưa cho dán. Chép lại rồi thử lần nữa.')}};

  /* ================= 2. đọc biển bằng camera (thử nghiệm): chỉ ghi để xác nhận, không tự đổi số ================= */
  const C=window.Capacitor,native=C?.getPlatform?.()==='ios';
  const call=(m,o)=>C.nativePromise('SpeedActivity',m,o||{});
  let reading=false;
  function camera(){
    if(!native)return;
    const want=!!S.set.signcam&&S.running&&!S.sim&&document.visibilityState==='visible';
    if(want===reading)return;
    reading=want;
    call(want?'startSigns':'stopSigns').catch(()=>{if(want){reading=false;S.set.signcam=false;persist();toast('Chưa được quyền camera nên chưa đọc biển được.')}});
  }
  function seen(v){
    if(!LIMITS.includes(v)||!S.fix)return;
    if(v!==S.limit||S.est){remember(v);toast(`Camera thấy biển ${v}. Dừng xe rồi xác nhận.`)}
  }
  if(native)C.nativeCallback('SpeedActivity','addListener',{eventName:'sign'},e=>{if(e)seen(+e.value)});
  setInterval(camera,3000);document.addEventListener('visibilitychange',camera);

  /* ================= kiểm tra trước chuyến đi, và đo xem chuyến vừa rồi app biết đúng bao nhiêu ================= */
  const Q='thang_quality_v1';
  let quality=load(Q,[]),lastTick=0;
  function measure(){
    const now=Date.now(),dt=Math.min(5,(now-lastTick)/1000);lastTick=now;
    if(!S.trip||S.sim||S.speed<15)return;
    let q=quality[0];
    if(!q||q.trip!==S.trip.start){q={trip:S.trip.start,map:0,est:0,none:0};quality=[q,...quality].slice(0,20)}
    q[S.limit==null?'none':S.est?'est':'map']+=dt;
    if(now-(q.saved||0)>20000){q.saved=now;save(Q,quality)}
  }
  const share_=q=>{const t=q.map+q.est+q.none||1;return[q.map,q.est,q.none].map(v=>Math.round(v*100/t))};
  let expires=null;
  const left=()=>expires?Math.floor((expires-Date.now())/864e5):null;
  if(native)call('expiry').then(r=>{
    expires=r?.at||null;
    if(left()!=null&&left()<=2)setTimeout(()=>{toast(`App còn dùng được ${Math.max(0,left())} ngày. Để điện thoại gần máy Mac ở nhà để cài lại.`);speak('App sắp hết hạn, mình để điện thoại gần máy Mac ở nhà để cài lại')},6000);
  }).catch(()=>{});
  function check(){
    const row=(good,name,text)=>`<div style="background:#141d30;border-radius:18px;padding:13px;margin-bottom:9px"><b style="color:${good?'#3ee6c1':'#ffc66b'}">${good?'✓':'!'} ${name}</b><div style="color:#c3ccdd;margin-top:3px">${text}</div></div>`;
    const q=quality.find(q=>q.map+q.est+q.none>60),p=q&&share_(q),data=matchRoad&&(allWays(S).length>0),d=left();
    sheet('Kiểm tra trước chuyến đi',
      row(S.fix,'GPS',S.fix?`Đã bắt sóng, sai số khoảng ${Math.round(S.acc||0)} m`:S.running?'Đang dò sóng, ra chỗ thoáng':'Chưa bật GPS')
      +row(S.set.sound,'Âm thanh',S.set.sound?'Đang bật. Bấm nút thử bên dưới.':'Đang tắt, sẽ không nghe cảnh báo')
      +row(S.fix&&data,'Dữ liệu đường quanh đây',!S.fix?'Cần GPS mới biết':data?'Có giới hạn đã ghi quanh đây':'Chưa có, app sẽ ước tính theo luật')
      +(native?row(d==null||d>2,'Hạn dùng',d==null?'Không đọc được':`Còn ${Math.max(0,d)} ngày, tới ${new Date(expires).toLocaleDateString('vi-VN')}`):'')
      +row(p&&p[0]>=50,'Độ chính xác chuyến gần nhất',p?`${p[0]}% thời gian có biển thật hoặc Sếp đã xác nhận, ${p[1]}% ước tính, ${p[2]}% chưa biết`:'Chạy vài phút là có số đo')
      +btn('Thử loa xe','sound','',full),
      a=>{if(a==='sound'){const on=S.set.sound;S.set.sound=true;speak('Thử loa. Nghe rõ tiếng em trên loa xe là được rồi');S.set.sound=on}});
  }

  /* đồng hồ xe thường chỉ cao hơn tốc độ GPS vài cây số: cho người lái tự chỉnh số hiển thị */
  function match(){
    const v=S.set.match||0;
    sheet('Khớp đồng hồ xe',`<p style="line-height:1.6">Chạy đều ga trên đường thẳng, nhờ người ngồi cạnh so hai số. Đồng hồ xe cao hơn app bao nhiêu thì bấm cộng bấy nhiêu. Chỉ đổi số hiển thị, cảnh báo vẫn tính theo tốc độ GPS.</p><div style="font-size:60px;font-weight:800;text-align:center">${v>0?'+':''}${v} km/h</div><div style="display:flex;gap:10px">${btn('− 1','down','','flex:1')}${btn('+ 1','up','','flex:1')}</div>`,
      a=>{if(a==='up'||a==='down'){S.set.match=Math.max(-5,Math.min(10,v+(a==='up'?1:-1)));persist();render();match()}});
  }

  /* ================= bảng chọn ================= */
  /* ================= thẻ tốc độ trên màn xe: chỉ ra đang tắc ở đâu ================= */
  async function carCard(){
    const row=(good,name,text)=>`<div style="background:#141d30;border-radius:18px;padding:13px;margin-bottom:9px"><b style="color:${good?'#3ee6c1':'#ffc66b'}">${good?'✓':'!'} ${name}</b><div style="color:#c3ccdd;margin-top:3px">${text}</div></div>`;
    let s=null;if(native)try{s=await call('cardStatus')}catch(e){}
    const live=!!s?.cards?.some(c=>c==='active'||c==='stale');
    sheet('Màn hình xe',
      (s?row(s.enabled,'Quyền Hoạt động trực tiếp',s.enabled?'Đang bật':'ĐANG TẮT, nên màn xe không hiện gì. Bấm nút Mở Cài đặt, rồi bật Hoạt động trực tiếp')+(s.enabled?'':btn('Mở Cài đặt iPhone','settings','',full))
        +row(live,'Thẻ tốc độ',live?'iPhone đã tạo thẻ':s.error?'iPhone không cho tạo: '+String(s.error).replace(/</g,'&lt;'):S.running?'Chưa có thẻ, bấm nút bên dưới':'Bật GPS thì mới có thẻ')
        +row(s.car,'Kết nối xe',s.car?'Đang nối CarPlay':'Chưa thấy CarPlay')
       :row(false,'Chưa đọc được','Cần cài bản app mới qua máy Mac'))
      +'<p style="line-height:1.6">Ba dòng đều xanh mà màn xe vẫn trống: trên màn xe vào <b>Cài đặt</b>, bật <b>Hoạt động trực tiếp</b> (Live Activities) và <b>Gợi ý trên Bảng điều khiển</b>. Thẻ nằm ở Bảng điều khiển, chỗ các ô nhỏ. Muốn thấy liên tục cùng bản đồ: bấm <b>ô vuông góc dưới bên trái</b> màn xe để về Bảng điều khiển. Google Maps toàn màn hình chỉ hiện được thông báo nổi vài giây. Xe không cho app miễn phí hiện toàn màn hình.</p>'
      +btn(`Thông báo nổi (sẽ bung khung to trên đầu màn hình điện thoại): ${S.set.popup?'BẬT':'TẮT'}`,'banner','',full)
      +(S.set.popup?btn(`Nhắc tốc độ trên màn xe: ${(S.set.every??10)?`mỗi ${S.set.every??10} giây`:'TẮT'}`,'every','',full):'')
      +btn('Thử thông báo nổi (sau 8 giây)','test','',full)+btn('Tạo lại thẻ trên xe','renew','',full),
      a=>{if(a==='settings')call('openSettings').catch(()=>toast('Vào Cài đặt iPhone > Thắng GPS > bật Hoạt động trực tiếp'));
        else if(a==='test'){if(!S.running)startGps();window.testBanner&&testBanner();toast('Mở Google Maps trên màn xe, 8 giây nữa thông báo nổi lên')}
        else if(a==='every'){const e=S.set.every??10;S.set.every=e===10?30:e===30?60:e===60?0:10;persist();carCard()}
        else if(a==='banner'){S.set.popup=!S.set.popup;persist();carCard()}
        else if(a==='renew'){if(!S.running)startGps();window.renewCard&&renewCard();toast('Đã tạo lại thẻ, Sếp xem màn xe');setTimeout(carCard,1500)}});
  }

  function wrongList(){
    const list=load('thang_report_v1',[]);
    const line=r=>`${new Date(r.at).toLocaleString('vi-VN')} | ${r.lat},${r.lng} | hướng ${r.heading??'?'} | chạy ${r.speed} | app báo ${r.limit??'không có'}${r.est?' (ước tính)':''}`;
    sheet('Chỗ đã báo sai',
      (list.length?list.map(r=>`<div style="background:#141d30;border-radius:14px;padding:12px;margin-bottom:8px;font-size:15px">${new Date(r.at).toLocaleString('vi-VN')}<br>App báo ${r.limit??'không có'}${r.est?' (ước tính)':''} · đang chạy ${r.speed}<br><a style="color:#3ee6c1" href="https://maps.google.com/?q=${+r.lat},${+r.lng}">Xem trên bản đồ</a></div>`).join('')+btn('Chép để gửi cho người sửa app','copy','',full)+btn('Xoá hết','clear','',full)
      :'<p style="line-height:1.6">Chưa có chỗ nào. Đang lái thì nói "báo sai", hoặc chạm vào biển rồi bấm Báo sai.</p>'),
      async a=>{
        if(a==='copy'){const text='Chỗ báo sai Thắng GPS:\n'+list.map(line).join('\n');try{if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);toast('Đã chép.')}}catch(e){}}
        else if(a==='clear'&&confirm('Xoá hết chỗ đã báo sai?')){save('thang_report_v1',[]);wrongList()}
      });
  }
  function menu(){
    const n=todo.filter(t=>!fixes[t.k]).length;
    sheet('Học đường và chia sẻ',
      btn(`Khớp đồng hồ xe: ${(S.set.match||0)>0?'+':''}${S.set.match||0} km/h`,'match','',full)+btn('Phía trước có gì?','ahead','',full)+btn('Kẹt xe phía trước','jam','',full)+btn('Báo va chạm','crash','',full)+btn('Bản tin trước khi đi','brief','',full)+btn('Sổ chuyến đi và tiền dầu','book','',full)+btn('Màn hình xe (kiểm tra thẻ tốc độ)','car','',full)+btn('Kiểm tra trước chuyến đi','check','',full)+btn(`Xác nhận đoạn chưa rõ (${n})`,'review','',full)
      +btn('Chỗ hay vượt tốc','over','',full)+btn('Báo cáo tuần','week','',full)
      +btn(`Đường quen chạy đúng tốc độ thì bớt nhắc: ${S.set.quen!==false?'BẬT':'TẮT'} (đã quen ${window.QUEN?.count()||0} chỗ)`,'quen','',full)
      +btn(`Người nói: ${window.CLIPS?.name()||''}`,'voices','',full)
      +btn(`Báo mưa, sương phía trước: ${S.set.sky!==false?'BẬT':'TẮT'}`,'sky','',full)
      +btn(`Đọc biển bằng camera (thử nghiệm): ${S.set.signcam?'BẬT':'TẮT'}`,'signcam','',full)
      +btn(`Tự mở màn tối giản ban đêm: ${S.set.night!==false?'BẬT':'TẮT'}`,'night','',full)
      +btn(`Chỗ đã báo sai (${load('thang_report_v1',[]).length})`,'wrong','',full)+btn('Chia sẻ biển đã lưu cho bạn bè','share','',full)+btn('Nhận dữ liệu (dán nội dung đã chép)','paste','',full)+btn('Sao lưu và khôi phục','backup','',full)
      +'<p style="color:#8d9ab3;font-size:15px">Camera: gắn điện thoại nhìn thẳng ra đường, để app đang mở. Ảnh không được lưu. Dữ liệu chia sẻ có toạ độ các điểm mình đã lưu.</p>',
      (a,v,box)=>{
        if(a==='match')match();else if(a==='ahead')AHEAD.show();else if(a==='crash')CRASH.menu();else if(a==='jam')TRAFFIC.menu();else if(a==='brief')TRIP.brief();else if(a==='book')TRIP.book();else if(a==='car')carCard();else if(a==='backup')TRIP.backup();else if(a==='check')check();else if(a==='review')review();else if(a==='over')overReport();else if(a==='week'){box.remove();ACT.report()}
        else if(a==='wrong')wrongList();
        else if(a==='voices'){box.remove();CLIPS.pick()}
        else if(a==='quen'){S.set.quen=S.set.quen===false;persist();menu()}
        else if(a==='sky'){S.set.sky=S.set.sky===false;persist();menu()}
        else if(a==='share')share();else if(a==='paste'){box.remove();paste()}
        else if(a==='signcam'){S.set.signcam=!S.set.signcam;persist();camera();menu()}
        else if(a==='night'){S.set.night=S.set.night===false;persist();menu()}
      });
  }

  let tripAt=0;
  const base=window.onDrive;
  window.onDrive=()=>{
    base&&base();
    record();watchSigns();measure();
    if(S.speed>=20&&(S.est||S.limit==null))remember();
    if(S.trip&&S.trip.start!==tripAt){tripAt=S.trip.start;dismissed=false}
    const h=new Date().getHours();
    if(S.set.night!==false&&!dismissed&&!dark&&S.speed>=25&&(h>=18||h<5)&&tab==='drive'&&!overlay&&!land&&!document.getElementById('plus-sheet'))minimal(true);
  };
  setInterval(()=>{if(dark&&!S.running)minimal(false)},2000);
  ACT.minimal=()=>minimal(true);ACT.plusmenu=menu;ACT.voices=()=>CLIPS.pick();ACT.steps=()=>STEPS.show();
  window.PLUS={car:carCard,sheet,addSign,receive,seen,spots,list:()=>({todo,signs,log}),kinds:KINDS};
})();
