'use strict';
/* Nâng cấp 3.0: tự bật GPS, chào, tóm tắt chuyến, điểm lái, báo cáo tuần, sáng/tối, tải trước tuyến, camera hành trình. */
const PRO=(()=>{
  const isNative=!!window.Capacitor?.isNativePlatform?.();

  /* ---- điểm lái xe ---- */
  const score=t=>Math.max(0,100-Math.min(60,(t.over||0)*5)-Math.min(30,(t.brake||0)*3));
  const summary=t=>`${driver()?Driver()+', c':'C'}huyến đi ${vn(t.km)} ki lô mét, ${t.over?t.over+' lần vượt tốc':'không vượt tốc lần nào'}. Điểm lái xe ${score(t)} trên 100.`;

  /* ---- theo dõi khi đang chạy: phanh gấp, dừng xe, lưu tạm hành trình ---- */
  let last=null,stoppedAt=0,told=false,savedAt=0,moving=false,closed=false;
  function fix(){
    const now=Date.now();
    if(last&&now-last.t<=2500&&last.v>=30&&last.v-S.speed>=12){
      if(S.trip&&now-(S.trip.lastBrake||0)>10000){S.trip.brake=(S.trip.brake||0)+1;S.trip.lastBrake=now;DASH.keep('phanh-gap')}
    }
    last={v:S.speed,t:now};
    if(S.speed>=8&&closed){closed=false;if(S.trip)S.trip.start=now} /* lăn bánh lại: chuyến mới tính từ lúc này */
    if(S.speed>=8){stoppedAt=0;moving=true;told=false}else if(!stoppedAt)stoppedAt=now;
    if(S.trip&&!S.sim&&S.trip.km>.05&&now-savedAt>60000){savedAt=now;save(TKEY,[{...S.trip,end:now},...S.trips.filter(x=>x.start!==S.trip.start)].slice(0,30))}
  }
  setInterval(()=>{
    if(!S.running||S.sim||!stoppedAt||!S.trip)return;
    const idle=Date.now()-stoppedAt;
    if(idle>5*60000&&moving&&!told&&S.trip.km>.5){told=true;moving=false;speak(summary(S.trip))}
    /* đỗ lâu: chốt chuyến cũ nhưng vẫn canh, chạy lại là cảnh báo ngay */
    if(idle>30*60000&&!closed){
      closed=true;moving=false;
      if(S.trip.km>.05){S.trips=[{...S.trip,end:stoppedAt},...S.trips.filter(x=>x.start!==S.trip.start)].slice(0,30);save(TKEY,S.trips)}
      S.trip={start:Date.now(),km:0,max:0,over:0};
    }
    /* đỗ quá 3 tiếng mà không nối xe thì mới tắt GPS cho đỡ hao pin, và nói rõ */
    if(idle>180*60000)rest();
  },10000);
  let resting=false;
  async function rest(){
    if(resting)return;resting=true;
    let inCar=false;
    try{if(isNative)inCar=(await Capacitor.nativePromise('SpeedActivity','inCar',{}))?.value}catch(e){}
    if(!inCar&&S.running&&S.speed<8){stop();speak('Đỗ xe lâu rồi nên em tắt định vị. Đi tiếp thì mở app lên');toast('Đã tắt GPS vì đỗ quá 3 tiếng. Bấm "Bật GPS" khi đi tiếp.')}
    resting=false;
  }
  /* gọi khi bấm Dừng GPS */
  function end(t){if(t&&t.km>.5&&!told)speak(summary(t));stoppedAt=0;told=false;moving=false;closed=false;last=null}

  /* ---- báo cáo tuần ---- */
  function week(from,to){
    const l=S.trips.filter(t=>t.start>=from&&t.start<to),km=l.reduce((a,t)=>a+t.km,0),over=l.reduce((a,t)=>a+t.over,0),brake=l.reduce((a,t)=>a+(t.brake||0),0);
    const w=l.reduce((a,t)=>a+Math.max(.1,t.km),0);
    return{n:l.length,km,over,brake,score:l.length?Math.round(l.reduce((a,t)=>a+score(t)*Math.max(.1,t.km),0)/w):null};
  }
  V.report=()=>{
    const d=864e5,now=Date.now(),a=week(now-7*d,now+d),b=week(now-14*d,now-7*d);
    let h=header('Báo cáo tuần','7 ngày gần nhất','x','reportclose')+box('card',55,304,1097,520)
      +C('ĐIỂM LÁI XE AN TOÀN',55,350,32,700,'gray','width:1097px;text-align:center')
      +C(`<b>${a.score??'--'}</b>`,55,410,230,800,a.score==null||a.score>=80?'green':'gold','width:1097px;text-align:center')
      +C(a.score==null?'Chưa có chuyến nào trong tuần':b.score==null?'Tuần trước chưa có số liệu':a.score>=b.score?`Tăng ${a.score-b.score} điểm so với tuần trước`:`Giảm ${b.score-a.score} điểm so với tuần trước`,55,730,34,400,'gray','width:1097px;text-align:center');
    [['Quãng đường',vn(a.km)+' km'],['Số chuyến',a.n],['Vượt tốc',a.over+' lần'],['Phanh gấp',a.brake+' lần']].forEach(([n,v],i)=>{const y=860+i*150;h+=box('card soft',55,y,1097,130)+C(n,110,y+38,38,400,'gray')+C(`<b>${v}</b>`,600,y+30,48,800,'','width:500px;text-align:right')});
    h+=box('btn mint',55,1490,1097,130,I('volume-2',48)+'Đọc báo cáo','','data-act="readreport"');
    return[h,2000];
  };
  ACT.report=()=>go('report');ACT.reportclose=()=>go(null);
  ACT.readreport=()=>{const a=week(Date.now()-7*864e5,Date.now()+864e5);speak(a.n?`Tuần này ${driver()||you()} đi ${vn(a.km)} ki lô mét, ${a.over} lần vượt tốc, ${a.brake} lần phanh gấp. Điểm lái xe ${a.score} trên 100.`:'Tuần này chưa có chuyến nào.')};

  /* ---- giao diện sáng/tối ---- */
  function theme(){
    const t=S.set.theme,h=new Date().getHours();
    document.documentElement.classList.toggle('day',t==='light'||(t==='auto'&&h>=6&&h<18));
  }
  ACT.theme=v=>{S.set.theme=v;persist();theme();render()};
  ACT.autogps=()=>{S.set.autoGps=!S.set.autoGps;persist();render()};
  setInterval(theme,60000);theme();

  /* ---- tải trước dữ liệu dọc tuyến đường, mất sóng vẫn biết giới hạn ---- */
  async function corridor(line){
    const step=Math.max(1,Math.ceil(line.length/200)),pts=line.filter((_,i)=>i%step===0||i===line.length-1);
    const a=`(around:150,${pts.map(p=>p[0].toFixed(5)+','+p[1].toFixed(5)).join(',')})`;
    try{
      const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',signal:AbortSignal.timeout(90000),body:new URLSearchParams({data:`[out:json][timeout:80];(way[highway][~"^maxspeed(:forward|:backward)?$"~"."]${a};node[highway=speed_camera]${a};);out tags geom;`})});
      if(!r.ok)throw 0;
      const ways=[],cams=[],num=v=>{const n=parseInt(v);return n>=20&&n<=130?n:null};
      for(const el of (await r.json()).elements){
        if(el.type==='node'){cams.push({type:'camera',value:0,lat:el.lat,lng:el.lon,heading:null,source:'osm'});continue}
        const t=el.tags,f=num(t['maxspeed:forward']??t.maxspeed),b=num(t['maxspeed:backward']??t.maxspeed);
        if((f||b)&&el.geometry)ways.push({f,b,one:t.oneway==='yes',g:el.geometry.map(p=>[p.lat,p.lon])});
      }
      Roads.trip=ways.slice(0,4000);const n=merge(cams);
      try{localStorage.setItem(RKEY,JSON.stringify(Roads))}catch(e){}
      toast(`Đã tải trước tuyến: ${ways.length} đoạn có giới hạn tốc độ, ${n} camera mới.`);
    }catch(e){toast('Chưa tải trước được dữ liệu tuyến này.')}
  }

  /* ---- khởi động, và mỗi lần mở lại app (vd. Phím tắt mở app khi cắm CarPlay) ---- */
  let manual=false,hidden=0;
  const manualStop=()=>{manual=true};
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState!=='visible'){hidden=Date.now();return}
    if(!isNative||DEMO||!S.set.autoGps||!hidden||Date.now()-hidden<60000)return;
    manual=false; /* rời app hơn 1 phút: coi như chuyến mới */
    if(!S.running)startGps();else window.CAR&&CAR();
  });
  /* Rời app mà không lái xe thì ngừng định vị và gỡ thẻ trên đầu màn hình.
     Đang nối xe, đang chạy, hoặc vừa dừng chưa tới 3 phút (đèn đỏ) thì vẫn canh. */
  let movedAt=0,paused=false;
  async function idleStop(){
    if(!isNative||!S.running||S.sim||document.visibilityState==='visible')return;
    if(Date.now()<(window.keepUntil||0)||S.speed>=8||Date.now()-movedAt<180000)return;
    let inCar=false;
    try{inCar=(await Capacitor.nativePromise('SpeedActivity','inCar',{}))?.value}catch(e){}
    if(inCar||!S.running||document.visibilityState==='visible')return;
    paused=true;stop();
  }
  setInterval(()=>{if(S.running&&S.speed>=8)movedAt=Date.now();idleStop()},5000);
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState!=='visible')return void idleStop();
    if(paused){paused=false;if(!S.running)startGps()}
  });
  if(isNative)Capacitor.nativeCallback('SpeedActivity','addListener',{eventName:'carOff'},e=>{if(e&&S.speed<8){movedAt=0;idleStop()}});
  addEventListener('load',()=>{
    if(!isNative||DEMO||!S.set.autoGps)return;
    setTimeout(()=>{if(S.running||manual)return;startGps();speak(`Chào ${driver()||you()}, chúc ${you()} đi đường an toàn`)},1500);
  });
  return{score,fix,end,corridor,isNative,manualStop};
})();
window.PRO=PRO;

/* ---- camera hành trình: quay từng đoạn 30 giây, chỉ giữ khi phanh gấp hoặc bấm Lưu ---- */
const DASH=(()=>{
  let stream=null,rec=null,parts=[],prev=null,timer=null,keepReason='',box_=null;
  const type=()=>['video/mp4','video/webm'].find(t=>window.MediaRecorder&&MediaRecorder.isTypeSupported(t));
  function segment(){
    parts=[];rec=new MediaRecorder(stream,{mimeType:type(),videoBitsPerSecond:2500000});
    rec.ondataavailable=e=>e.data.size&&parts.push(e.data);
    const mine=rec,data=parts;
    rec.onstop=async()=>{
      const blob=new Blob(data,{type:mine.mimeType}),why=keepReason;keepReason='';
      if(why){const old=prev;prev=null;if(stream)segment();if(old)await write(old,why+'-truoc');await write(blob,why)}
      else{prev=blob;if(stream)segment()}
    };
    rec.start(1000);clearTimeout(timer);timer=setTimeout(()=>rec&&rec.state==='recording'&&rec.stop(),30000);
  }
  async function write(blob,why){
    const name=`hanh-trinh/${new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,19).replace(/[:T]/g,'-')}-${why}.${blob.type.includes('mp4')?'mp4':'webm'}`;
    try{
      if(PRO.isNative){
        const data=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(blob)});
        await Capacitor.nativePromise('Filesystem','writeFile',{path:name,data,directory:'DOCUMENTS',recursive:true});
      }else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name.split('/')[1];a.click()}
      toast('Đã lưu đoạn phim.');
    }catch(e){toast('Không lưu được đoạn phim (có thể máy hết chỗ).')}
  }
  async function start(){
    if(stream)return;
    if(!type()||!navigator.mediaDevices?.getUserMedia)return toast('Máy này không quay được trong app.');
    try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280},height:{ideal:720}},audio:false})}
    catch(e){return toast('Chưa được cấp quyền camera, hoặc máy không có camera.')}
    box_=document.createElement('div');box_.id='dash';
    box_.innerHTML='<video muted autoplay playsinline></video><div><button data-d="keep">● Lưu đoạn này</button><button data-d="off">Tắt</button></div>';
    box_.querySelector('video').srcObject=stream;document.body.append(box_);
    box_.addEventListener('click',e=>{const d=e.target.dataset.d;if(d==='keep'){keep('bam-luu');toast('Đang lưu đoạn vừa quay...')}else if(d==='off')off()});
    segment();render();
  }
  function off(){const s=stream;stream=null;clearTimeout(timer);if(rec&&rec.state==='recording')rec.stop();rec=null;prev=null;s&&s.getTracks().forEach(t=>t.stop());box_&&box_.remove();box_=null;render()}
  function keep(why){if(rec&&rec.state==='recording'){keepReason=why;rec.stop()}}
  /* iPhone ngắt camera khi app ra nền: quay lại thì bật lại */
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&stream&&stream.getVideoTracks()[0]?.readyState!=='live'){off();start()}});
  ACT.dash=()=>stream?off():start();
  return{keep,on:()=>!!stream};
})();
window.DASH=DASH;
render();
