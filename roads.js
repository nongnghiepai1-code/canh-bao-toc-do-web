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
  for(const w of Roads.ways.concat(Roads.trip||[]))for(let i=1;i<w.g.length;i++){
    const s=segment(pos,w.g[i-1],w.g[i]);if(s.d>25||(best&&s.d>=best.d))continue;
    const fwd=angle(heading,s.h)<=35,back=!w.one&&angle(heading,(s.h+180)%360)<=35;
    if((fwd&&w.f)||(back&&w.b))best={d:s.d,limit:fwd?w.f:w.b};
  }
  return best;
}
function followRoad(){
  if((!Roads.center||dist(S,Roads.center)>3000)&&Date.now()-roadTry>60000&&!S.sim)loadRoads();
  if(S.speed<10||S.heading==null)return;
  if(S.hold&&dist(S,S.hold)<2000)return; /* biển do mình lưu được ưu tiên trong 2 km */
  S.hold=null;
  const m=matchRoad(S,S.heading);
  if(m){S.limit=m.limit;S.fromRoad=true;offRoad=0}
  else if(S.fromRoad&&++offRoad>=5){S.limit=null;S.fromRoad=false}
}
