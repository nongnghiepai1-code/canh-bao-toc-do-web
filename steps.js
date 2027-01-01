'use strict';
/* Bước chân trong ngày, lấy từ cảm biến của iPhone (giữ được 7 ngày). Chỉ nằm trên máy, không gửi đi đâu.
   Quãng đi bộ là iPhone ước tính. */
const STEPS=(()=>{
  const GOALS=[4000,6000,8000,10000];
  let days=[],why='wait';
  const C=window.Capacitor,native=!!C?.isNativePlatform?.()&&C.getPlatform?.()==='ios';
  const goal=()=>S.set.stepGoal||6000;
  const num=n=>n.toLocaleString('vi-VN');
  const km=m=>vn(m/1000,m<10000?2:1);
  const today=()=>{const d=days[0];return d&&new Date(d.at).toDateString()===new Date().toDateString()?d:null};
  const inside=()=>{
    const t=today(),pct=t?Math.min(100,t.steps/goal()*100):0;
    return`<div style="color:#8d9ab3;font-size:28px;font-weight:700">Bước chân</div>`
      +`<div class="num" style="font-size:${t&&t.steps>=100000?48:60}px;font-weight:800;line-height:1.25;white-space:nowrap">${t?num(t.steps):'--'}</div>`
      +`<div style="font-size:32px;font-weight:700;color:#3ee6c1">${t?km(t.meters)+' km':why==='denied'?'Chưa cấp quyền':'--'}</div>`
      +`<div style="height:14px;border-radius:7px;background:#25314a;margin-top:10px"><div style="width:${pct}%;height:100%;border-radius:7px;background:${pct>=100?'#3ee6c1':'#ffc66b'}"></div></div>`;
  };
  const tile=(x,y,w,h)=>`<button class="a" data-act="steps" data-steps aria-label="Bước chân hôm nay" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;border:0;border-radius:40px;background:#141d30;color:#f4f7fc;font-family:inherit;text-align:center;padding:14px 18px">${inside()}</button>`;
  const paint=()=>{for(const b of document.querySelectorAll('[data-steps]')){b.innerHTML=inside()}};
  async function read(n=1){
    if(!native){why='none';return}
    try{
      const r=await C.nativePromise('SpeedActivity','steps',{days:n});
      const got=r.days||[];days=n>1?got:[...got,...days.filter(d=>!got.some(g=>g.at===d.at))];why='';
    }catch(e){why=/denied/i.test(e?.message||'')?'denied':'none'}
    paint();
  }
  /* số mới đẩy thẳng từ cảm biến; sang ngày mới hoặc mở lại app thì đếm lại từ 0 giờ */
  function live(d){
    if(!d||d.at==null)return;
    days=[d,...days.filter(x=>x.at!==d.at)].sort((a,b)=>b.at-a.at);why='';paint();
  }
  let day='';
  const watch=()=>{day=new Date().toDateString();C.nativePromise('SpeedActivity','watchSteps',{}).catch(()=>{})};
  function advice(){
    const t=today();if(!t)return why==='denied'?'Vào Cài đặt iPhone, chọn Thắng GPS, bật Chuyển động và thể chất.':'Chưa đọc được bước chân trên máy này.';
    const left=goal()-t.steps;
    if(left<=0)return'Hôm nay đạt mục tiêu rồi, giỏi lắm.';
    return`Còn ${num(left)} bước nữa là đạt. Đi bộ chừng ${Math.max(1,Math.round(left/100))} phút là đủ.`;
  }
  async function show(){
    await read(7);
    const past=days.filter(d=>d.steps>0),avg=past.length?Math.round(past.reduce((a,d)=>a+d.steps,0)/past.length):0;
    const row=d=>`<div style="display:flex;justify-content:space-between;gap:10px;background:#141d30;border-radius:16px;padding:14px;margin-bottom:8px"><span>${new Date(d.at).toLocaleDateString('vi-VN',{weekday:'short',day:'numeric',month:'numeric'})}</span><span><b>${num(d.steps)}</b> bước · ${km(d.meters)} km${d.steps>=goal()?' ✓':''}</span></div>`;
    const draw=()=>PLUS.sheet('Bước chân',
      `<p style="line-height:1.5;font-size:18px">${advice()}</p>`+days.map(row).join('')+(avg?`<p style="color:#8d9ab3">Trung bình ${num(avg)} bước mỗi ngày.</p>`:'')
      +`<button data-a="goal" style="width:100%;margin-top:10px;border:0;border-radius:18px;background:#25314a;color:#fff;font:800 18px inherit;padding:16px">Mục tiêu mỗi ngày: ${num(goal())} bước</button>`,
      a=>{if(a==='goal'){S.set.stepGoal=GOALS[(GOALS.indexOf(goal())+1)%GOALS.length];persist();paint();draw()}});
    draw();
  }
  if(native){
    C.nativeCallback('SpeedActivity','addListener',{eventName:'steps'},live);
    addEventListener('load',()=>read().then(watch));
    setInterval(()=>{if(document.visibilityState!=='visible')return;if(day!==new Date().toDateString())watch();read()},15000);
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')read().then(watch)});
  }
  return{tile,show,read,live,put(list){days=list;why='';paint()}};
})();
window.STEPS=STEPS;
