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
function matchRoad(pos,heading){
  let best=null;
  for(const w of Roads.ways.concat(Roads.trip||[],window.OFF?OFF.ways(pos):[]))for(let i=1;i<w.g.length;i++){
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
    const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',signal:AbortSignal.timeout(20000),body:new URLSearchParams({data:`[out:json][timeout:15];(way[highway~"^(trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|road|track)(_link)?$"]${a};way[landuse=residential]${a};node[highway=traffic_signals]${a};node[railway=level_crossing]${a};node[traffic_calming~"^(bump|hump|table)$"]${a};node[barrier=toll_booth]${a};nwr[amenity~"^(school|kindergarten)$"]${a};);out tags geom;`})});
    if(!r.ok)throw 0;
    const roads=[],areas=[],spots=[];
    for(const el of (await r.json()).elements){
      const t=el.tags||{},g=(el.geometry||[]).map(p=>[p.lat,p.lon]);
      const spot=t.highway==='traffic_signals'?'light':t.railway==='level_crossing'?'rail':t.traffic_calming?'bump':t.barrier==='toll_booth'?'toll':/^(school|kindergarten)$/.test(t.amenity)?'school':null;
      if(spot){
        const b=el.bounds,lat=el.lat??(b?(b.minlat+b.maxlat)/2:g[0]?.[0]),lng=el.lon??(b?(b.minlon+b.maxlon)/2:g[0]?.[1]);
        if(lat!=null)spots.push({type:spot,id:el.type+el.id,lat,lng});
      }else if(!g.length)continue;
      else if(t.highway)roads.push({type:t.highway.replace('_link',''),one:t.oneway==='yes',lanes:parseInt(t.lanes)||0,g});
      else areas.push(g);
    }
    near={roads,areas,spots,at};
  }catch(e){}
  nearBusy=false;
}
/* đèn giao thông, đường sắt, gờ giảm tốc, trạm thu phí, trường học phía trước */
const SPOT={
  light:['traffic-cone','Đèn giao thông phía trước','Chú ý phía trước có đèn giao thông, mình chạy chậm lại',0],
  rail:['triangle-alert','Đường sắt phía trước','Chú ý sắp qua đường sắt, mình dừng quan sát',0],
  bump:['triangle-alert','Gờ giảm tốc phía trước','Chú ý phía trước có gờ giảm tốc',0],
  toll:['triangle-alert','Trạm thu phí phía trước','Sắp tới trạm thu phí',0],
  school:['triangle-alert','Trường học phía trước','Chú ý khu vực trường học, mình chạy chậm thôi',120]};
const spotSaid={};
function spotAlert(){
  if(S.speed<15||S.heading==null)return;
  const reach=Math.max(150,Math.min(S.speed*4,350)),now=Date.now();
  let best=null,d0=Infinity;
  for(const p of (near.spots||[]).concat(window.OFF?OFF.spots(S):[])){
    const d=dist(S,p),side=SPOT[p.type][3];
    /* trường học nằm lệch bên đường nên cho góc nhìn rộng hơn */
    if(d>reach||d<15||angle(S.heading,bearing(S,p))>(side?50:25)||d>=d0)continue;
    best=p;d0=d;
  }
  if(!best)return;
  if(d0<S.nearDist){S.near={...best,heading:null};S.nearDist=d0}
  /* một ngã tư có nhiều đèn, một trường có nhiều dãy: mỗi loại chỉ nhắc một lần trong 45 giây */
  if(now-(spotSaid[best.id]||0)<120000||now-(spotSaid[best.type]||0)<45000||S.over)return;
  spotSaid[best.id]=spotSaid[best.type]=now;speak(SPOT[best.type][2]);
}
function inside(p,g){
  let hit=false;
  for(let i=0,j=g.length-1;i<g.length;j=i++){const [a,b]=g[i],[c,d]=g[j];if((b>p.lng)!==(d>p.lng)&&p.lat<(c-a)*(p.lng-b)/(d-b)+a)hit=!hit}
  return hit;
}
function estimate(pos,heading){
  let best=null,around=0;
  for(const w of near.roads){
    let close=Infinity;
    for(let i=1;i<w.g.length;i++){
      const s=segment(pos,w.g[i-1],w.g[i]);close=Math.min(close,s.d);
      if(s.d<=25&&(!best||s.d<best.d)&&(angle(heading,s.h)<=35||(!w.one&&angle(heading,(s.h+180)%360)<=35)))best={d:s.d,w};
    }
    if(close<=150)around++;
  }
  if(!best)return null;
  const w=best.w,dual=w.one&&(w.lanes>=2||(!w.lanes&&(w.type==='trunk'||w.type==='primary')));
  /* không chắc thì lấy mức thấp: đường nhỏ, trong khu dân cư, hoặc nhiều ngã rẽ quanh xe */
  const town=['residential','living_street','service','unclassified','road','track'].includes(w.type)||around>=5||near.areas.some(g=>inside(pos,g));
  return town?(dual?60:50):(dual?90:80);
}
function followRoad(){
  if((!Roads.center||dist(S,Roads.center)>3000)&&Date.now()-roadTry>60000&&!S.sim)loadRoads();
  loadNear();
  if(S.speed<10||S.heading==null)return;
  if(S.hold&&dist(S,S.hold)<2000)return; /* biển do mình lưu được ưu tiên trong 2 km */
  if(S.hold){S.hold=null;S.limit=null}
  const m=matchRoad(S,S.heading);
  if(m){S.limit=m.limit;S.fromRoad=true;S.est=false;offRoad=0;return}
  if(S.fromRoad){if(++offRoad<5)return;S.limit=null;S.fromRoad=false}
  if(S.limit!=null&&!S.est)return;
  const e=estimate(S,S.heading);
  if(e==null){if(S.est&&++estMiss>=5){S.limit=null;S.est=false}return}
  estMiss=0;estCount=e===estLast?estCount+1:1;estLast=e;
  if(S.limit==null||estCount>=4){S.limit=e;S.est=true}
}
