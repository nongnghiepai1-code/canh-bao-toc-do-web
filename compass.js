'use strict';
/* La bàn: đầu xe luôn ở phía trên, kim đỏ chỉ hướng Bắc.
   GPS chỉ cho hướng mỗi giây một lần và phải đang chạy, nên kim quay theo cảm biến la bàn của iPhone (tức thì, đứng yên vẫn đúng),
   còn GPS dùng để chỉnh lại độ lệch do cách gắn máy và nam châm giá đỡ khi xe chạy thẳng. */
const COMPASS=(()=>{
  let mag=null,off=0,prev=null,shown=null,frame=0;
  const short=a=>((a%360)+540)%360-180;
  const angle=()=>mag!=null?(mag+off+360)%360:S.heading!=null&&!isNaN(S.heading)?S.heading:null;
  function turn(deg){
    for(const svg of document.querySelectorAll('[data-compass]')){
      svg.querySelector('[data-rose]').setAttribute('transform',`rotate(${-deg} 100 100)`);
      for(const t of svg.querySelectorAll('text'))t.setAttribute('transform',`rotate(${deg-t.dataset.a} 100 25)`);
    }
  }
  function step(){
    const to=angle();
    if(to==null){frame=0;return}
    const d=short(to-shown);
    shown=Math.abs(d)<.4?to:shown+d*.35;
    turn(shown);
    const name=document.querySelector('[data-huong]');if(name)name.textContent=compass(shown);
    frame=shown===to?0:requestAnimationFrame(step);
  }
  function move(){if(angle()==null)return;if(shown==null)shown=angle();if(!frame)frame=requestAnimationFrame(step)}
  function sensor(deg){mag=deg;move()}
  /* mỗi lần có vị trí: xe chạy thẳng đủ nhanh thì kéo dần về hướng GPS */
  function gps(){
    const h=S.heading;
    if(mag==null)return move();
    if(h==null||isNaN(h)||S.speed<15){prev=null;return}
    if(prev!=null&&Math.abs(short(h-prev))<6){off=short(off+short(h-mag-off)*.25);move()}
    prev=h;
  }
  function dial(x,y,d){
    const a=shown??angle(),on=a!=null,deg=on?a:0;
    const mark=([t,at])=>`<g transform="rotate(${at} 100 100)"><text data-a="${at}" x="100" y="34" text-anchor="middle" font-size="26" font-weight="800" fill="${at?'#8d9ab3':'#ff4d55'}" transform="rotate(${deg-at} 100 25)">${t}</text></g>`;
    let ticks='';for(let at=45;at<360;at+=90)ticks+=`<rect x="98" y="14" width="4" height="14" rx="2" fill="#8d9ab3" transform="rotate(${at} 100 100)"/>`;
    return`<svg class="a" data-compass role="img" aria-label="La bàn" style="left:${x}px;top:${y}px;opacity:${on&&(mag!=null||S.speed>=3)?1:.55}" width="${d}" height="${d}" viewBox="0 0 200 200"><circle cx="100" cy="100" r="96" fill="#141d30" stroke="#25314a" stroke-width="6"/>`
      +`<g data-rose transform="rotate(${-deg} 100 100)">${ticks}${[['B',0],['Đ',90],['N',180],['T',270]].map(mark).join('')}`
      +(on?'<path d="M100 44L117 100H83Z" fill="#ff4d55"/><path d="M100 156L117 100H83Z" fill="#8d9ab3"/>':'')
      +`</g><circle cx="100" cy="100" r="9" fill="#f4f7fc"/><path d="M100 0L109 14H91Z" fill="#3ee6c1"/></svg>`;
  }
  const C=window.Capacitor;
  if(C?.isNativePlatform?.()&&C.getPlatform?.()==='ios'){
    const call=m=>C.nativePromise('SpeedActivity',m,{}).catch(()=>{});
    C.nativeCallback('SpeedActivity','addListener',{eventName:'heading'},e=>{if(e&&e.value!=null)sensor(+e.value)});
    call('startHeading');
    /* tắt cảm biến khi app ra sau cho đỡ tốn pin */
    document.addEventListener('visibilitychange',()=>call(document.visibilityState==='visible'?'startHeading':'stopHeading'));
  }
  return{angle,dial,gps,sensor};
})();
window.COMPASS=COMPASS;
