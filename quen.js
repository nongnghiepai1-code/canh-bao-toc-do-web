'use strict';
/* Đường quen: chỗ nào đã đi qua 3 lần mà không vượt tốc thì thôi đọc, chỉ còn hiện trên màn.
   Đang chạy quá thì vẫn nhắc ngay, và vượt tốc ở chỗ nào thì chỗ đó học lại từ đầu. Chỉ lưu trên máy. */
const QUEN=(()=>{
  const K='thang_quen_v1',NEED=3,GAP=10*60000,FORGET=90*864e5;
  let list=load(K,[]),pending=[];
  const fast=()=>S.over||(S.limit!=null&&S.speed>S.limit+S.set.tol);
  /* span 0: một điểm cố định (camera, trường...). span > 0: nhắc theo đoạn (cua, dốc), tính từ chỗ xe đang ở */
  const find=(kind,p,span)=>list.find(e=>e.k===kind&&dist(e,p)<=(span?150:60));
  function quiet(kind,p,span=0){
    if(S.set.quen===false||S.sim||p.demo)return false;
    const e=find(kind,p,span);
    if(!pending.some(x=>x.kind===kind&&dist(x.p,p)<=(span?150:60)))
      pending.push({kind,p:{lat:p.lat,lng:p.lng},span,min:dist(S,p),over:0,at:Date.now()});
    return !!e&&e.n>=NEED&&Date.now()-e.at<FORGET&&!fast();
  }
  function close(x){
    if(x.min>(x.span||120))return; /* rẽ đi trước khi tới nơi thì không tính */
    const now=Date.now();let e=find(x.kind,x.p,x.span);
    if(!e){e={k:x.kind,lat:x.p.lat,lng:x.p.lng,n:0,at:0};list.push(e)}
    if(x.over>=3){e.n=0;e.at=now} /* 3 lần đo liền quá tốc, bỏ qua GPS nhảy lẻ */
    else if(now-e.at>=GAP){e.n=now-e.at>FORGET?1:Math.min(NEED,e.n+1);e.at=now}
    else return;
    if(list.length>1500)list=list.sort((a,b)=>b.at-a.at).slice(0,1200);
    save(K,list);
  }
  function fix(){
    pending=pending.filter(x=>{
      const d=dist(S,x.p);x.min=Math.min(x.min,d);
      if(S.over)x.over++;
      if(d<=x.min+(x.span||80)&&Date.now()-x.at<5*60000)return true;
      close(x);return false;
    });
  }
  return{quiet,fix,count:()=>list.filter(e=>e.n>=NEED&&Date.now()-e.at<FORGET).length,clear(){list=[];pending=[];save(K,list)}};
})();
window.QUEN=QUEN;
