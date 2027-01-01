'use strict';
/* Giới hạn tốc độ bám theo từng đoạn đường (OpenStreetMap), tự tải khi xe di chuyển và lưu lại để dùng khi mất mạng. */
const RKEY='viet_speed_roads_v1';
const Roads=Object.assign({ways:[],center:null,at:null},load(RKEY,{}));
let roadBusy=false,roadTry=0,offRoad=0;
async function loadRoads(manual){
  if(roadBusy||DEMO)return;roadBusy=true;roadTry=Date.now();
  const c={lat:S.lat,lng:S.lng},a=`(around:5000,${c.lat},${c.lng})`;
  if(manual)toast('Đang tải biển báo OpenStreetMap trong 5 km...');
  try{
    const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',signal:AbortSignal.timeout(30000),body:new URLSearchParams({data:`[out:json][timeout:25];(way[highway][~"^maxspeed(:forward|:backward)?$"~"."]${a};node[highway=speed_camera]${a};);out tags geom;`})});
    if(!r.ok)throw 0;
    const ways=[];let cams=0;
    for(const el of (await r.json()).elements){
      if(el.type==='node'){cams+=merge([{type:'camera',value:0,lat:el.lat,lng:el.lon,heading:null,source:'osm'}]);continue}
      const t=el.tags,num=v=>{const n=parseInt(v);return n>=20&&n<=130?n:null};
      const f=num(t['maxspeed:forward']??t.maxspeed),b=num(t['maxspeed:backward']??t.maxspeed);
      if((f||b)&&el.geometry)ways.push({f,b,one:t.oneway==='yes',g:el.geometry.map(p=>[p.lat,p.lon])});
    }
    Object.assign(Roads,{ways,center:c,at:Date.now()});save(RKEY,Roads);
    if(manual)toast(`Đã tải ${ways.length} đoạn đường có giới hạn tốc độ, thêm ${cams} camera.`);render();
  }catch(e){if(manual)toast('Không kết nối được máy chủ OpenStreetMap. Thử lại sau.')}
  roadBusy=false;
}
/* khoảng cách (m) từ xe tới đoạn thẳng a-b và hướng của đoạn */
function segment(p,a,b){
  const k=111320,kx=k*Math.cos(p.lat*R),ax=(a[1]-p.lng)*kx,ay=(a[0]-p.lat)*k,dx=(b[1]-p.lng)*kx-ax,dy=(b[0]-p.lat)*k-ay;
  const u=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
  return{d:Math.hypot(ax+u*dx,ay+u*dy),h:(Math.atan2(dx,dy)/R+360)%360};
}
/* dữ liệu đóng sẵn trong app (web/routes.js): các tuyến hay chạy quanh Đắk Lắk, có ngay cả khi mất sóng */
const PACK=(()=>{
  const C=.02,grid={ways:new Map(),main:new Map(),areas:new Map(),spots:new Map()};
  const pairs=f=>{const g=[];for(let i=0;i<f.length;i+=2)g.push([f[i],f[i+1]]);return g};
  const add=(m,g,v)=>{const keys=new Set();for(let i=1;i<g.length;i++){const [a,b]=g[i-1],[c,d]=g[i];
    for(let x=Math.floor(Math.min(a,c)/C);x<=Math.floor(Math.max(a,c)/C);x++)for(let y=Math.floor(Math.min(b,d)/C);y<=Math.floor(Math.max(b,d)/C);y++)keys.add(x+','+y)}
    for(const k of keys)(m.get(k)||m.set(k,[]).get(k)).push(v)};
  const R_=window.ROUTES||{ways:[],main:[],areas:[]};
  for(const [f,b,one,c] of R_.ways){const g=pairs(c);add(grid.ways,g,{f:f||null,b:b||null,one:!!one,g})}
  for(const [type,one,lanes,c] of R_.main){const g=pairs(c);add(grid.main,g,{type,one:!!one,lanes,g})}
  for(const c of R_.areas){const g=pairs(c);add(grid.areas,g,g)}
  for(const [type,lat,lng] of R_.spots||[]){const k=Math.floor(lat/C)+','+Math.floor(lng/C);(grid.spots.get(k)||grid.spots.set(k,[]).get(k)).push({type,id:'r'+lat+','+lng,lat,lng})}
  /* trường học và chợ toàn quốc (web/schools.js) */
  for(const [type,list] of [['school',window.SCHOOLS],['market',window.MARKETS]])for(const [lat,lng] of list||[]){const k=Math.floor(lat/C)+','+Math.floor(lng/C);(grid.spots.get(k)||grid.spots.set(k,[]).get(k)).push({type,id:type+lat+','+lng,lat,lng})}
  return(kind,p)=>{const out=new Set(),x=Math.floor(p.lat/C),y=Math.floor(p.lng/C);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const v of grid[kind].get((x+i)+','+(y+j))||[])out.add(v);
    return[...out]};
})();
/* ---- biển sai thì sửa một chạm, app nhớ theo đúng đoạn đường và chiều đang chạy ---- */
const XKEY='thang_fix_v1';
let fixes=load(XKEY,{});
const allWays=pos=>Roads.ways.concat(Roads.trip||[],window.OFF?OFF.ways(pos):[],PACK('ways',pos));
function roadKey(pos,heading){
  let best=null;
  for(const w of allWays(pos).concat(near.roads,PACK('main',pos)))for(let i=1;i<w.g.length;i++){
    const s=segment(pos,w.g[i-1],w.g[i]);if(s.d>25||(best&&s.d>=best.d))continue;
    const fwd=angle(heading,s.h)<=35;
    if(fwd||(!w.one&&angle(heading,(s.h+180)%360)<=35))best={d:s.d,w,fwd};
  }
  if(!best)return null;
  const at=p=>p[0].toFixed(4)+','+p[1].toFixed(4),g=best.w.g;
  return at(g[0])+'|'+at(g[g.length-1])+'|'+(best.fwd?1:0);
}
function fixLimit(key,v){
  fixes[key]=v;save(XKEY,fixes);S.limit=v;S.fromRoad=true;S.est=false;S.hold=null;S.over=S.speed>v+S.set.tol;
  speak(`Em nhớ rồi, đoạn này tối đa ${v}`);toast(`Đã sửa: đoạn này tối đa ${v} km/h`);render();
}
/* "đoạn này sáu mươi" */
function voiceFix(v){
  if(!S.fix){speak('Em chưa bắt được GPS nên chưa sửa được');return}
  const key=S.heading==null?null:roadKey(S,S.heading);
  if(key)fixLimit(key,v);else quickSave('speed',v);
}
const SPOKEN={'ba mươi':30,'bốn mươi':40,'năm mươi':50,'sáu mươi':60,'bảy mươi':70,'tám mươi':80,'chín mươi':90,'một trăm':100,'một trăm mười':110,'một trăm hai mươi':120,'một trăm hai':120};
function saidLimit(text){
  const t=text.toLowerCase().normalize('NFC').replace(/[?.!,]+/g,'').replace(/ chục/g,' mươi').trim();
  const m=t.match(/^(?:em ơi )?(?:sửa (?:lại )?(?:biển |đoạn |khúc )?(?:này )?|(?:đoạn|khúc|biển)(?: đường)?(?: này)? )(?:(?:là|ghi|tối đa|được chạy|thành) )*(.+?)(?: cây(?: số)?| ki lô mét(?: trên giờ)?| km(?:\/h)?)?(?:| nha)?$/);
  if(!m)return null;
  const v=/^\d+$/.test(m[1])?+m[1]:SPOKEN[m[1]];
  return v>=30&&v<=120&&v%10===0?v:null;
}
/* chỗ bác tài bấm "Báo sai" để về xem lại */
const WKEY='thang_report_v1';
function reportWrong(){
  if(!S.fix){toast('Chưa có sóng GPS nên chưa ghi được.');return}
  const list=load(WKEY,[]);
  list.unshift({at:Date.now(),lat:+S.lat.toFixed(5),lng:+S.lng.toFixed(5),heading:S.heading==null?null:Math.round(S.heading),speed:S.speed,limit:S.limit,est:!!S.est});
  save(WKEY,list.slice(0,200));speak('Em ghi lại chỗ này rồi');toast('Đã ghi chỗ báo sai.');
}
function openFix(){
  if(!S.fix)return toast('Chưa có sóng GPS nên chưa sửa được.');
  /* chốt đoạn đường lúc vừa chạm, xe chạy thêm trong khi chọn cũng không lệch */
  const key=S.heading==null?null:roadKey(S,S.heading),box=document.createElement('div');
  box.style.cssText='position:fixed;inset:0;z-index:99;overflow:auto;background:rgba(5,8,15,.94);display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:14px;padding:20px';
  const b=(t,v,round)=>`<button data-v="${v}" style="width:${round?'29%':'90%'};height:${round?'96px':'64px'};border-radius:${round?'26px':'20px'};border:${round?'7px solid #e5352f':'0'};background:${round?'#fff':'#25314a'};color:${round?'#111':'#fff'};font:800 ${round?34:20}px inherit">${t}</button>`;
  box.innerHTML='<div style="width:100%;text-align:center;color:#fff;font-size:22px;font-weight:800">Đoạn này biển ghi bao nhiêu?</div>'
    +[40,50,60,70,80,90,100,120].map(v=>b(v,v,true)).join('')+['nopass:Cấm vượt','endpass:Hết cấm vượt','endtown:Hết khu dân cư'].map(x=>b(x.split(':')[1],x.split(':')[0])).join('')+b('Báo sai chỗ này, xem lại sau','wrong')+(key&&fixes[key]?b('Bỏ số mình đã sửa',0):'')+b('Đóng',-1);
  box.onclick=e=>{
    const kind=e.target.dataset.v;if(kind==='wrong'){box.remove();return reportWrong()}
    if(kind&&window.PLUS?.kinds[kind]){box.remove();return PLUS.addSign(kind)}
    const v=+(e.target.dataset.v??NaN);if(Number.isNaN(v))return;box.remove();
    if(v<0)return;
    if(!v){delete fixes[key];save(XKEY,fixes);S.limit=null;S.fromRoad=false;S.est=false;toast('Đã bỏ số sửa.');return render()}
    if(!key){quickSave('speed',v);return}
    fixLimit(key,v);
  };
  document.body.append(box);
}
/* ---- báo trước khi giới hạn sắp giảm hoặc sắp vô khu dân cư ---- */
let soon=null,soonCount=0,soonAt=0,townAt=0;
const ahead=(m)=>({lat:S.lat+m*Math.cos(S.heading*R)/111320,lng:S.lng+m*Math.sin(S.heading*R)/(111320*Math.cos(S.lat*R))});
function lookAhead(){
  if(S.speed<20||S.heading==null||S.limit==null||S.over)return;
  const now=Date.now();
  let found=null;
  const path=carPath(450),at=m=>{let run=0;for(let i=1;path&&i<path.length;i++){run+=dist(path[i-1],path[i]);if(run>=m)return path[i]}return ahead(m)};
  for(const m of [150,250,350]){const r=matchRoad(at(m),S.heading);if(r&&r.limit<S.limit){found={limit:r.limit,m};break}}
  if(found){
    soonCount=soon===found.limit?soonCount+1:1;soon=found.limit;
    if(soonCount>=2&&now-soonAt>90000){soonAt=now;if(!window.QUEN?.quiet('down'+found.limit,S,400))speak(`Sắp tới đoạn giảm còn ${found.limit}. Khoảng ${found.m} mét nữa`)}
    return;
  }
  soon=null;soonCount=0;
  if(S.limit<=60||now-townAt<180000)return;
  const areas=near.areas.concat(PACK('areas',S)),inTown=p=>areas.some(g=>inside(p,g));
  if(!inTown(S)&&inTown(ahead(300))){townAt=now;if(!window.QUEN?.quiet('town',S,300))speak('Sắp vào khu dân cư, mình giảm tốc từ từ')}
}
function matchRoad(pos,heading){
  let best=null;
  for(const w of allWays(pos))for(let i=1;i<w.g.length;i++){
    const s=segment(pos,w.g[i-1],w.g[i]);if(s.d>25||(best&&s.d>=best.d))continue;
    const fwd=angle(heading,s.h)<=35,back=!w.one&&angle(heading,(s.h+180)%360)<=35;
    if((fwd&&w.f)||(back&&w.b))best={d:s.d,limit:fwd?w.f:w.b};
  }
  return best;
}
/* Đường chưa gắn biển trên bản đồ: ước tính theo Thông tư 38/2024 cho ô tô con (luôn ghi rõ là ước tính) */
let near={roads:[],areas:[],spots:[],at:null},nearBusy=false,nearTry=0,estLast=null,estCount=0,estMiss=0;
async function loadNear(){
  if(nearBusy||DEMO||S.sim||Date.now()-nearTry<20000||(near.at&&dist(S,near.at)<700))return;
  nearBusy=true;nearTry=Date.now();
  const at={lat:S.lat,lng:S.lng},a=`(around:1200,${at.lat},${at.lng})`;
  try{
    const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',signal:AbortSignal.timeout(20000),body:new URLSearchParams({data:`[out:json][timeout:15];(way[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|road|track)(_link)?$"]${a};way[landuse=residential]${a};node[highway=traffic_signals]${a};node[railway=level_crossing]${a};node[traffic_calming~"^(bump|hump|table)$"]${a};node[barrier=toll_booth]${a};way[highway][bridge][lanes=1]${a};way[highway][bridge][narrow=yes]${a};nwr[amenity~"^(school|kindergarten)$"]${a};);out tags geom;`})});
    if(!r.ok)throw 0;
    const roads=[],areas=[],spots=[];
    for(const el of (await r.json()).elements){
      const t=el.tags||{},g=(el.geometry||[]).map(p=>[p.lat,p.lon]);
      const spot=t.highway==='traffic_signals'?'light':t.railway==='level_crossing'?'rail':t.traffic_calming?'bump':t.barrier==='toll_booth'?'toll':/^(school|kindergarten)$/.test(t.amenity)?'school':t.bridge&&(t.lanes==='1'||t.narrow==='yes')?'bridge':null;
      if(spot){
        const b=el.bounds,lat=el.lat??(b?(b.minlat+b.maxlat)/2:g[0]?.[0]),lng=el.lon??(b?(b.minlon+b.maxlon)/2:g[0]?.[1]);
        if(lat!=null)spots.push({type:spot,id:el.type+el.id,lat,lng});
        if(spot==='bridge'&&g.length)roads.push({type:t.highway,one:t.oneway==='yes',lanes:1,g});
      }else if(!g.length)continue;
      else if(t.highway)roads.push({name:t.name||t.ref,type:t.highway.replace('_link',''),one:t.oneway==='yes',lanes:parseInt(t.lanes)||0,g});
      else areas.push(g);
    }
    near={roads,areas,spots,at};
  }catch(e){}
  nearBusy=false;
}
/* ---- chỉ báo điểm nằm trên chính con đường đang chạy, ở phía trước (không đo đường chim bay) ---- */
const roadSet=pos=>near.at&&dist(pos,near.at)<1200?near.roads:PACK('main',pos).concat(allWays(pos));
/* dò đường phía trước: bám đoạn xe đang đứng, tới ngã rẽ thì đi tiếp theo đường cùng tên hoặc thẳng nhất */
function roadPath(pos,heading,range){
  const roads=roadSet(pos),at=p=>({lat:p[0],lng:p[1]});
  let cur=null;
  for(const w of roads)for(let i=1;i<w.g.length;i++){
    const s=segment(pos,w.g[i-1],w.g[i]);if(s.d>30)continue;
    for(const step of w.one?[1]:[1,-1]){
      const off=angle(heading,step>0?s.h:(s.h+180)%360),score=s.d+off*.4;
      if(off<=45&&(!cur||score<cur.score))cur={score,w,step,i:step>0?i:i-1,a:w.g[i-1],b:w.g[i]};
    }
  }
  if(!cur)return null;
  /* chiếu vị trí xe lên đoạn đường đang chạy */
  const kx=111320*Math.cos(pos.lat*R),ax=(cur.a[1]-pos.lng)*kx,ay=(cur.a[0]-pos.lat)*111320,dx=(cur.b[1]-pos.lng)*kx-ax,dy=(cur.b[0]-pos.lat)*111320-ay;
  const u=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
  const path=[at([cur.a[0]+(cur.b[0]-cur.a[0])*u,cur.a[1]+(cur.b[1]-cur.a[1])*u])],used=new Set();
  let {w,step,i}=cur,len=0,head=heading;
  while(w&&len<range&&path.length<600){
    used.add(w);
    for(;i>=0&&i<w.g.length&&len<range;i+=step){
      const p=at(w.g[i]),last=path[path.length-1],d=dist(last,p);
      if(d>1){head=bearing(last,p);len+=d;path.push(p)}
    }
    if(len>=range)break;
    const end=path[path.length-1];
    let next=null;
    for(const o of roads){
      if(used.has(o))continue;
      for(let j=0;j<o.g.length;j++){
        if(dist(end,at(o.g[j]))>4)continue;
        for(const s of o.one?[1]:[1,-1]){
          let k=j+s;while(o.g[k+s]&&dist(end,at(o.g[k]))<15)k+=s;
          if(!o.g[k])continue;
          const turn=angle(head,bearing(end,at(o.g[k]))),score=turn-(w.name&&o.name===w.name?30:0);
          if(turn<=60&&(!next||score<next.score))next={score,w:o,step:s,i:j+s};
        }
      }
    }
    if(!next)break;
    ({w,step,i}=next);
  }
  return path;
}
/* khoảng cách dọc theo đường (s) và độ lệch ngang (d) của một điểm so với đường đi */
function onPath(path,p){
  let best=null,run=0;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],kx=111320*Math.cos(p.lat*R),ax=(a.lng-p.lng)*kx,ay=(a.lat-p.lat)*111320,dx=(b.lng-a.lng)*kx,dy=(b.lat-a.lat)*111320,len=Math.hypot(dx,dy);
    const u=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(len*len||1))),d=Math.hypot(ax+u*dx,ay+u*dy);
    if(!best||d<best.d)best={d,s:run+u*len};
    run+=len;
  }
  return best;
}
let pathMemo={key:''};
function carPath(range){
  const key=[S.lat,S.lng,S.heading,near.at?.lat,navi?.at].join();
  if(pathMemo.key===key&&pathMemo.range>=range)return pathMemo.path;
  let path=null;
  /* đang dẫn đường thì đi theo đúng tuyến đã chọn */
  if(navi?.line?.length>1){
    let at=-1,best=40;
    for(let i=1;i<navi.line.length;i++){const s=segment(S,navi.line[i-1],navi.line[i]);if(s.d<best&&angle(S.heading,s.h)<=60){best=s.d;at=i}}
    if(at>0){path=[{lat:S.lat,lng:S.lng}];let len=0;for(let i=at;i<navi.line.length&&len<range;i++){const p={lat:navi.line[i][0],lng:navi.line[i][1]};len+=dist(path[path.length-1],p);path.push(p)}}
  }
  path=path||roadPath(S,S.heading,range);
  pathMemo={key,range,path};return path;
}
/* GPS chậm chừng một giây: trừ quãng xe đã chạy thêm trong lúc đó */
const lagged=s=>Math.max(10,s-S.speed/3.6*2);
/* trả về số mét dọc đường tới điểm p; null nếu p ở sau lưng, ở đường khác hoặc chưa biết hướng.
   tol: điểm được lệch tim đường bao nhiêu mét */
function roadHit(p,tol,range){
  if(S.heading==null||dist(S,p)>range+tol)return null;
  const path=carPath(range+100);
  if(!path||path.length<2){
    /* bản đồ chưa có đường ở đây: chỉ nhận điểm nằm trong dải hẹp thẳng trước đầu xe */
    const d=dist(S,p),a=angle(S.heading,bearing(S,p))*R,s=d*Math.cos(a);
    return s>=15&&s<=range&&d*Math.sin(a)<=Math.min(tol,40)?lagged(s):null;
  }
  const h=onPath(path,p);
  if(!h||h.d>tol||h.s<15||h.s>range)return null;
  /* điểm nằm xa mặt đường (trường, chợ): nếu có đường khác sát nó hơn hẳn thì nó thuộc đường kia */
  if(h.d>30)for(const w of roadSet(S))for(let i=1;i<w.g.length;i++)if(segment(p,w.g[i-1],w.g[i]).d<h.d-25)return null;
  return lagged(h.s);
}

/* đèn giao thông, đường sắt, gờ giảm tốc, trạm thu phí, trường học phía trước */
const SPOT={
  light:['traffic-cone','Đèn giao thông phía trước','Chú ý phía trước có đèn giao thông, mình chạy chậm lại',0],
  rail:['triangle-alert','Đường sắt phía trước','Chú ý sắp qua đường sắt, mình dừng quan sát',0],
  bump:['triangle-alert','Gờ giảm tốc phía trước','Chú ý phía trước có gờ giảm tốc',0],
  toll:['triangle-alert','Trạm thu phí phía trước','Sắp tới trạm thu phí',0],
  bridge:['triangle-alert','Cầu hẹp phía trước','Phía trước có cầu hẹp, mình giảm tốc nhường xe',0],
  school:['triangle-alert','Trường học phía trước','Chú ý khu vực trường học, mình chạy chậm thôi',120],
  market:['triangle-alert','Chợ phía trước','Chú ý khu vực chợ đông người, mình chạy chậm thôi',120]};
const spotSaid={};
function spotAlert(){
  if(S.speed<10||S.heading==null)return;
  /* báo sớm đủ để nghe hết câu vẫn còn chừng 10 giây: 40 km/h khoảng 180 m, 60 km/h khoảng 270 m */
  const reach=Math.max(150,Math.min(S.speed*4.5,350)),now=Date.now();
  let best=null,d0=Infinity,school=null,ds=Infinity;
  for(const p of nearSpots(S)){
    const busy=p.type==='school'||p.type==='market';
    /* điểm trường, chợ trên bản đồ là giữa khuôn viên; cổng và người qua đường có từ trước đó chừng 50 m */
    let d=roadHit(p,busy?80:25,busy?reach+50:reach);
    if(d==null)continue;
    if(busy)d=Math.max(10,d-50);
    if(busy&&d<ds){school=p;ds=d}
    if(d<d0){best=p;d0=d}
  }
  /* trường học và chợ được ưu tiên: không để đèn hay gờ gần hơn che mất, đang vượt tốc càng phải nhắc */
  if(school&&(S.near?.type!=='camera'||ds<S.nearDist)){S.near={...school,heading:null};S.nearDist=ds}
  else if(best&&d0<S.nearDist){S.near={...best,heading:null};S.nearDist=d0}
  const due=p=>p&&now-(spotSaid[p.id]||0)>=120000&&now-(spotSaid[p.type]||0)>=15000; /* chờ lâu thì tới sát mới nói, thành trễ */
  const say=due(school)?school:!S.over&&due(best)?best:null;
  if(!say)return;
  const d=say===school?ds:d0;
  spotSaid[say.id]=spotSaid[say.type]=now;if(say.type==='rail'||!window.QUEN?.quiet(say.type,say))speak(d>=40?`Còn ${Math.round(d/10)*10} mét. ${SPOT[say.type][2]}`:SPOT[say.type][2]);
}
const nearSpots=pos=>(near.spots||[]).concat(window.OFF?OFF.spots(pos):[],PACK('spots',pos));
function inside(p,g){
  let hit=false;
  for(let i=0,j=g.length-1;i<g.length;j=i++){const [a,b]=g[i],[c,d]=g[j];if((b>p.lng)!==(d>p.lng)&&p.lat<(c-a)*(p.lng-b)/(d-b)+a)hit=!hit}
  return hit;
}
function estimate(pos,heading,reach=25){
  let best=null,around=0;
  const live=near.at&&dist(pos,near.at)<1200;
  const roads=live?near.roads:PACK('main',pos),areas=live?near.areas:PACK('areas',pos);
  for(const w of roads){
    let close=Infinity;
    for(let i=1;i<w.g.length;i++){
      const s=segment(pos,w.g[i-1],w.g[i]);close=Math.min(close,s.d);
      if(s.d<=reach&&(!best||s.d<best.d)&&(heading==null||angle(heading,s.h)<=35||(!w.one&&angle(heading,(s.h+180)%360)<=35)))best={d:s.d,w};
    }
    if(close<=150)around++;
  }
  if(!best)return null;
  const w=best.w,dual=w.one&&(w.lanes>=2||(!w.lanes&&(w.type==='trunk'||w.type==='primary')));
  /* không chắc thì lấy mức thấp: đường nhỏ, trong khu dân cư, hoặc nhiều ngã rẽ quanh xe */
  const town=['residential','living_street','service','unclassified','road','track'].includes(w.type)||around>=5||areas.some(g=>inside(pos,g))||(!live&&!['motorway','trunk','primary'].includes(w.type));
  return town?(dual?60:50):(dual?90:80);
}
/* Đang đỗ hoặc bò chậm: chưa biết hướng, vẫn cho biết giới hạn đường sát bên (lấy chiều thấp hơn) */
function idleLimit(){
  if(S.limit!=null||S.hold||!S.fix)return;
  let best=null;
  for(const w of allWays(S))for(let i=1;i<w.g.length;i++){
    const d=segment(S,w.g[i-1],w.g[i]).d,v=Math.min(w.f||999,w.b||999);
    if(d<=40&&v<999&&(!best||d<best.d))best={d,v};
  }
  if(best){S.limit=best.v;S.fromRoad=true;S.est=false;return}
  const e=estimate(S,null,40);
  /* đứng yên hoặc bò chậm: đã đoán thì đoán mức thấp */
  if(e!=null){S.limit=e>=90?60:e>=80?50:e;S.est=true}
}
function followRoad(){
  if((!Roads.center||dist(S,Roads.center)>3000)&&Date.now()-roadTry>60000&&!S.sim)loadRoads();
  loadNear();
  if(S.speed<10||S.heading==null)return idleLimit();
  if(S.hold&&dist(S,S.hold)<2000)return; /* biển do mình lưu được ưu tiên trong 2 km */
  if(S.hold){S.hold=null;S.limit=null}
  const key=roadKey(S,S.heading);
  if(key&&fixes[key]){S.limit=fixes[key];S.fromRoad=true;S.est=false;offRoad=0;lookAhead();return}
  const m=matchRoad(S,S.heading);
  if(m){S.limit=m.limit;S.fromRoad=true;S.est=false;offRoad=0;lookAhead();return}
  if(S.fromRoad){if(++offRoad<5)return;S.limit=null;S.fromRoad=false}
  if(S.limit!=null&&!S.est)return;
  const e=estimate(S,S.heading);
  if(e==null){if(S.est&&++estMiss>=5){S.limit=null;S.est=false}return}
  estMiss=0;estCount=e===estLast?estCount+1:1;estLast=e;
  if(S.limit==null||estCount>=4){S.limit=e;S.est=true}
  lookAhead();
}
