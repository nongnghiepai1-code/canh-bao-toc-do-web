'use strict';
/* 4.1: nói để ghi nhớ · gói dùng khi mất sóng · bản tin trước chuyến · sổ xe. */
(()=>{
  const me=()=>driver()?S.set.pronoun:'bạn';
  /* đọc kể cả khi đang tắt tiếng: người lái vừa hỏi bằng giọng nói */
  const say=text=>{const on=S.set.sound;S.set.sound=true;speak(text);S.set.sound=on;toast(text)};

  /* ================= 1. NÓI ĐỂ GHI NHỚ ================= */
  const NUM=[[120,/\b120\b|một trăm hai/],[110,/\b110\b|một trăm mười/],[100,/\b100\b|một trăm/],[90,/\b90\b|chín mươi|chín chục/],[80,/\b80\b|tám mươi|tám chục/],[70,/\b70\b|bảy mươi|bảy chục/],[60,/\b60\b|sáu mươi|sáu chục/],[50,/\b50\b|năm mươi|năm chục/],[40,/\b40\b|bốn mươi|bốn chục/],[30,/\b30\b|ba mươi|ba chục/]];
  /* câu hỏi thì không ghi: "chỗ này có camera không" */
  const QUESTION=/(không|chưa|đâu|bao nhiêu|mấy|hả|nào|sao)(\s+(vậy|em|nghen|ha|thế|ta))*\s*\??$/;
  const HERE=/chỗ này|đoạn này|khúc này|ở đây|chỗ ni|đường này/;
  let lastSaved=null;
  function forget(what){
    const mine=S.points.filter(p=>p.source==='manual'&&!p.demo&&(!what||p.type===what));
    let p=mine.filter(p=>dist(S,p)<300).sort((a,b)=>dist(S,a)-dist(S,b))[0];
    if(!p&&lastSaved&&Date.now()-lastSaved.at<10*60000)p=mine.find(x=>x.id===lastSaved.id);
    if(!p)return say('Em không thấy điểm nào mình tự lưu gần đây để xoá.');
    S.points=S.points.filter(x=>x!==p);if(S.near===p)S.near=null;
    if(p.type!=='camera'){S.limit=null;S.hold=null}
    lastSaved=null;persist();render();say(`Em xoá ${p.type==='camera'?'điểm camera':p.type==='residential'?'điểm khu dân cư':'biển '+p.value} đó rồi nghen.`);
  }
  function remember(type,value){
    if(!S.fix)return say('Chưa có sóng GPS nên em chưa ghi được. Bật GPS rồi nói lại nghen.');
    const p=addPoint(type,value,S.lat,S.lng,S.speed>=10?S.heading:null);
    lastSaved={id:p.id,at:Date.now()};render();
    say(type==='camera'?`Em nhớ rồi, chỗ này có camera. Lần sau đi qua em nhắc ${me()}.`:`Em nhớ rồi, đoạn này tối đa ${value}.`);
  }
  function memory(t){
    if(QUESTION.test(t))return false;
    if(/giới hạn|hết biển|hạn chế/.test(t)&&/^(xóa|xoá|hết|bỏ)/.test(t))return false; /* lệnh cũ lo */
    if(/(xóa|xoá|bỏ).*(vừa|camera|biển|điểm)|không (có|còn) (camera|biển)/.test(t)){forget(/camera/.test(t)?'camera':/biển/.test(t)?'speed':null);return true}
    const placed=HERE.test(t),save=/^(lưu|nhớ|ghi)/.test(t);
    if(/camera|phạt nguội|bắn tốc/.test(t)&&(placed||save)){remember('camera',0);return true}
    if(/dân cư/.test(t)&&(placed||save)){remember('residential',50);return true}
    const n=NUM.find(([,r])=>r.test(t));
    if(n&&(save||/^biển/.test(t)||(placed&&/biển|tốc độ|giới hạn|tối đa|cho chạy/.test(t)))){remember('speed',n[0]);return true}
    return false;
  }

  /* ================= 2. GÓI DÙNG KHI MẤT SÓNG ================= */
  const CELL=.01,key=(a,b)=>Math.floor(a/CELL)+','+Math.floor(b/CELL);
  let packs=[],wayGrid=new Map(),spotGrid=new Map(),busy=false,tried=0;
  const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('thang-gps',1);r.onupgradeneeded=()=>r.result.createObjectStore('packs',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  async function store(mode,fn){
    const d=await db();
    return new Promise((ok,no)=>{const tx=d.transaction('packs',mode),req=fn(tx.objectStore('packs'));tx.oncomplete=()=>{d.close();ok(req?.result)};tx.onerror=()=>{d.close();no(tx.error)}});
  }
  const put=(g,k,v)=>{let s=g.get(k);if(!s)g.set(k,s=new Set());s.add(v)};
  function index(){
    wayGrid=new Map();spotGrid=new Map();
    for(const p of packs){
      for(const w of p.ways)for(let i=1;i<w.g.length;i++){
        const [a,b]=w.g[i-1],[c,d]=w.g[i];
        for(let x=Math.floor(Math.min(a,c)/CELL);x<=Math.floor(Math.max(a,c)/CELL);x++)
          for(let y=Math.floor(Math.min(b,d)/CELL);y<=Math.floor(Math.max(b,d)/CELL);y++)put(wayGrid,x+','+y,w);
      }
      for(const s of p.spots)put(spotGrid,key(s.lat,s.lng),s);
    }
  }
  function around(grid,pos,r){
    const out=new Set(),x=Math.floor(pos.lat/CELL),y=Math.floor(pos.lng/CELL);
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)for(const v of grid.get((x+i)+','+(y+j))||[])out.add(v);
    return [...out];
  }
  const covered=p=>packs.some(k=>p.lat>k.s+.08&&p.lat<k.n-.08&&p.lng>k.w+.08&&p.lng<k.e-.08&&Date.now()-k.at<30*864e5);
  /* tải ô vuông khoảng 90 km quanh một điểm */
  async function download(at,manual){
    if(busy)return;if(!manual&&covered(at))return;
    busy=true;tried=Date.now();
    const s=+(at.lat-.4).toFixed(3),n=+(at.lat+.4).toFixed(3),w=+(at.lng-.4).toFixed(3),e=+(at.lng+.4).toFixed(3),b=`(${s},${w},${n},${e})`;
    if(manual)toast('Đang tải dữ liệu quanh đây, chờ chút...');
    try{
      const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',signal:AbortSignal.timeout(150000),body:new URLSearchParams({data:`[out:json][timeout:120];(way[highway][~"^maxspeed(:forward|:backward)?$"~"."]${b};node[highway=speed_camera]${b};node[highway=traffic_signals]${b};node[railway=level_crossing]${b};node[traffic_calming~"^(bump|hump|table)$"]${b};node[barrier=toll_booth]${b};way[highway][bridge][lanes=1]${b};way[highway][bridge][narrow=yes]${b};nwr[amenity~"^(school|kindergarten)$"]${b};);out tags geom;`})});
      if(!r.ok)throw 0;
      const json=await r.json();if(json.remark&&!json.elements.length)throw 0;
      const ways=[],spots=[],cams=[],num=v=>{const x=parseInt(v);return x>=20&&x<=130?x:null},q=x=>Math.round(x*1e5)/1e5;
      for(const el of json.elements){
        const t=el.tags||{};
        if(t.highway==='speed_camera'){cams.push({type:'camera',value:0,lat:el.lat,lng:el.lon,heading:null,source:'osm'});continue}
        const spot=t.highway==='traffic_signals'?'light':t.railway==='level_crossing'?'rail':t.traffic_calming?'bump':t.barrier==='toll_booth'?'toll':/^(school|kindergarten)$/.test(t.amenity)?'school':t.bridge&&(t.lanes==='1'||t.narrow==='yes')?'bridge':null;
        if(spot){const box_=el.bounds,lat=el.lat??(box_?(box_.minlat+box_.maxlat)/2:el.geometry?.[0]?.lat),lng=el.lon??(box_?(box_.minlon+box_.maxlon)/2:el.geometry?.[0]?.lon);if(lat!=null)spots.push({type:spot,id:el.type+el.id,lat:q(lat),lng:q(lng)});continue}
        const f=num(t['maxspeed:forward']??t.maxspeed),bk=num(t['maxspeed:backward']??t.maxspeed);
        if((f||bk)&&el.geometry)ways.push({f,b:bk,one:t.oneway==='yes',g:el.geometry.map(p=>[q(p.lat),q(p.lon)])});
      }
      const pack={id:`${s},${w}`,s,n,w,e,at:Date.now(),ways,spots};
      packs=[pack,...packs.filter(p=>p.id!==pack.id)];
      for(const old of packs.splice(8))await store('readwrite',st=>st.delete(old.id));
      await store('readwrite',st=>st.put(pack));
      index();if(cams.length&&merge(cams))persist();
      if(manual){toast(`Đã tải ${ways.length} đoạn đường và ${spots.length} điểm chú ý. Mất sóng vẫn báo.`);render()}
    }catch(e){if(manual)toast('Chưa tải được, kiểm tra mạng rồi thử lại.')}
    finally{busy=false}
  }
  window.OFF={ways:p=>around(wayGrid,p,1),spots:p=>around(spotGrid,p,1),download,
    info:()=>({n:packs.length,ways:packs.reduce((a,p)=>a+p.ways.length,0),spots:packs.reduce((a,p)=>a+p.spots.length,0),here:covered(S)})};
  if(!DEMO){
    store('readonly',st=>st.getAll()).then(l=>{packs=(l||[]).sort((a,b)=>b.at-a.at);index()}).catch(()=>{});
    setInterval(()=>{if(S.running&&S.fix&&!S.sim&&!covered(S)&&Date.now()-tried>10*60000)download(S)},15000);
  }

  /* ================= 3. BẢN TIN TRƯỚC CHUYẾN ================= */
  let lastBrief='';
  function camerasOn(line){
    const all=[...(window.CAMS||[]).map(c=>({lat:c[0],lng:c[1]})),...S.points.filter(p=>p.type==='camera')];
    const lats=line.map(p=>p[0]),lngs=line.map(p=>p[1]),s=Math.min(...lats)-.002,n=Math.max(...lats)+.002,w=Math.min(...lngs)-.002,e=Math.max(...lngs)+.002;
    const hit=[];
    for(const c of all){
      if(c.lat<s||c.lat>n||c.lng<w||c.lng>e||hit.some(h=>dist(h,c)<150))continue;
      for(let i=1;i<line.length;i++)if(segment(c,line[i-1],line[i]).d<60){hit.push(c);break}
    }
    return hit.length;
  }
  async function weather(line,min){
    const pts=[line[line.length>>1],line[line.length-1]],hours=Math.min(48,Math.max(2,Math.ceil(min/60)+1));
    /* làm tròn toạ độ (~10 km) trước khi hỏi dự báo */
    const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${pts.map(p=>p[0].toFixed(1))}&longitude=${pts.map(p=>p[1].toFixed(1))}&current=weather_code,temperature_2m&hourly=precipitation_probability,weather_code&forecast_hours=${hours}`,{signal:AbortSignal.timeout(5000)});
    if(!r.ok)throw 0;
    const list=await r.json(),codes=list.flatMap(x=>[x.current.weather_code,...x.hourly.weather_code]),rain=Math.max(...list.flatMap(x=>x.hourly.precipitation_probability.map(v=>v||0)));
    const out=[`Nơi đến đang ${Math.round(list[1].current.temperature_2m)} độ`];
    if(codes.some(c=>c>=95))out.push('dọc đường có thể có giông');else if(rain>=50)out.push(`khả năng mưa ${rain} phần trăm, đường trơn`);else out.push('ít khả năng mưa');
    if(codes.some(c=>c===45||c===48))out.push('có sương mù, nhớ bật đèn');
    return out.join(', ')+'.';
  }
  async function brief(name){
    const n=navi;if(!n)return;
    const h=Math.floor(n.min/60),m=n.min%60,cams=camerasOn(n.line);
    let text=`Dạ mình đi ${name}. Quãng đường ${vn(n.km,0)} cây số, khoảng ${h?h+' giờ ':''}${m} phút. `;
    try{text+=await weather(n.line,n.min)+' '}catch(e){}
    text+=cams?`Em biết có ${cams} camera trên tuyến, danh sách chưa đủ hết đâu.`:'Em chưa biết camera nào trên tuyến, nhưng danh sách chưa đủ đâu.';
    if(n.min>=150)text+=` Đường dài, ${me()} nhớ nghỉ sau mỗi 2 tiếng.`;
    lastBrief=text;speak(text);toast(text);
    download(n.to); /* tải sẵn vùng nơi đến */
  }
  window.BRIEF=brief;

  /* nhiệt độ ngoài trời tại chỗ xe (dự báo theo khu vực), 15 phút hỏi một lần */
  let tempAt=0,tempTry=0;
  if(!DEMO)setInterval(async()=>{
    const now=Date.now();
    if(now-tempAt>3600000)S.temp=null;
    if(!S.fix||S.sim||now-tempAt<900000||now-tempTry<60000)return;
    tempTry=now;
    try{
      const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${S.lat.toFixed(1)}&longitude=${S.lng.toFixed(1)}&current=temperature_2m&temperature_unit=celsius`,{signal:AbortSignal.timeout(6000)});
      if(!r.ok)return;
      S.temp=Math.round((await r.json()).current.temperature_2m);tempAt=now;render();
    }catch(e){}
  },5000);

  /* ================= 4. SỔ XE ================= */
  const CKEY='thang_gps_car_v1';
  const car=Object.assign({dk:'',bh:'',odo:'',oil:'',every:10000,told:''},load(CKEY,{}));
  const keep=()=>save(CKEY,car);
  const days=d=>d?Math.round((new Date(d+'T00:00:00')-new Date().setHours(0,0,0,0))/864e5):null;
  const oilLeft=()=>car.odo!==''&&car.oil!==''&&+car.every>0?Math.round(+car.oil+ +car.every- +car.odo):null;
  const nf=n=>Math.round(n).toLocaleString('vi-VN');
  function items(){
    const out=[];
    for(const [k,name] of [['dk','Đăng kiểm'],['bh','Bảo hiểm xe']]){
      const d=days(car[k]);
      out.push(d==null?[name,'chưa nhập ngày',false]:d<0?[name,`đã quá hạn ${-d} ngày`,true]:[name,`còn ${d} ngày`,d<=30]);
    }
    const l=oilLeft();
    out.push(l==null?['Thay nhớt','chưa nhập số km',false]:l<0?['Thay nhớt',`đã quá ${nf(-l)} km`,true]:['Thay nhớt',`còn ${nf(l)} km`,l<=500]);
    return out;
  }
  const spoken=list=>list.map(([n,t])=>`${n} ${t}`).join('. ')+'.';
  /* cộng quãng đường đã chạy vào số km trên đồng hồ */
  let trip=0,seen=0;
  if(!DEMO)setInterval(()=>{
    const t=S.trip;if(!t||S.sim)return;
    if(t.start!==trip){trip=t.start;seen=0}
    const d=t.km-seen;if(d<.2)return;
    seen=t.km;if(car.odo!==''){car.odo=+(+car.odo+d).toFixed(1);keep()}
  },5000);
  /* mỗi ngày nhắc một lần nếu có việc sắp tới hạn */
  if(!DEMO)setTimeout(()=>{
    const today=new Date().toDateString(),due=items().filter(i=>i[2]);
    if(due.length&&car.told!==today){car.told=today;keep();speak(`${driver()?Driver()+' ơi, ':''}nhắc việc xe: ${spoken(due)}`)}
  },12000);

  V.car=()=>{
    let h=header('Sổ xe','Ford Ranger · nhắc việc định kỳ','x','carclose');
    const field=(id,label,type,y,hint='')=>C(label,96,y,36,700)+`<input id="car-${id}" class="a" type="${type}" ${type==='number'?'inputmode="numeric"':''} placeholder="${hint}" value="${esc(car[id])}" style="left:560px;top:${y-28}px;width:550px;height:106px;border:2.5px solid #34466a;border-radius:30px;padding:0 30px;font-size:40px;font-weight:700;background:#121b2e;color:#f4f7fc;color-scheme:dark">`;
    h+=box('card soft',55,304,1097,760)+field('dk','Hạn đăng kiểm','date',380)+field('bh','Hạn bảo hiểm','date',520)+field('odo','Số km trên đồng hồ','number',660,'VD 25000')+field('oil','Km lần thay nhớt cuối','number',800,'VD 20000')+field('every','Thay nhớt mỗi (km)','number',940,'10000');
    items().forEach(([n,t,due],i)=>{const y=1100+i*150;h+=box('card soft',55,y,1097,130)+C(n,110,y+38,38,400,'gray')+C(`<b>${t}</b>`,560,y+34,42,800,due?'gold':'green','width:540px;text-align:right')});
    h+=box('btn mint',55,1580,1097,130,I('volume-2',48)+'Đọc cho nghe','','data-act="carread"');
    const o=OFF.info();
    h+=C('Dùng khi mất sóng',55,1780,48,800)+C(o.n?`Đã tải ${o.n} vùng: ${o.ways} đoạn đường, ${o.spots} điểm chú ý.${o.here?' Vùng quanh đây đã có.':''}`:'Chưa tải vùng nào. App tự tải khi bật GPS và có mạng.',55,1860,32,400,'gray','width:1097px;line-height:1.5')
      +box('btn',55,1990,1097,130,I('download',48)+'Tải vùng quanh đây','','data-act="offline"');
    return[h,2500];
  };
  ACT.car=()=>go('car');ACT.carclose=()=>go(null);
  ACT.carread=()=>say(spoken(items()));
  ACT.offline=()=>S.fix?download(S,true):toast('Bật GPS trước để biết mình đang ở đâu.');
  document.addEventListener('input',e=>{const id=e.target.id;if(id?.startsWith('car-')){car[id.slice(4)]=e.target.value;car.told='';keep()}});
  document.addEventListener('focusout',e=>{if(e.target.id?.startsWith('car-'))setTimeout(render,100)});

  /* ================= lệnh giọng nói ================= */
  const base=TALK.hear;
  TALK.hear=q=>{
    const t=q.toLowerCase().trim().replace(/[.!]+$/,''),show=()=>{heard=q.charAt(0).toUpperCase()+q.slice(1);render()};
    if(memory(t)){show();return}
    if(/sổ xe|đăng kiểm|bảo hiểm|thay nhớt|thay dầu/.test(t)&&!/phạt|gần|ở đâu/.test(t)){show();return say(spoken(items()))}
    if(/bản tin|chuyến này sao|đọc lại đường/.test(t)&&lastBrief){show();return say(lastBrief)}
    return base(q);
  };
  window.EXTRA={memory,items,brief};
})();
