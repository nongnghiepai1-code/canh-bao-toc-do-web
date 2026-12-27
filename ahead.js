'use strict';
/* 6.3: "Phía trước có gì": liệt kê điểm chú ý trong 5 cây số theo hướng xe (hoặc theo tuyến đang dẫn). */
(()=>{
  const NAME={light:'đèn giao thông',rail:'đường sắt',bump:'gờ giảm tốc',toll:'trạm thu phí',school:'trường học',market:'chợ',bridge:'cầu hẹp',camera:'camera tốc độ'};
  const at=([lat,lng])=>({lat,lng});
  const far=m=>m<950?Math.max(50,Math.round(m/50)*50)+' mét':vn(m/1000,1)+' cây số';
  function list(range=5000){
    if(!S.fix)return null;
    let line=null;
    if(navi?.line?.length>1){
      let near=0,best=Infinity;navi.line.forEach((p,i)=>{const d=dist(S,at(p));if(d<best){best=d;near=i}});
      if(best<300)line=navi.line.slice(near).map(at);
    }
    if(!line&&S.heading==null)return null;
    /* vị trí mẫu dọc đường sắp đi, mỗi 200 mét */
    const path=[{lat:S.lat,lng:S.lng,m:0}];
    if(line){let m=0;for(let i=1;i<line.length&&m<range;i++){const a=line[i-1],b=line[i],len=dist(a,b);for(let d=200;d<len;d+=200)path.push({lat:a.lat+(b.lat-a.lat)*d/len,lng:a.lng+(b.lng-a.lng)*d/len,m:m+d});m+=len;path.push({...b,m})}}
    else for(let d=200;d<=range;d+=200)path.push({lat:S.lat+d*Math.cos(S.heading*R)/111320,lng:S.lng+d*Math.sin(S.heading*R)/(111320*Math.cos(S.lat*R)),m:d});
    const cams=(S.points||[]).concat((window.CAMS||[]).map(c=>({type:'camera',lat:c[0],lng:c[1]}))).filter(p=>p.type==='camera');
    const all=new Map();
    for(const q of path){
      if(q.m>range)break;
      for(const p of nearSpots(q).concat(cams)){
        if(dist(q,p)>(line?120:250))continue;
        const d=dist(S,p);
        if(d<30||d>range||(!line&&angle(S.heading,bearing(S,p))>30))continue;
        all.set(p.type+p.lat.toFixed(4)+p.lng.toFixed(4),{type:p.type,m:line?q.m:d,lat:p.lat,lng:p.lng});
      }
    }
    /* cùng loại nằm sát nhau (một trường nhiều dãy, ngã tư nhiều đèn) thì tính một */
    const out=[];
    for(const x of [...all.values()].sort((a,b)=>a.m-b.m))if(!out.some(y=>y.type===x.type&&dist(x,y)<250))out.push(x);
    return out;
  }
  function words(){
    const l=list();
    if(!l)return'Chạy một đoạn cho em biết hướng đi rồi hỏi lại nghen.';
    if(!l.length)return'Năm cây số phía trước em không thấy điểm nào trên bản đồ. Bản đồ có thể thiếu, mình vẫn để ý đường nghen.';
    return'Phía trước có '+l.slice(0,4).map(x=>`${NAME[x.type]||x.type} cách ${far(x.m)}`).join(', ')+'.';
  }
  function show(){
    const l=list(),text=words();
    PLUS.sheet('Phía trước có gì?',
      (l&&l.length?l.slice(0,14).map(x=>`<div style="display:flex;justify-content:space-between;background:#141d30;border-radius:16px;padding:14px;margin-bottom:8px"><span>${NAME[x.type]||x.type}</span><b>${far(x.m)}</b></div>`).join(''):`<p>${esc(text)}</p>`)
      +'<button data-a="say" style="width:100%;margin-top:10px;border:0;border-radius:18px;background:#25314a;color:#fff;font:800 18px inherit;padding:16px">Đọc cho nghe</button>',
      ()=>speak(text));
    speak(text);
  }
  window.AHEAD={list,show,say:words};
})();
