'use strict';
/* 6.0: kẹt xe phía trước, chỉ từ số đo lúc đó của TomTom (cần khoá miễn phí do chủ xe tự lấy). Không có số đo tin được thì im, không đoán. */
(()=>{
  const KEY='thang_tomtom_v1';
  const key=()=>localStorage.getItem(KEY)||'';
  const sheet=(...a)=>PLUS.sheet(...a);
  const btn=(text,act)=>`<button data-a="${act}" style="width:100%;margin-top:10px;border:0;border-radius:18px;background:#25314a;color:#fff;font:800 18px inherit;padding:16px 10px">${text}</button>`;
  const at=([lat,lng])=>({lat,lng});
  const bearing=(a,b)=>Math.atan2((b.lng-a.lng)*Math.cos(a.lat*R),b.lat-a.lat)/R;
  const gap=(a,b)=>Math.abs(((a-b)%360+540)%360-180);
  const AHEAD=[.8,2,4]; /* cây số */

  /* điểm cần hỏi: theo tuyến đang dẫn, không thì theo hướng xe */
  function points(){
    if(navi?.line?.length>1){
      let near=0,best=Infinity;navi.line.forEach((p,i)=>{const d=dist(S,at(p));if(d<best){best=d;near=i}});
      if(best<300){
        const line=navi.line.slice(near),out=[];let km=0,n=0;
        for(let i=1;i<line.length&&n<AHEAD.length;i++){
          const a=at(line[i-1]),b=at(line[i]),len=dist(a,b)/1000;
          while(n<AHEAD.length&&km+len>=AHEAD[n]){
            const f=(AHEAD[n]-km)/(len||1);
            out.push({km:AHEAD[n],lat:a.lat+(b.lat-a.lat)*f,lng:a.lng+(b.lng-a.lng)*f,dir:bearing(a,b)});n++;
          }
          km+=len;
        }
        return out;
      }
    }
    if(S.heading==null)return[];
    return AHEAD.map(d=>({km:d,dir:S.heading,lat:S.lat+d*1000*Math.cos(S.heading*R)/111320,lng:S.lng+d*1000*Math.sin(S.heading*R)/(111320*Math.cos(S.lat*R))}));
  }
  /* số đo trả về có đúng là con đường và chiều mình sắp đi không */
  function fits(p,seg){
    const c=seg?.coordinates?.coordinate||[];
    for(let i=1;i<c.length;i++){
      const a={lat:c[i-1].latitude,lng:c[i-1].longitude},b={lat:c[i].latitude,lng:c[i].longitude};
      const k=Math.cos(p.lat*R),ax=(a.lng-p.lng)*111320*k,ay=(a.lat-p.lat)*111320,dx=(b.lng-a.lng)*111320*k,dy=(b.lat-a.lat)*111320;
      const t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));
      if(Math.hypot(ax+t*dx,ay+t*dy)<60&&gap(bearing(a,b),p.dir)<45)return true;
    }
    return false;
  }
  /* 'shut' đường cấm, 'jam' tắc, 'slow' đông chậm, 'ok' thông, null không đủ tin */
  function judge(seg){
    if(!seg||!(seg.confidence>=.7))return null;
    if(seg.roadClosure)return'shut';
    const v=seg.currentSpeed,free=seg.freeFlowSpeed;
    if(!(free>0)||v==null)return null;
    if(v/free>.55||free-v<12)return'ok';
    return v<15?'jam':'slow';
  }
  async function flow(p,k=key()){
    const r=await fetch(`https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/12/json?unit=KMPH&point=${p.lat.toFixed(5)},${p.lng.toFixed(5)}&key=${encodeURIComponent(k)}`,{signal:AbortSignal.timeout(8000),cache:'no-store'});
    if(r.status===400)return null; /* quanh điểm này không có đường được đo */
    if(!r.ok)throw r.status;
    return(await r.json()).flowSegmentData;
  }
  async function scan(){
    const out=[];
    for(const p of points()){
      const seg=await flow(p);
      if(seg&&fits(p,seg)){const state=judge(seg);if(state)out.push({km:p.km,state,speed:Math.round(seg.currentSpeed),free:Math.round(seg.freeFlowSpeed),at:p})}
    }
    return out;
  }
  const far=km=>km<1?Math.round(km*1000)+' mét':vn(km,0)+' cây số';
  const words=x=>x.state==='shut'?`Phía trước khoảng ${far(x.km)} đang cấm đường`:x.state==='jam'?`Phía trước khoảng ${far(x.km)} đang tắc đường, xe chỉ bò ${x.speed} cây số một giờ`:`Phía trước khoảng ${far(x.km)} đang đông, xe chạy chậm khoảng ${x.speed} cây số một giờ`;
  let told=[];
  function pick(list,now=Date.now()){
    told=told.filter(t=>now-t.time<10*60000);
    const x=list.find(x=>x.state!=='ok');
    if(!x||told.some(t=>t.state===x.state&&dist(t,x.at)<3000))return null;
    told.push({time:now,state:x.state,lat:x.at.lat,lng:x.at.lng});
    return words(x);
  }
  let lastAt=0,busy=false;
  async function watch(){
    if(!key()||S.set.jam===false||busy||!S.running||S.sim||!S.fix||Date.now()-lastAt<90000||(S.speed<5&&!navi))return;
    busy=true;lastAt=Date.now();
    try{const text=pick(await scan());if(text){speak(text);toast(text)}}
    catch(e){if(e===401||e===403){lastAt=Date.now()+30*60000;toast('TomTom từ chối khoá giao thông.')}else if(e===429)lastAt=Date.now()+30*60000}
    busy=false;
  }
  setInterval(watch,15000);

  async function now(){
    if(!S.fix)return toast('Bật GPS trước đã.');
    if(!points().length)return toast('Chạy một đoạn để em biết hướng đi đã.');
    toast('Đang hỏi số đo giao thông...');
    try{
      const list=await scan(),bad=list.find(x=>x.state!=='ok');
      const text=bad?words(bad):list.length?`Trong ${far(list.at(-1).km)} phía trước đường đang thông, theo ${list.length} điểm đo.`:'Đoạn phía trước không có số đo, em không biết có tắc hay không.';
      speak(text);toast(text);
    }catch(e){toast(e===401||e===403?'Khoá giao thông không đúng.':'Chưa hỏi được, kiểm tra mạng.')}
  }
  async function save_(k){
    k=(k||'').trim();
    if(!/^[A-Za-z0-9]{20,64}$/.test(k))return toast('Nội dung vừa chép không giống khoá TomTom.');
    try{await flow({lat:21.0285,lng:105.8542},k)}catch(e){return toast(e===403||e===401?'TomTom không nhận khoá này.':'Chưa thử được khoá, kiểm tra mạng.')}
    localStorage.setItem(KEY,k);toast('Đã lưu khoá. Em bắt đầu theo dõi kẹt xe.');menu();
  }
  function menu(){
    const has=!!key();
    const box=sheet('Kẹt xe phía trước',
      (has?`<p style="line-height:1.6">Em hỏi số đo của TomTom lúc đang chạy. Chỗ nào không có số đo tin được thì em im, không đoán. Đường tỉnh, đường huyện thường không có số đo.</p>`+btn('Xem phía trước ngay','now')+btn(`Tự báo khi đang chạy: ${S.set.jam!==false?'BẬT':'TẮT'}`,'toggle')+btn('Xoá khoá','drop')
          :`<p style="line-height:1.6">Cần một khoá miễn phí của TomTom. Bác tài tự đăng ký (không cần thẻ), chép khoá rồi quay lại bấm Dán.</p>`+btn('1 · Mở trang đăng ký TomTom','open')+btn('2 · Dán khoá','paste')),
      async a=>{
        if(a==='open')window.open('https://developer.tomtom.com/user/register','_blank');
        else if(a==='paste'){let k='';try{k=await navigator.clipboard.readText()}catch(e){}save_(k)}
        else if(a==='now'){box.remove();now()}
        else if(a==='toggle'){S.set.jam=S.set.jam===false;persist();menu()}
        else if(a==='drop'){localStorage.removeItem(KEY);menu()}
      });
  }
  window.TRAFFIC={menu,now,judge,fits,points,pick,scan,watch};
})();
