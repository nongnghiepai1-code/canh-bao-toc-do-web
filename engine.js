'use strict';
/* Dữ liệu + GPS + cảnh báo. Ngưỡng lấy theo SpeedAlertEngine.swift của bản iPhone. */
const DEMO = new URLSearchParams(location.search).get('demo');
const KEY='viet_speed_alert_points_v1', TKEY='viet_speed_alert_trip_history_v1', SKEY='viet_speed_settings_v2';
const load=(k,d)=>{if(DEMO)return d;try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const save=(k,v)=>{if(DEMO)return;try{localStorage.setItem(k,JSON.stringify(v))}catch(e){toast('Không lưu được: bộ nhớ trình duyệt đầy hoặc bị chặn.')}};
const S={
  points:load(KEY,[]).filter(p=>!p.demo).map(p=>({...p,source:p.source||'manual'})), trips:load(TKEY,[]),
  set:Object.assign({auto:true,tol:0,dir:true,slope:true,curve:true,rest:true,sound:true,rate:.5,name:'Thắng',pronoun:'anh',autoGps:true,theme:'auto'},load(SKEY,{})),
  running:false,speed:0,limit:null,est:false,lat:11.94187,lng:108.44666,fix:false,heading:null,acc:null,alt:null,
  near:null,nearDist:Infinity,over:false,trip:null,watch:null,sim:null
};
const persist=()=>{save(KEY,S.points.filter(p=>!p.demo));save(SKEY,S.set)};
const R=Math.PI/180;
const dist=(a,b)=>{const x=Math.sin((b.lat-a.lat)*R/2)**2+Math.cos(a.lat*R)*Math.cos(b.lat*R)*Math.sin((b.lng-a.lng)*R/2)**2;return 12742000*Math.asin(Math.min(1,Math.sqrt(x)))};
const bearing=(a,b)=>(Math.atan2(Math.sin((b.lng-a.lng)*R)*Math.cos(b.lat*R),Math.cos(a.lat*R)*Math.sin(b.lat*R)-Math.sin(a.lat*R)*Math.cos(b.lat*R)*Math.cos((b.lng-a.lng)*R))/R+360)%360;
const angle=(a,b)=>{const d=Math.abs(a-b)%360;return d>180?360-d:d};
const label=p=>p.type==='camera'?'Camera cảnh báo':p.type==='residential'?'Khu dân cư':`Biển tốc độ ${p.value} km/h`;

let audio;
function beep(urgent){if(!S.set.sound||window.nativeSpeak)return; /* trên app: tiếng web có thể phát ra loa điện thoại, chỉ dùng giọng đọc */try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=urgent?880:587;o.type=urgent?'square':'sine';g.gain.value=.15;g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.25);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.25)}catch(e){}}
/* xưng hô theo tên tài xế đặt trong Cài đặt */
const driver=()=>{const n=(S.set.name||'').trim();return n?`${S.set.pronoun} ${n}`:''};
const Driver=()=>{const d=driver();return d?d[0].toUpperCase()+d.slice(1):''};
/* lời nhắc ngắn, nhẹ nhàng, gọi tên tài xế */
/* một kiểu xưng hô duy nhất theo Cài đặt, kể cả khi chưa nhập tên hoặc giọng thu sẵn không đọc tên */
const you=()=>S.set.pronoun||'anh';
const You=()=>you()[0].toUpperCase()+you().slice(1);
function personal(text,noName){
  const d=noName?'':driver(),hey=d?`${Driver()} ơi, `:'';
  let m;
  if(m=text.match(/^Cảnh báo vượt tốc độ\. .*?(\d+) ki lô mét/))return`${hey}chạy hơi lẹ rồi, ${you()} giảm ga chút xíu nha. Tối đa ${m[1]} hà.`;
  if(m=text.match(/^Chú ý phía trước (\d+) mét có camera/))return`${hey}còn ${m[1]} mét nữa có camera đó, mình chạy chậm chậm thôi nè.`;
  if(text==='Chú ý camera ngay phía trước')return`${hey}camera ngay trước mặt rồi đó.`;
  if(m=text.match(/^Chú ý biển báo tốc độ (\d+)/))return`${hey}sắp tới khúc giới hạn ${m[1]} đó.`;
  if(m=text.match(/^Sắp vào khu dân cư, tốc độ tối đa (\d+)/))return`${hey}sắp vô khu dân cư rồi, mình chạy ${m[1]} thôi.`;
  if(m=text.match(/^Bắt đầu dẫn đường đến (.+)/))return`Dạ, mình đi ${m[1]} ${you()}.`;
  if(!d)return text;
  if(/^(Chú ý|Sắp |Mất |Đã |Đang )/.test(text))return hey+text[0].toLowerCase()+text.slice(1).replace(/[.!]?$/,'.');
  return text.startsWith(You()+' đã ')?Driver()+text.slice(You().length):text;
}
/* đã chọn phát thanh viên thì cố đọc đúng giọng đó: bỏ tên riêng, câu chỉ đường bỏ tên đường (tên đã hiện trên màn) */
function recorded(text){
  if(!window.CLIPS)return null;
  const d=driver(),anon=t=>d?t.split(Driver()).join(You()).split(d).join(you()):t;
  const short=text.match(/^(Rẽ phải|Rẽ trái|Đi thẳng|Quay đầu|Vào vòng xuyến|Đến nơi) /)?.[1]??(/^Bắt đầu dẫn đường đến /.test(text)?'Bắt đầu dẫn đường':null);
  return[personal(text,true),anon(personal(text,true)),anon(text),short].find(t=>t&&CLIPS.has(t))??null;
}
function speak(text,urgent){if(!S.set.sound)return;/* giọng thu sẵn không đọc được tên riêng: câu nào có đủ bản thu thì bỏ tên, còn lại giữ như cũ */
  const rec=recorded(text);text=rec??personal(text);beep(urgent);if(window.nativeSpeak)return window.lastSpeech=nativeSpeak(text,.5+S.set.rate,urgent);if(window.CLIPS?.has(text))return window.lastSpeech=CLIPS.play(text,.5+S.set.rate);if(!window.speechSynthesis)return;if(urgent)speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='vi-VN';u.rate=.5+S.set.rate;const v=speechSynthesis.getVoices().find(v=>/^vi/i.test(v.lang));if(v)u.voice=v;return window.lastSpeech=new Promise(done=>{u.onend=u.onerror=done;speechSynthesis.speak(u)})}

function addPoint(type,value,lat,lng,heading){
  const p={id:'pt_'+Date.now()+'_'+Math.random().toString(36).slice(2,7),type,value,lat,lng,heading,source:'manual',createdAt:new Date().toISOString(),demo:!!S.sim};
  S.points.unshift(p);if(type!=='camera'){S.limit=value;S.hold={lat:S.lat,lng:S.lng};S.fromRoad=false;S.est=false}persist();return p;
}
function quickSave(type,value){
  if(!S.fix){toast('Chưa có tín hiệu GPS nên chưa lưu được. Bấm "Bật GPS" trước.');return false}
  const p=addPoint(type,value,S.lat,S.lng,S.speed>=10?S.heading:null);
  speak('Đã lưu '+label(p));toast('Đã lưu: '+label(p));render();return true;
}
function clearLimit(){S.limit=null;S.over=false;S.hold=null;S.fromRoad=false;S.est=false;speak('Đã hết hạn chế tốc độ');toast('Đã xóa giới hạn tốc độ');render()}

let signTold={},signPassed={},spoken={},urgentCam={},lastOver=0,lastSlope=0,lastCurve=0,lastRest=0,hill=[],hillS=0,headRef=null,win=[],prev=null;
/* nhắc vượt tốc theo mức độ: lố chút thì nói khẽ và thưa, lố nhiều thì gắt và dày; đang giảm ga thì im */
let legStart=0,lastMoveAt=0;
let overAt=0,overSpeed=0,overLevel=0;
function nagOver(now,was){
  if(!S.over){overLevel=0;return}
  const extra=S.speed-S.limit,level=extra>=20?3:extra>=10?2:1;
  const worse=level>overLevel,slowing=S.speed<=overSpeed-3,wait=[0,30000,12000,7000][level];
  if(!worse&&was&&(slowing||now-overAt<wait))return;
  if(!was&&now-overAt<6000)return; /* nhấp nhổm quanh vạch thì không nhắc liên tục */
  overAt=now;overSpeed=S.speed;overLevel=level;
  const limit=`${S.est?'Theo luật, tối đa khoảng':'Giới hạn'} ${S.limit}`;
  speak(level===1?`Hơi quá tốc độ. ${limit}`:`Cảnh báo vượt tốc độ. ${limit} ki lô mét trên giờ`,level>1);
}
/* GPS luôn chậm chừng một giây: khi đang tăng hoặc giảm tốc thì số hiển thị bù đúng phần trễ đó.
   Cảnh báo vẫn tính theo tốc độ đo được, không theo số đã bù. */
let trail=[];
function predict(v,t,now){
  if(!t){trail=[];return v}
  trail=trail.filter(x=>t-x.t<=2600&&t>x.t);
  const old=trail[0];trail.push({t,v});
  if(!old||v<5||t-old.t<700)return v;
  const a=(v-old.v)/((t-old.t)/1000); /* km/h mỗi giây */
  if(Math.abs(a)<1.2)return v;
  const lead=Math.min(1.5,Math.max(0,(now-t)/1000)+.7);
  return Math.max(0,Math.round(v+Math.max(-8,Math.min(8,a*lead))));
}
/* số hiện trên màn: đã bù trễ, cộng phần người lái chỉnh cho khớp đồng hồ xe */
function shownSpeed(){
  const v=S.ahead&&S.ahead.from===S.speed?S.ahead.v:S.speed;
  return v>0?Math.max(0,v+(S.set.match||0)):0;
}
/* Độ cao GPS nhảy vài mét: chỉ báo dốc khi ba chặng liền nhau cùng thấp dần (trung vị), tổng từ 24 m trong khoảng 300 m */
function slopeAhead(){
  const last=hill[hill.length-1];
  if(last){const d=dist(last,S);if(d<8)return false;if(d>500){hill=[];hillS=0}else hillS+=d}
  hill.push({lat:S.lat,lng:S.lng,alt:S.alt,s:hillS});
  while(hill.length&&hillS-hill[0].s>400)hill.shift();
  if(hillS-hill[0].s<380)return false;
  const mid=(a,b)=>{const v=hill.filter(x=>hillS-x.s<=a&&hillS-x.s>b).map(x=>x.alt).sort((x,y)=>x-y);return v.length>1?v[v.length>>1]:null};
  const top=mid(400,300),mean=mid(250,150),low=mid(100,-1);
  if(top==null||mean==null||low==null||top-mean<8||mean-low<8||top-low<24)return false;
  hill=[];return true;
}
const radius=()=>!S.set.auto?400:S.speed<50?250:S.speed<80?400:S.speed<100?600:800;
function onFix(f){
  const now=Date.now();
  S.lat=f.lat;S.lng=f.lng;S.acc=f.acc;S.alt=f.alt;S.fix=true;if(f.heading!=null&&!isNaN(f.heading))S.heading=f.heading;
  if(f.raw)win=[];win.push(f.speed||0);if(win.length>3)win.shift(); /* GPS có sẵn tốc độ thì hiện ngay, chỉ làm mượt khi phải tự tính */S.speed=Math.round(win.reduce((a,b)=>a+b,0)/win.length);
  S.ahead={from:S.speed,v:predict(S.speed,f.raw?f.t:0,now)};
  S.near=null;S.nearDist=Infinity;
  /* camera có sẵn trong app (web/cameras.js), chỉ lấy điểm quanh xe; bỏ điểm trùng với điểm tự lưu */
  const cams=(window.CAMS||[]).filter(c=>Math.abs(c[0]-S.lat)<.02&&Math.abs(c[1]-S.lng)<.02)
    .map(c=>({id:'cam_'+c[0]+'_'+c[1],type:'camera',value:0,lat:c[0],lng:c[1],heading:null,source:'list'}))
    .filter(c=>!S.points.some(p=>p.type==='camera'&&dist(p,c)<120));
  for(const p of [...S.points,...cams]){
    if(window.FB&&FB.muted(p.id))continue;
    if(S.set.dir&&S.speed>=10&&S.heading!=null&&p.heading!=null&&angle(S.heading,p.heading)>50)continue;
    let d=dist(S,p);const sign=p.type!=='camera';
    if(sign){
      if(d>950)delete signTold[p.id];
      if(d>150)delete signPassed[p.id];
      /* tới sát biển mới đổi giới hạn */
      if(!signPassed[p.id]&&d<=Math.max(40,S.speed*.45)){signPassed[p.id]=signTold[p.id]=true;S.limit=p.value;S.hold={lat:S.lat,lng:S.lng};S.fromRoad=false;S.est=false}
    }
    /* chỉ báo điểm nằm trên đường đang chạy, ở phía trước; d là số mét dọc đường */
    d=roadHit(p,sign?40:35,Math.max(950,radius()));
    if(d==null)continue;
    if(d<S.nearDist){S.near=p;S.nearDist=d}
    const cam=p.type==='camera',fast=S.limit!=null&&S.speed>S.limit+S.set.tol;
    if(cam&&d<=150&&S.speed>=25){if(now-(urgentCam[p.id]||0)>60000&&!window.QUEN?.quiet('camera',p)){urgentCam[p.id]=now;speak(fast?'Chú ý, đang vượt tốc, camera ngay phía trước, giảm ga':'Chú ý camera ngay phía trước',true)}}
    else if(d<=Math.max(cam?200:180,Math.min(S.speed*(cam?7:6),cam?400:350))&&(cam?now-(spoken[p.id]||0)>180000:!signTold[p.id])){
      spoken[p.id]=now;if(sign)signTold[p.id]=true;window.FB&&FB.alert(p);
      if(!window.QUEN?.quiet(p.type==='camera'?'camera':'sign'+p.value,p))speak(p.type==='camera'?`Chú ý phía trước ${Math.max(20,Math.round(d/10)*10)} mét có camera phạt nguội`:p.type==='residential'?`Sắp vào khu dân cư, tốc độ tối đa ${p.value} ki lô mét trên giờ`:`Chú ý biển báo tốc độ ${p.value} ki lô mét trên giờ phía trước`,p.type==='camera');
    }
  }
  followRoad();
  spotAlert();
  const was=S.over;S.over=S.limit!=null&&S.speed>S.limit+S.set.tol;
  nagOver(now,was);
  if(S.trip){const t=S.trip;if(prev){const d=dist(prev,S);if(d>2&&d<500)t.km+=d/1000}prev={lat:S.lat,lng:S.lng};t.max=Math.max(t.max,S.speed);if(S.over&&!was)t.over++}
  if(S.set.slope&&S.alt!=null&&slopeAhead())if(S.speed>=35&&now-lastSlope>60000){lastSlope=now;if(!window.QUEN?.quiet('slope',S,300))speak('Chú ý đường dốc xuống dài phía trước, nên giảm tốc và về số thấp')}
  if(S.set.curve&&S.heading!=null&&S.speed>=35){if(!headRef)headRef={h:S.heading,t:now};else{const dt=(now-headRef.t)/1000;if(dt>=1.5){if(dt<=5&&angle(S.heading,headRef.h)>=32&&now-lastCurve>30000){lastCurve=now;if(!window.QUEN?.quiet('curve',S,200))speak('Chú ý đoạn cua gấp, giữ tốc độ an toàn')}headRef={h:S.heading,t:now}}}}
  if(S.speed>=8){if(!legStart||(lastMoveAt&&now-lastMoveAt>=900000))legStart=now;lastMoveAt=now}
  if(S.set.rest&&S.trip&&S.speed>=8&&now-legStart>=7200000&&now-lastRest>=1800000){lastRest=now;speak(`${You()} đã lái xe liên tục 2 tiếng, hãy tìm chỗ dừng nghỉ để đảm bảo an toàn`)}
  window.FB&&FB.fix(!was&&S.over);
  window.QUEN?.fix();
  window.COMPASS?.gps();
  window.CRASH?.fix();
  window.PRO&&PRO.fix();
  if(window.onDrive)onDrive();
}
let wake;
const keepAwake=async()=>{try{wake=await navigator.wakeLock.request('screen')}catch(e){}};
document.addEventListener('visibilitychange',()=>{if(S.running&&document.visibilityState==='visible')keepAwake()});
function begin(){lastRaw=null;lastAt=Date.now();S.hold=null;S.running=true;S.trip={start:Date.now(),km:0,max:0,over:0};if(lastMoveAt&&Date.now()-lastMoveAt>=900000)legStart=0;prev=null;win=[];hill=[];headRef=null;keepAwake()}
/* nhiều máy không trả speed/heading: tính từ hai vị trí liên tiếp */
let lastRaw=null,lastAt=0;
function fromGps(c,t){
  const f={lat:c.latitude,lng:c.longitude,speed:0,heading:c.heading,acc:c.accuracy,alt:c.altitude};
  const d=lastRaw?dist(lastRaw,f):0,dt=lastRaw?(t-lastRaw.t)/1000:0;
  if(c.speed!=null&&c.speed>=0){f.speed=c.speed*3.6;f.raw=true;f.t=t}
  else if(dt>0&&dt<10&&d>Math.max(3,c.accuracy/3))f.speed=d/dt*3.6;
  if((f.heading==null||isNaN(f.heading))&&d>8)f.heading=bearing(lastRaw,f);
  lastRaw={lat:f.lat,lng:f.lng,t};lastAt=Date.now();lostMoving=false;return f;
}
/* Đứng yên thì iPhone ngưng gửi vị trí là chuyện thường, không phải mất sóng.
   Đang chạy mà im 8 giây mới xoá số tốc độ; im hẳn 30 giây mới nói, và 5 phút mới nói lại. */
let weakAt=0,lostMoving=false,lostSaid=0;
function gpsWatch(now){
  if(S.watch==null||!lastAt)return;
  const quiet=now-lastAt,weak=now-weakAt<10000;
  if(S.fix){
    if(quiet<8000)return;
    if(S.speed<8){ /* đang dừng */
      if(S.speed||S.over){S.speed=0;S.over=false;win=[];render()}
      return;
    }
    lostMoving=true;S.fix=false;S.speed=0;S.over=false;S.acc=null;S.near=null;win=[];toast(weak?'Sóng GPS yếu':'Đang dò lại GPS...');render();
  }else if(lostMoving&&!weak&&quiet>30000&&now-lostSaid>300000){lostSaid=now;lostMoving=false;speak('Mất tín hiệu GPS');toast('Mất tín hiệu GPS')}
}
setInterval(()=>gpsWatch(Date.now()),2000);
addEventListener('pagehide',()=>{if(S.trip&&!S.sim&&S.trip.km>.05){const t={...S.trip,end:Date.now()};save(TKEY,[t,...S.trips.filter(x=>x.start!==t.start)].slice(0,30))}});
function startGps(){
  if(!window.isSecureContext||!navigator.geolocation)return toast('GPS chỉ chạy khi mở qua link HTTPS (hoặc localhost) trên trình duyệt có định vị.');
  begin();beep(false);toast('Đang dò sóng GPS...');
  window.CAR&&CAR(); /* đưa thẻ lên màn xe ngay khi còn đang mở app, chưa cần có sóng */
  S.watch=navigator.geolocation.watchPosition(({coords:c,timestamp})=>{if(c.accuracy>65){S.acc=c.accuracy;weakAt=Date.now();return}onFix(fromGps(c,timestamp))},
    e=>{if(e.code===1){stop();toast('Trình duyệt đang chặn quyền Vị trí. Hãy cho phép rồi bật GPS lại.')}else toast('Chưa bắt được sóng GPS, đang thử tiếp...')},{enableHighAccuracy:true,maximumAge:1000,timeout:15000});
  render();
}
function startSim(){
  stop();begin();let i=0;
  const at={lat:S.lat,lng:S.lng};
  if(!S.points.some(p=>p.demo)){[['speed',50,.0035],['camera',0,.007]].forEach(([t,v,d])=>S.points.push({id:'sim_'+t,type:t,value:v,lat:at.lat,lng:at.lng+d,heading:90,source:'manual',demo:true}))}
  S.sim=setInterval(()=>{i++;onFix({lat:at.lat,lng:at.lng+i*.00014,speed:i%40<25?48:58,heading:90,acc:4,alt:1500})},1000);
  toast('Đang chạy mô phỏng. Bấm "Dừng GPS" để thoát.');render();
}
function stop(){
  if(S.watch!=null)navigator.geolocation.clearWatch(S.watch);clearInterval(S.sim);
  const simulated=!!S.sim;S.watch=S.sim=null;
  if(S.trip&&!simulated&&S.trip.km>.05){S.trips=S.trips.filter(x=>x.start!==S.trip.start);S.trips.unshift({...S.trip,end:Date.now()});S.trips=S.trips.slice(0,30);save(TKEY,S.trips)}
  S.points=S.points.filter(p=>!p.demo);
  if(simulated){S.fix=false;S.near=null;S.limit=null}
  if(S.est){S.limit=null;S.est=false}
  S.hold=null;
  window.PRO&&PRO.end(simulated?null:S.trip);
  S.trip=null;S.running=false;S.speed=0;S.over=false;wake&&wake.release().catch(()=>{});persist();render();
  window.CAR&&CAR();
}

function merge(list){
  let n=0;
  for(const p of list){
    if(!(Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180&&(p.type!=='speed'||(p.value>=5&&p.value<=150))))continue;
    if(!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||!['speed','camera','residential'].includes(p.type))continue;
    if(S.points.some(q=>q.type===p.type&&q.value===p.value&&Math.abs(q.lat-p.lat)<.00025&&Math.abs(q.lng-p.lng)<.00025))continue;
    S.points.push({id:'pt_'+Date.now()+'_'+Math.random().toString(36).slice(2,7),type:p.type,value:Number(p.value)||0,lat:p.lat,lng:p.lng,heading:Number.isFinite(p.heading)?p.heading:null,source:p.source});n++;
  }
  persist();return n;
}
function importText(text){
  if(text.length>2e6)return toast('File quá lớn (tối đa 2 MB).');
  try{
    let list;
    if(text.trim().startsWith('<')){
      list=[...new DOMParser().parseFromString(text,'text/xml').querySelectorAll('wpt')].map(w=>{const name=w.querySelector('name')?.textContent||'',v=parseInt(name.match(/\d{2,3}/)),cam=/cam/i.test(name),res=/dân cư/i.test(name);return{type:cam?'camera':res?'residential':'speed',value:cam?0:v||50,lat:parseFloat(w.getAttribute('lat')),lng:parseFloat(w.getAttribute('lon'))}}).filter((p,i)=>p.type!=='speed'||p.value);
    }else if(/^\s*[\[{]/.test(text))list=JSON.parse(text);
    else{ /* CSV: vĩ độ, kinh độ, loại (camera / tốc độ / dân cư), giá trị */
      list=text.split(/\r?\n/).map(l=>{const c=l.split(/[,;\t]/).map(x=>x.trim()),lat=parseFloat(c[0]),lng=parseFloat(c[1]),k=(c[2]||'camera').toLowerCase(),v=parseInt(c[3]||c[2]);
        const type=/cam|phạt/.test(k)?'camera':/dân|resi/.test(k)?'residential':'speed';return{type,value:type==='camera'?0:v||50,lat,lng}}).filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng));
      if(!list.length)throw 0;
    }
    const n=merge(list.slice(0,5000).map(p=>({...p,source:'import'})));toast(`Đã nhập ${n} điểm mới.`);render();
  }catch(e){toast('File không đúng định dạng JSON / GPX / CSV.')}
}
function exportJson(){
  if(!S.points.length)return toast('Chưa có điểm nào để xuất.');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S.points,null,2)],{type:'application/json'}));
  a.download=`diem_canh_bao_${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
let toastT;
function toast(m){const e=document.getElementById('toast');e.textContent=m;e.style.display='block';clearTimeout(toastT);toastT=setTimeout(()=>e.style.display='none',3200)}
