'use strict';
/* 6.3: phanh rất gấp hoặc bị giật mạnh thì hỏi thăm và hiện nút gọi lớn. App không tự gọi, không thay hệ thống an toàn của xe. */
(()=>{
  const KEY='thang_sos_v1';
  let who=load(KEY,{name:'',phone:''});
  const on=()=>S.set.crash!==false;
  let speeds=[],quietUntil=0,motionAt=0,box=null,timer=null,doubt=null;

  /* Chỉ hỏi khi giống tai nạn thật: đang chạy đều, rồi đứng sững, và đứng yên luôn.
     Phanh gấp rồi chạy tiếp, ổ gà, rơi điện thoại, GPS nhảy số hay mất sóng đều không hỏi. */
  const steady=(min,now,span)=>speeds.filter(x=>now-x.t<=span&&x.v>=min).length>=3;
  /* chỉ tính vị trí GPS mới nhận, đủ chính xác */
  function onSpeed(v,now,acc=0){
    if(acc>30)return false;
    const hit=v<5&&steady(50,now,8000)&&speeds.some(x=>now-x.t<=3500&&x.v>=50);
    speeds=speeds.filter(x=>now-x.t<=8000);speeds.push({t:now,v});
    return hit;
  }
  /* va đập: gia tốc (đã trừ trọng lực) từ 4g trở lên khi xe vừa chạy đều trên 30 */
  function onShake(a,now){
    const g=Math.hypot(a.x||0,a.y||0,a.z||0)/9.81;
    return g>=4&&steady(30,now,8000);
  }
  /* nghi ngờ thì chờ: xe đứng yên liền 10 giây mới hỏi, lăn bánh lại là bỏ */
  function suspect(kind,now){if(!box&&!doubt&&now>quietUntil&&on()&&S.running&&!S.sim)doubt={kind,at:now,still:0}}
  function tick(){
    if(!on()||!S.running||!S.fix||S.sim){speeds=[];doubt=null;return}
    if(!doubt)return;
    const now=Date.now();
    if(S.speed<5){if(!doubt.still)doubt.still=now;if(now-doubt.still>=10000){const k=doubt.kind;doubt=null;ask(k,now)}}
    else{doubt.still=0;if(S.speed>15||now-doubt.at>30000)doubt=null}
  }
  function fix(){if(onSpeed(S.speed,Date.now(),S.acc||0))suspect('brake',Date.now())}
  setInterval(tick,1000);
  function listen(){
    if(motionAt)return;motionAt=1;
    addEventListener('devicemotion',e=>{const a=e.acceleration;if(a&&onShake(a,Date.now()))suspect('hit',Date.now())});
  }
  /* iPhone chỉ cho đọc cảm biến chuyển động sau khi người dùng chạm vào màn hình */
  async function permit(){
    try{if(typeof DeviceMotionEvent!=='undefined'&&DeviceMotionEvent.requestPermission&&await DeviceMotionEvent.requestPermission()!=='granted')return false}catch(e){return false}
    listen();return true;
  }
  addEventListener('click',()=>{if(on()&&!motionAt)permit()},true);

  const call=(label,number,bg)=>`<a href="tel:${number}" style="display:block;text-align:center;text-decoration:none;border-radius:26px;background:${bg};color:#fff;font:800 30px inherit;padding:24px;margin-top:14px">${label}</a>`;
  function close(){clearInterval(timer);box?.remove();box=null;quietUntil=Date.now()+90000;speeds=[]}
  function ask(kind,now){
    if(box)return;quietUntil=now+90000;
    box=document.createElement('div');
    box.id='crash-box';
    box.style.cssText='position:fixed;inset:0;z-index:2000;background:#0a0f1c;color:#f4f7fc;padding:calc(env(safe-area-inset-top) + 24px) 20px 20px;overflow:auto;font-family:inherit';
    const maps=`https://maps.google.com/?q=${S.lat?.toFixed(5)},${S.lng?.toFixed(5)}`;
    box.innerHTML=`<h2 style="font-size:40px;margin:0">${kind!=='brake'?'Vừa có va đập mạnh':'Xe vừa dừng rất đột ngột'}</h2><p style="font-size:24px">${esc(Driver?.()||'Anh')} có sao không?</p>`
      +`<button data-a="ok" style="width:100%;border:0;border-radius:26px;background:#1f8f5f;color:#fff;font:800 32px inherit;padding:28px">Tôi ổn</button>`
      +(who.phone?call(`Gọi ${esc(who.name||'người nhà')}`,who.phone,'#1a73e8'):'')+call('Cấp cứu 115','115','#d93642')+call('Công an 113','113','#25314a')
      +(S.lat!=null?`<button data-a="send" style="width:100%;margin-top:14px;border:0;border-radius:22px;background:#25314a;color:#fff;font:800 22px inherit;padding:18px">Gửi vị trí cho người nhà</button>`:'')
      +`<p id="crash-note" style="color:#8d9ab3;text-align:center">App không tự gọi. Bấm nút để gọi.</p>`;
    box.addEventListener('click',async e=>{
      const a=e.target.closest('[data-a]')?.dataset.a;
      if(a==='ok'){close();speak('Dạ, may quá. Mình chạy cẩn thận')}
      else if(a==='send'){const text=`Tôi đang ở đây, cần giúp: ${maps}`;try{if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);toast('Đã chép vị trí.')}}catch(_){}}
    });
    document.body.appendChild(box);
    const me=Driver?.()||'Anh';
    speak(`${me} ơi, có sao không? Không sao thì bấm Tôi ổn`,true);
    /* xe chạy lại là không có gì, tự đóng */
    let secs=0;
    timer=setInterval(()=>{
      secs+=5;
      if(kind!=='test'&&S.speed>15)return close();
      if(secs===20||secs===45)speak(`${me} ơi, có cần giúp không?`,true);
    },5000);
  }
  function menu(){
    const btn=(t,a)=>`<button data-a="${a}" style="width:100%;margin-top:10px;border:0;border-radius:18px;background:#25314a;color:#fff;font:800 18px inherit;padding:16px">${t}</button>`;
    const input=(id,label,v,mode)=>`<label style="display:block;margin-top:10px;color:#8d9ab3">${label}<input id="${id}" value="${esc(v)}" inputmode="${mode}" style="display:block;width:100%;box-sizing:border-box;margin-top:5px;border:2px solid #34466a;border-radius:14px;background:#121b2e;color:#fff;padding:13px;font:700 18px inherit"></label>`;
    const el=PLUS.sheet('Báo va chạm',
      `<p style="line-height:1.6">Khi xe đang chạy mà đứng sững hoặc bị giật rất mạnh, rồi đứng yên 10 giây, app hỏi thăm và hiện nút gọi. App không tự gọi. Va chạm nhẹ có thể không nhận ra.</p>`
      +input('sos-name','Tên người nhà',who.name,'text')+input('sos-phone','Số điện thoại người nhà',who.phone,'tel')+btn('Lưu số','save')+btn(`Báo va chạm: ${on()?'BẬT':'TẮT'}`,'toggle')+btn('Xem thử màn hỏi thăm','test'),
      async a=>{
        if(a==='save'){who={name:el.querySelector('#sos-name').value.trim().slice(0,30),phone:el.querySelector('#sos-phone').value.replace(/[^\d+]/g,'').slice(0,15)};save(KEY,who);await permit();toast('Đã lưu.')}
        else if(a==='toggle'){S.set.crash=!on();persist();if(on())await permit();menu()}
        else if(a==='test'){await permit();el.remove();ask('test',Date.now())}
      });
  }
  window.CRASH={menu,fix,onSpeed,onShake,suspect,tick,ask,close,reset:()=>{speeds=[];quietUntil=0;doubt=null}};
})();
