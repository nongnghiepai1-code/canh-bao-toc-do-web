'use strict';
/* 6.1: giá xăng dầu Petrolimex ở góc màn Lái. Máy tự lấy qua webgia.com, hỏng thì giaxanghomnay.com (hai trang chép bảng giá Petrolimex). */
(()=>{
  const C=window.Capacitor,native=!!C?.isNativePlatform?.();
  const KEY='thang_gia_xang_v1';
  const SOURCES=[['webgia.com','https://webgia.com/gia-xang-dau/petrolimex/'],['giaxanghomnay.com','https://giaxanghomnay.com/']];
  const KINDS=[['do5','Dầu DO 0,001S-V',/DO 0,001S/i],['do2','Dầu DO 0,05S-II',/DO 0,05S/i],['a95','Xăng E10 RON 95-III',/RON 95[^|]*(mức 3|-III)/i],['a95v','Xăng E10 RON 95-V',/RON 95[^|]*(mức 5|-V)/i],['e5','Xăng E5 RON 92',/E5 RON 92/i],['hoa','Dầu hỏa',/Dầu hỏa/i]];
  function parse(html){
    const out={};
    for(const row of String(html).match(/<tr[\s\S]*?<\/tr>/gi)||[]){
      const cells=(row.match(/<t[hd][\s\S]*?<\/t[hd]>/gi)||[]).map(c=>c.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim());
      const kind=KINDS.find(k=>k[2].test(cells[0]||''));if(!kind||out[kind[0]])continue;
      const v=cells.slice(1).filter(c=>/^\d{1,2}[.,]\d{3}$/.test(c)).map(c=>+c.replace(/[.,]/g,'')).filter(n=>n>8000&&n<80000);
      if(v.length>=2)out[kind[0]]=[v[0],v[1]];
    }
    /* thiếu loại chính thì coi như trang đã đổi, không dùng */
    return out.a95&&(out.do5||out.do2)?out:null;
  }
  let data=load(KEY,null),busy=false,tried=0;
  const zone=()=>S.set.zone===1?0:1; /* Đắk Lắk, Tây Nguyên: vùng 2 */
  const diesel=()=>data?.p[S.set.diesel||'do5']?S.set.diesel||'do5':data?.p.do5?'do5':'do2';
  const money=n=>n.toLocaleString('vi-VN');
  const stale=()=>!data||Date.now()-data.at>24*3600000;
  const when=t=>new Date(t).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'numeric'});
  async function update(force){
    if(!native||busy||(!force&&Date.now()-tried<5*60000)||(!force&&data&&Date.now()-data.at<30*60000))return false;
    busy=true;tried=Date.now();let ok=false;
    for(const [name,url] of SOURCES){
      try{
        const r=await C.nativePromise('CapacitorHttp','request',{url,method:'GET',responseType:'text',connectTimeout:12000,readTimeout:12000,headers:{'User-Agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)','Cache-Control':'no-cache'}});
        const p=r.status===200&&parse(r.data);
        if(p){data={at:Date.now(),source:name,p};save(KEY,data);ok=true;break}
      }catch(e){}
    }
    busy=false;if(ok)render();return ok;
  }
  setInterval(update,60000);setTimeout(update,3000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')update()});

  /* ô nhỏ góc trên bên trái màn Lái */
  function corner(){
    const z=zone(),d=data&&data.p[diesel()];
    const line=(name,v)=>`<div style="display:flex;justify-content:space-between;gap:8px"><span style="color:#8d9ab3;font-size:31px">${name}</span><b class="num">${v?money(v[z]):'…'}</b></div>`;
    return`<button class="a" data-act="fuel" aria-label="Giá xăng dầu" style="left:52px;top:252px;width:266px;height:116px;border:0;border-radius:30px;background:#141d30;color:#f4f7fc;padding:10px 18px;font-family:inherit;font-size:35px;font-weight:700;line-height:1.35;text-align:left;opacity:${stale()?.55:1}">${line('Dầu',d)}${line('X95',data&&data.p.a95)}</button>`;
  }
  function show(){
    const z=zone(),btn=(t,a,on)=>`<button data-a="${a}" style="flex:1;border:0;border-radius:16px;background:${on?'#1a73e8':'#25314a'};color:#fff;font:800 17px inherit;padding:14px 8px">${t}</button>`;
    PLUS.sheet('Giá xăng dầu Petrolimex',
      (data?`<div style="color:${stale()?'#ffc66b':'#8d9ab3'};margin-bottom:10px">Lấy lúc ${when(data.at)} qua ${data.source}${stale()?' · đã cũ, kiểm tra mạng':''}</div>`
        +KINDS.filter(k=>data.p[k[0]]).map(k=>`<div style="display:flex;justify-content:space-between;background:#141d30;border-radius:16px;padding:14px;margin-bottom:8px${k[0]===diesel()?';border:2px solid #3ee6c1':''}"><span>${k[1]}</span><b>${money(data.p[k[0]][z])} đ</b></div>`).join('')
        :'<p>Chưa lấy được giá. Cần mạng.</p>')
      +`<div style="display:flex;gap:8px;margin-top:8px">${btn('Vùng 1','z1',z===0)}${btn('Vùng 2','z2',z===1)}</div>`
      +`<div style="display:flex;gap:8px;margin-top:8px">${btn('Xe đổ 0,001S','do5',diesel()==='do5')}${btn('Xe đổ 0,05S','do2',diesel()==='do2')}</div>`
      +`<div style="display:flex;gap:8px;margin-top:8px">${btn('Cập nhật ngay','now')}${btn('Đọc giá','say')}</div>`,
      async a=>{
        if(a==='z1'||a==='z2'){S.set.zone=+a[1];persist();render();show()}
        else if(a==='do5'||a==='do2'){S.set.diesel=a;persist();render();show()}
        else if(a==='now'){toast('Đang lấy giá...');if(await update(true))show();else toast('Chưa lấy được giá mới.')}
        else if(a==='say'&&data){const d=data.p[diesel()];speak(`Giá dầu ${d[zone()]} đồng một lít, xăng chín lăm ${data.p.a95[zone()]} đồng`)}
      });
  }
  /* cho trợ lý trả lời khi hỏi giá */
  async function answer(){
    if(stale())await update(true);
    const d=data?.p[diesel()];
    if(!d)return'Em chưa lấy được giá xăng dầu, chắc đang mất mạng.';
    return`Dầu ${money(d[zone()])} đồng một lít, xăng chín lăm ${money(data.p.a95[zone()])} đồng, vùng ${zone()+1}${stale()?`. Giá này lấy từ ${when(data.at)}, có thể đã cũ`:''}.`;
  }
  ACT.fuel=()=>{show();update()};
  window.FUEL={corner,parse,show,update,answer,price:()=>data?.p[diesel()]?.[zone()]||0};
})();
