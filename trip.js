'use strict';
/* 5.7: sao lưu tự động, bản tin trước khi đi, sổ chuyến đi và tiền xăng. */
(()=>{
  const sheet=(...a)=>PLUS.sheet(...a);
  const C=window.Capacitor,native=!!C?.isNativePlatform?.();
  const call=(p,m,o)=>C.nativePromise(p,m,o||{});
  const full='width:100%;margin-top:10px';
  const btn=(text,act,extra=full)=>`<button data-a="${act}" style="border:0;border-radius:18px;background:#25314a;color:#fff;font:800 18px inherit;padding:16px 10px;${extra}">${text}</button>`;
  const input=(id,label,value,mode='text')=>`<label style="display:block;margin-top:10px;color:#8d9ab3;font-size:15px">${label}<input id="${id}" value="${esc(String(value??''))}" inputmode="${mode}" style="display:block;width:100%;box-sizing:border-box;margin-top:5px;border:2px solid #34466a;border-radius:14px;background:#121b2e;color:#fff;padding:13px;font:700 18px inherit"></label>`;
  const card=html=>`<div style="background:#141d30;border-radius:20px;padding:14px;margin-bottom:10px">${html}</div>`;
  const share=async(title,text)=>{try{if(navigator.share)await navigator.share({title,text});else{await navigator.clipboard.writeText(text);toast('Đã chép.')}}catch(e){}};

  /* ================= 6. sao lưu tự động (không kèm khoá AI hay mật khẩu) ================= */
  const KEYS=['viet_speed_alert_points_v1','viet_speed_alert_trip_history_v1','viet_speed_settings_v2','thang_police_v1','thang_notes_v1','thang_gps_car_v1','thang_fix_v1','thang_signs_v1','thang_todo_v1','thang_over_v1','thang_quality_v1','thang_log_v1','thang_fuel_v1','thang_sos_v1','thang_report_v1','thang_quen_v1'];
  const FILE='ThangGPS-saoluu.json';
  const snapshot=()=>{
    const data={};for(const k of KEYS){const v=localStorage.getItem(k);if(v!=null)data[k]=v}
    return{app:'ThangGPSBackup',at:Date.now(),data};
  };
  /* máy vừa cài lại còn trống thì đừng ghi đè bản sao lưu tốt */
  const worth=d=>['viet_speed_alert_points_v1','thang_fix_v1','thang_signs_v1','thang_log_v1','thang_notes_v1','thang_sos_v1','thang_report_v1'].some(k=>d.data[k]&&d.data[k].length>2);
  let last='';
  async function backup(){
    if(!native||DEMO)return false;
    const d=snapshot(),body=JSON.stringify(d.data);
    if(!worth(d)||body===last)return false;
    try{await call('Filesystem','writeFile',{path:FILE,directory:'DOCUMENTS',data:JSON.stringify(d),encoding:'utf8'});last=body;localStorage.setItem('thang_backup_at',String(d.at));return true}catch(e){return false}
  }
  function restore(text){
    let d;
    try{d=JSON.parse(text);if(d.app!=='ThangGPSBackup')throw 0;for(const k of KEYS)if(d.data[k]!=null)JSON.parse(d.data[k])}catch(e){return toast('Không phải bản sao lưu Thắng GPS.')}
    const box=sheet('Khôi phục bản sao lưu',`<p>Bản lưu lúc ${new Date(d.at).toLocaleString('vi-VN')}. Khôi phục sẽ thay biển đã lưu, sổ chuyến và cài đặt hiện tại.</p>`+btn('Khôi phục','yes'),a=>{
      if(a!=='yes')return;
      for(const k of KEYS)if(typeof d.data[k]==='string')localStorage.setItem(k,d.data[k]);
      box.remove();location.reload();
    });
  }
  function backupSheet(){
    const at=+localStorage.getItem('thang_backup_at');
    sheet('Sao lưu',card(`Lần tự sao lưu gần nhất: <b>${at?new Date(at).toLocaleString('vi-VN'):'chưa có'}</b><div style="color:#8d9ab3;margin-top:6px;font-size:15px">Tệp ${FILE} nằm trong ứng dụng Tệp, mục Trên iPhone, Thắng GPS. Xoá app là mất tệp này, nên thỉnh thoảng bấm gửi ra ngoài.</div>`)
      +btn('Gửi bản sao lưu ra ngoài (Zalo, Tệp…)','send')+btn('Khôi phục từ tệp trên máy','file')+btn('Khôi phục từ nội dung đã chép','paste'),
      async a=>{
        if(a==='send')share('Sao lưu Thắng GPS',JSON.stringify(snapshot()));
        else if(a==='file'){try{restore((await call('Filesystem','readFile',{path:FILE,directory:'DOCUMENTS',encoding:'utf8'})).data)}catch(e){toast('Chưa có tệp sao lưu trên máy.')}}
        else if(a==='paste'){try{restore(await navigator.clipboard.readText())}catch(e){toast('iPhone chưa cho dán.')}}
      });
  }

  /* ================= 8. sổ chuyến đi và tiền xăng ================= */
  let trips=load('thang_log_v1',[]);
  const fuel=Object.assign({use:8.5,price:''},load('thang_fuel_v1',{}));
  function collect(){
    let changed=false;
    for(const t of S.trips){
      if(!t.end||t.km<.5)continue;
      const old=trips.find(x=>x.start===t.start);
      if(!old){trips.push({start:t.start,end:t.end,km:t.km,max:t.max,over:t.over});changed=true}
      else if(t.km>old.km){Object.assign(old,{end:t.end,km:t.km,max:t.max,over:t.over});changed=true}
    }
    if(changed){trips=trips.sort((a,b)=>b.start-a.start).slice(0,3000);save('thang_log_v1',trips)}
  }
  const month=d=>{const x=new Date(d);return`${x.getMonth()+1}/${x.getFullYear()}`};
  const money=n=>Math.round(n).toLocaleString('vi-VN')+' đ';
  const price=()=>+fuel.price||window.FUEL?.price()||0; /* để trống thì lấy giá hôm nay */
  function totals(m){
    const list=trips.filter(t=>month(t.start)===m),km=list.reduce((a,t)=>a+t.km,0),litre=km*(+fuel.use||0)/100;
    return{list,km,litre,hours:list.reduce((a,t)=>a+(t.end-t.start),0)/36e5,cost:price()?litre*price():null,over:list.reduce((a,t)=>a+(t.over||0),0)};
  }
  const csv=m=>{const x=totals(m);return`Sổ chuyến tháng ${m}\nNgày;Giờ đi;Giờ đến;Km;Vượt tốc\n`+x.list.map(t=>[new Date(t.start).toLocaleDateString('vi-VN'),new Date(t.start).toLocaleTimeString('vi-VN'),new Date(t.end).toLocaleTimeString('vi-VN'),vn(t.km),t.over||0].join(';')).join('\n')+`\nTổng ${vn(x.km)} km; dầu ước tính ${vn(x.litre)} lít${x.cost!=null?'; khoảng '+money(x.cost):''}`};
  function book(picked){
    collect();
    const months=[...new Set([month(Date.now()),...trips.map(t=>month(t.start))])],m=picked||months[0],x=totals(m);
    const box=sheet('Sổ chuyến đi',
      `<div style="display:flex;gap:8px;overflow:auto;margin-bottom:10px">${months.slice(0,12).map(k=>btn('Tháng '+k,'m:'+k,'flex:none;'+(k===m?'background:#1a73e8':''))).join('')}</div>`
      +card(`<div style="font-size:30px;font-weight:800">${vn(x.km)} km</div><div style="color:#c3ccdd">${x.list.length} chuyến · ${vn(x.hours)} giờ · ${x.over} lần vượt tốc</div><div style="color:#ffc66b;margin-top:6px">Dầu ước tính ${vn(x.litre)} lít${x.cost!=null?' · khoảng '+money(x.cost):' · nhập giá dầu để tính tiền'}</div>`)
      +input('tk-use','Xe ăn bao nhiêu lít / 100 km',fuel.use,'decimal')+input('tk-price','Giá dầu (để trống = lấy giá hôm nay)',fuel.price,'numeric')+btn('Lưu và tính lại','save')+btn('Gửi sổ tháng này','send')
      +'<div style="margin-top:14px">'+x.list.slice(0,60).map(t=>card(`<b>${new Date(t.start).toLocaleString('vi-VN',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'})}</b> · ${vn(t.km)} km · ${Math.max(1,Math.round((t.end-t.start)/60000))} phút`)).join('')+'</div>',
      a=>{
        if(a.startsWith('m:'))return book(a.slice(2));
        if(a==='send')return share('Sổ chuyến đi',csv(m));
        const num=id=>box.querySelector(id).value.replace(/[^\d.,]/g,'');
        fuel.use=parseFloat(num('#tk-use').replace(',','.'))||8.5;fuel.price=+num('#tk-price').replace(/[.,]/g,'')||'';save('thang_fuel_v1',fuel);book(m);
      });
  }

  /* ================= 7. bản tin trước khi đi ================= */
  const get=async u=>{const r=await fetch(u,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw 0;return r.json()};
  const at=([lat,lng])=>({lat,lng});
  const along=line=>{const km=[0];for(let i=1;i<line.length;i++)km.push(km[i-1]+dist(at(line[i-1]),at(line[i]))/1000);return km};
  /* lấy mẫu đều theo quãng đường */
  function sample(line,n){
    const km=along(line),total=km.at(-1),out=[];let j=0;
    for(let i=0;i<n;i++){const d=total*i/(n-1);while(j<km.length-1&&km[j]<d)j++;out.push({p:line[j],km:d})}
    return out;
  }
  async function slopes(line){
    const pts=sample(line,100),j=await get(`https://api.open-meteo.com/v1/elevation?latitude=${pts.map(x=>x.p[0].toFixed(4)).join(',')}&longitude=${pts.map(x=>x.p[1].toFixed(4)).join(',')}`);
    return descents(pts.map((x,i)=>({km:x.km,h:j.elevation[i]})));
  }
  /* đoạn đổ dốc: xuống từ 200 m trở lên, trung bình ít nhất 3% */
  function descents(p){
    const out=[];
    for(let i=0;i<p.length-1;){
      let end=0;
      /* đi tiếp khi còn đang xuống; lấy đoạn xa nhất vẫn đủ dốc, khúc bằng phía sau không làm loãng */
      for(let j=i+1;j<p.length&&p[j].h<=p[j-1].h+10;j++){
        const drop=p[i].h-p[j].h,len=p[j].km-p[i].km;
        if(p[i+1].h<p[i].h-10&&drop>=200&&len>0&&drop/(len*1000)>=.03)end=j;
      }
      if(end){out.push({from:p[i].km,len:p[end].km-p[i].km,drop:p[i].h-p[end].h});i=end}else i++;
    }
    return out;
  }
  function police(line){
    const pts=sample(line,Math.min(1500,Math.max(2,Math.ceil(along(line).at(-1)*5))));
    return(window.POLICE||[]).concat(load('thang_police_v1',[]).map(m=>({r:400,p:[[m.lat,m.lng]]}))).filter(z=>z.p.some(q=>pts.some(x=>Math.abs(x.p[0]-q[0])<.004&&Math.abs(x.p[1]-q[1])<.004))).length;
  }
  async function sky(line){
    const pts=[line[0],line[Math.floor(line.length/2)],line.at(-1)];
    const list=await Promise.all(pts.map(p=>get(`https://api.open-meteo.com/v1/forecast?latitude=${p[0].toFixed(1)}&longitude=${p[1].toFixed(1)}&current=temperature_2m&hourly=precipitation_probability&forecast_hours=8`)));
    const rain=list.map(j=>Math.max(...j.hourly.precipitation_probability));
    const where=['lúc xuất phát','giữa đường','ở nơi đến'],wet=where.filter((_,i)=>rain[i]>=50);
    return`Nơi đến khoảng ${Math.round(list[2].current.temperature_2m)} độ. ${wet.length?'Dễ có mưa '+wet.join(', ')+'.':'Ít khả năng mưa.'}`;
  }
  async function extras(line){
    let text='';
    try{const d=await slopes(line);text+=d.length?` Có ${d.length} đoạn đổ dốc dài, đoạn đầu cách đây khoảng ${Math.round(d[0].from)} cây số, dài ${Math.max(1,Math.round(d[0].len))} cây, nhớ về số thấp.`:' Em không thấy đoạn đổ dốc dài nào.'}catch(e){}
    const n=police(line);
    text+=n?` Có ${n} khu vực công an hay kiểm tra trên đường.`:' Em không có thông tin chốt nào trên đường, danh sách của em ít.';
    return text;
  }
  async function brief(name){
    if(!S.fix)return toast('Bật GPS trước để em biết mình đi từ đâu.');
    toast('Đang xem tuyến đường...');
    try{
      const g=await get(`https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&countryCode=VNM&maxLocations=1&location=${S.lng},${S.lat}&singleLine=${encodeURIComponent(name)}`),c=g.candidates?.[0];
      if(!c)return toast('Em không tìm ra nơi này.');
      const r=(await get(`https://router.project-osrm.org/route/v1/driving/${S.lng},${S.lat};${c.location.x},${c.location.y}?overview=full&geometries=geojson`)).routes[0];
      const line=r.geometry.coordinates.map(([x,y])=>[y,x]),min=Math.round(r.duration/60);
      const cams=(window.CAMS||[]).filter(k=>sample(line,400).some(x=>Math.abs(x.p[0]-k[0])<.003&&Math.abs(x.p[1]-k[1])<.003)).length;
      let text=`Đi ${name}: ${Math.round(r.distance/1000)} cây số, khoảng ${min>=60?Math.floor(min/60)+' giờ ':''}${min%60} phút. `;
      try{text+=await sky(line)}catch(e){text+='Em chưa xem được thời tiết.'}
      text+=await extras(line)+` Em biết ${cams} camera trên tuyến, danh sách chưa đủ.`;
      sheet('Bản tin trước khi đi',card(`<div style="line-height:1.6">${esc(text)}</div>`)+btn('Đọc lại','say'),()=>speak(text));
      speak(text);
    }catch(e){toast('Chưa lấy được bản tin, kiểm tra mạng rồi thử lại.')}
  }
  function briefSheet(){
    const box=sheet('Bản tin trước khi đi',input('tk-to','Đi đâu?','')+btn('Xem bản tin','go'),()=>{const v=box.querySelector('#tk-to').value.trim();if(v){box.remove();brief(v)}});
  }
  /* ================= 5.9: mưa, sương mù phía trước (xem 10, 20, 30 cây số) ================= */
  const AHEAD=[10,20,30];
  /* đang dẫn đường thì theo đúng tuyến, không thì theo hướng xe đang chạy */
  function points(){
    if(navi?.line?.length>1){
      let near=0,best=Infinity;navi.line.forEach((p,i)=>{const d=dist(S,at(p));if(d<best){best=d;near=i}});
      if(best<1500){
        const line=navi.line.slice(near);if(line.length<2)return[];
        const km=along(line);
        return AHEAD.filter(d=>d<=km.at(-1)).map(d=>({km:d,p:line[km.findIndex(x=>x>=d)]}));
      }
    }
    if(S.heading==null)return[];
    return AHEAD.map(d=>({km:d,p:[S.lat+d*1000*Math.cos(S.heading*R)/111320,S.lng+d*1000*Math.sin(S.heading*R)/(111320*Math.cos(S.lat*R))]}));
  }
  /* 0 tạnh, 1 mưa nhỏ, 2 mưa to hoặc giông */
  const rainLevel=c=>[65,67,82,95,96,99].includes(c.weather_code)||c.precipitation>=1.5?2:[61,63,66,80,81].includes(c.weather_code)||c.precipitation>=.3?1:0;
  const foggy=c=>[45,48].includes(c.weather_code)||(c.visibility!=null&&c.visibility<1000);
  const told={};
  function judge(here,ahead,now=Date.now()){
    const fresh=k=>now-(told[k]||0)>30*60000;
    const fog=ahead.find(x=>foggy(x.c));
    if(fog&&!foggy(here)&&fresh('fog')){told.fog=now;return`Phía trước khoảng ${fog.km} cây số có thể có sương mù, mình bật đèn và chạy chậm`}
    const worst=Math.max(0,...ahead.map(x=>rainLevel(x.c))),mine=rainLevel(here);
    if(worst>mine&&fresh('rain'+worst)){
      told['rain'+worst]=now;if(worst===2)told.rain1=now;
      const x=ahead.find(x=>rainLevel(x.c)===worst);
      return worst===2?`Phía trước khoảng ${x.km} cây số đang mưa to, đường trơn, mình giảm tốc`:`Phía trước khoảng ${x.km} cây số có mưa, mình chạy cẩn thận`;
    }
    return null;
  }
  let skyAt=0,skyFrom=null;
  async function watchSky(){
    if(S.set.sky===false||!S.running||S.sim||!S.fix||S.speed<25)return;
    const now=Date.now();
    if(now-skyAt<120000||(now-skyAt<8*60000&&skyFrom&&dist(S,skyFrom)<8000))return;
    const pts=points();if(!pts.length)return;
    skyAt=now;skyFrom={lat:S.lat,lng:S.lng};
    const all=[[S.lat,S.lng],...pts.map(x=>x.p)];
    try{
      const j=await get(`https://api.open-meteo.com/v1/forecast?latitude=${all.map(p=>p[0].toFixed(2)).join(',')}&longitude=${all.map(p=>p[1].toFixed(2)).join(',')}&current=weather_code,precipitation,visibility`);
      const text=judge(j[0].current,pts.map((x,i)=>({km:x.km,c:j[i+1].current})));
      if(text){speak(text);toast(text)}
    }catch(e){skyAt=now-6*60000} /* mất mạng: vài phút sau hỏi lại */
  }
  setInterval(watchSky,20000);

  /* bấm dẫn đường thì bản tin cũ đọc xong, thêm phần dốc và chốt */
  const base=window.BRIEF;
  if(base)window.BRIEF=async name=>{await base(name);if(navi){const t=await extras(navi.line);speak(t.trim())}};

  setInterval(()=>{collect();backup()},60000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){collect();backup()}});
  setTimeout(()=>{collect();backup()},8000);
  window.TRIP={judge,points,watchSky,brief:briefSheet,book,backup:backupSheet,descents,extras,restore,snapshot,collect};
})();
