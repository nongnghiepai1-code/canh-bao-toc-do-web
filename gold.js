'use strict';
/* 6.2: giá vàng SJC ở góc trên bên phải màn Lái. Lấy qua webgia.com, hỏng thì giavang.org. Giữ trong app theo đồng/lượng. */
(()=>{
  const C=window.Capacitor,native=!!C?.isNativePlatform?.();
  const KEY='thang_gia_vang_v1';
  const SOURCES=[['webgia.com','https://webgia.com/gia-vang/sjc/'],['giavang.org','https://giavang.org/']];
  function parse(html){
    const out={};
    for(const row of String(html).match(/<tr[\s\S]*?<\/tr>/gi)||[]){
      const cells=(row.match(/<t[hd][\s\S]*?<\/t[hd]>/gi)||[]).map(c=>c.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim());
      const names=cells.filter(c=>!/^[\d.,]+$/.test(c)).join(' ');
      const kind=/nhẫn.*SJC|SJC.*nhẫn/i.test(names)?'ring':/SJC 1L|(^| )SJC$/i.test(names)?'bar':null;
      if(!kind||out[kind])continue;
      /* webgia ghi đồng/chỉ (13.150.000), giavang ghi nghìn đồng/lượng (131.500) */
      const v=cells.filter(c=>/^\d{1,3}([.,]\d{3}){1,2}$/.test(c)).map(c=>+c.replace(/[.,]/g,'')).map(n=>n>1e6?n*10:n*1000).filter(n=>n>3e7&&n<6e8);
      if(v.length>=2&&v[1]>=v[0])out[kind]=[v[0],v[1]]; /* [mua vào, bán ra] */
    }
    return out.bar?out:null;
  }
  let data=load(KEY,null),busy=false,tried=0;
  const stale=()=>!data||Date.now()-data.at>6*3600000;
  const short=n=>vn(n/1e6,1);
  const money=n=>n.toLocaleString('vi-VN');
  const when=t=>new Date(t).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'numeric'});
  async function update(force){
    if(!native||busy||(!force&&Date.now()-tried<5*60000)||(!force&&data&&Date.now()-data.at<15*60000))return false;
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
  setInterval(update,60000);setTimeout(update,4000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')update()});

  function corner(){
    const b=data&&data.p.bar;
    const line=(name,v)=>`<div style="display:flex;justify-content:space-between;gap:8px"><span style="color:#ffc66b;font-size:31px">${name}</span><b class="num">${v?short(v):'…'}</b></div>`;
    return`<button class="a" data-act="gold" aria-label="Giá vàng SJC, triệu đồng một lượng" style="left:888px;top:252px;width:266px;height:116px;border:0;border-radius:30px;background:#141d30;color:#f4f7fc;padding:10px 18px;font-family:inherit;font-size:35px;font-weight:700;line-height:1.35;text-align:left;opacity:${stale()?.55:1}">${line('V.mua',b&&b[0])}${line('V.bán',b&&b[1])}</button>`;
  }
  function show(){
    const btn=(t,a)=>`<button data-a="${a}" style="flex:1;border:0;border-radius:16px;background:#25314a;color:#fff;font:800 17px inherit;padding:14px 8px">${t}</button>`;
    const card=(name,v)=>`<div style="background:#141d30;border-radius:18px;padding:14px;margin-bottom:9px"><b style="color:#ffc66b">${name}</b><div style="display:flex;justify-content:space-between;margin-top:8px"><span>Mua vào</span><b>${money(v[0])} đ/lượng</b></div><div style="display:flex;justify-content:space-between"><span>Bán ra</span><b>${money(v[1])} đ/lượng</b></div><div style="color:#8d9ab3;font-size:14px;margin-top:6px">Một chỉ: mua ${money(v[0]/10)} · bán ${money(v[1]/10)}</div></div>`;
    PLUS.sheet('Giá vàng SJC',
      (data?`<div style="color:${stale()?'#ffc66b':'#8d9ab3'};margin-bottom:10px">Lấy lúc ${when(data.at)} qua ${data.source}, giá tại TP.HCM${stale()?' · đã cũ, kiểm tra mạng':''}. Tiệm ở địa phương có thể khác.</div>`
        +card('Vàng miếng SJC',data.p.bar)+(data.p.ring?card('Vàng nhẫn SJC 99,99%',data.p.ring):'')
        :'<p>Chưa lấy được giá. Cần mạng.</p>')
      +`<div style="display:flex;gap:8px;margin-top:8px">${btn('Cập nhật ngay','now')}${btn('Đọc giá','say')}</div>`,
      async a=>{
        if(a==='now'){toast('Đang lấy giá...');if(await update(true))show();else toast('Chưa lấy được giá mới.')}
        else if(a==='say'&&data)speak(`Vàng miếng S J C mua vào ${short(data.p.bar[0])} triệu, bán ra ${short(data.p.bar[1])} triệu một lượng`);
      });
  }
  async function answer(){
    if(stale())await update(true);
    const b=data?.p.bar;
    if(!b)return'Em chưa lấy được giá vàng, chắc đang mất mạng.';
    return`Vàng miếng S J C mua vào ${short(b[0])} triệu, bán ra ${short(b[1])} triệu một lượng${stale()?`. Giá này lấy từ ${when(data.at)}, có thể đã cũ`:''}.`;
  }
  ACT.gold=()=>{show();update()};
  window.GOLD={corner,parse,show,update,answer};
})();
