'use strict';
/* Người nói: giọng máy (Linh) hoặc 3 giọng thu sẵn. Câu nào chưa thu (tên đường, trả lời câu hỏi...) vẫn do giọng máy đọc. */
const CLIPS=(()=>{
  const LIST=[['','Linh (giọng có sẵn trong máy)'],['hoaimy','Hoài My (nữ)'],['namminh','Nam Minh (nam)'],['ngot','Bé Ngọt (nữ, nhanh)']];
  let pack=null,loaded='';
  const key=t=>t.toLowerCase().replace(/\s+/g,' ').replace(/[.!?\s]+$/,'').trim();
  const parts=text=>String(text).split(/(?<=[.!?])\s+/).map(key).filter(Boolean);
  async function use(id){
    if(!id){pack=null;loaded='';return true}
    try{const data=await(await fetch('giong/'+id+'.json')).json();pack=data;loaded=id;return true}catch(e){return false}
  }
  const native=()=>!!window.Capacitor?.isNativePlatform?.();
  let ready=!native(); /* bản cài cũ trên máy chưa phát được giọng thu sẵn */
  if(native())window.Capacitor.nativePromise('SpeedActivity','features',{}).then(r=>ready=!!r?.clips).catch(()=>{});
  const has=text=>{if(!ready||!pack||loaded!==S.set.voice)return false;const p=parts(text);return p.length>0&&p.every(k=>pack[k])};
  const get=text=>parts(text).map(k=>pack[k]);
  async function play(text,rate){
    for(const data of get(text))await new Promise(done=>{const a=new Audio('data:audio/mpeg;base64,'+data);a.playbackRate=rate;a.onended=a.onerror=done;a.play().catch(done)});
  }
  const name=()=>(LIST.find(v=>v[0]===(S.set.voice||''))||LIST[0])[1];
  const SAMPLE='Còn 200 mét. Chú ý khu vực trường học, mình chạy chậm thôi';
  async function choose(id){
    S.set.voice=id;persist();
    if(!await use(id))return toast('Chưa tải được giọng này, bấm Cập nhật phiên bản rồi thử lại.');
    if(id&&!ready)return toast('Cần cài lại app qua máy Mac thì máy này mới phát được giọng mới.');
    const on=S.set.sound;S.set.sound=true;speak(SAMPLE);S.set.sound=on;
  }
  function pick(){
    PLUS.sheet('Chọn người nói',
      LIST.map(([id,n])=>`<button data-a="v" data-v="${id}" style="width:100%;margin-top:10px;border:0;border-radius:18px;background:${(S.set.voice||'')===id?'#1a73e8':'#25314a'};color:#fff;font:800 18px inherit;padding:18px">${n}</button>`).join('')
      +'<p style="color:#8d9ab3;font-size:15px">Bấm để nghe thử. Ba giọng thu sẵn đọc các câu cảnh báo, không kèm tên tài xế. Câu khác vẫn do giọng Linh đọc.</p>',
      (a,v)=>{choose(v);pick()});
  }
  if(typeof S!=='undefined'&&S.set.voice)use(S.set.voice);
  return{has,get,play,pick,name,use};
})();
window.CLIPS=CLIPS;
