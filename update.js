'use strict';
/* Nút "Cập nhật phiên bản": tải bản mới, kiểm tra chữ ký rồi chuyển app sang bản đó. */
const Updater=(()=>{
  const BASE='https://nongnghiepai1-code.github.io/canh-bao-toc-do-web/';
  const PUBLIC_KEY={"kty":"EC","crv":"P-256","x":"rbSkVDg9PaEpsB_mtXQPXxtObzX1prAn96N4l_KzZIo","y":"0XyM2AdOwog3_755Jfe3UPpc_Cl6x-JZsnAhtzl4QUQ"};
  const un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
  const REPO='nongnghiepai1-code/canh-bao-toc-do-web';
  /* lấy đúng bản vừa đẩy lên kho (có ngay); không hỏi được thì dùng trang web (chậm hơn khoảng 1 phút) */
  async function source(){
    try{
      const r=await fetch('https://api.github.com/repos/'+REPO+'/commits/main?t='+Date.now(),{headers:{accept:'application/vnd.github.sha'},cache:'no-store',signal:AbortSignal.timeout(8000)});
      const sha=(await r.text()).trim();
      if(r.ok&&/^[0-9a-f]{40}$/.test(sha))return'https://raw.githubusercontent.com/'+REPO+'/'+sha+'/';
    }catch(e){}
    return BASE;
  }
  const get=async(p,base)=>{const r=await fetch(base+p+'?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(p.startsWith('giong/')?180000:30000)});if(!r.ok)throw new Error('máy chủ trả lỗi '+r.status);return r};
  let busy=false;
  /* quiet: tự kiểm tra lúc mở app — chỉ lên tiếng khi thật sự có bản mới */
  async function run(quiet){
    if(busy)return;busy=true;
    try{
      if(!quiet)toast('Đang kiểm tra bản mới...');
      const base=await source(),{body,sig}=await(await get('update.json',base)).json();
      const key=await crypto.subtle.importKey('jwk',PUBLIC_KEY,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
      if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,un(sig),new TextEncoder().encode(body)))throw new Error('bản cập nhật sai chữ ký');
      const {version,files}=JSON.parse(body);
      if(version.localeCompare(APP_VERSION,undefined,{numeric:true})<=0)return quiet||toast('Đang là bản mới nhất ('+APP_VERSION+').');
      if(quiet&&S.speed>5)return; /* đang chạy xe thì để lần mở sau */
      const C=window.Capacitor;
      if(S.running)stop(); /* lưu hành trình trước khi nạp lại */
      if(!C?.isNativePlatform?.()){
        for(const k of await caches.keys())await caches.delete(k);
        return location.reload();
      }
      const call=(p,m,o)=>C.nativePromise(p,m,o||{}),dir='ionic_built_snapshots/'+version,directory='LIBRARY_NO_CLOUD';
      const list=Object.entries(files);let done=0;
      for(const [file,hash] of list){
        if(!/^[\w./-]+$/.test(file)||file.includes('..'))throw new Error('tên file không hợp lệ');
        toast('Đang tải bản '+version+' ('+(++done)+'/'+list.length+')');
        const sum=async d=>b64(new Uint8Array(await crypto.subtle.digest('SHA-256',d)));
        let data=await fetch(file,{cache:'no-store'}).then(async r=>r.ok?new Uint8Array(await r.arrayBuffer()):null).catch(()=>null);
        if(!data||await sum(data)!==hash)data=new Uint8Array(await(await get(file,base)).arrayBuffer());
        if(await sum(data)!==hash)throw new Error('file tải về bị sai, thử lại sau ít phút');
        await call('Filesystem','writeFile',{path:dir+'/'+file,directory,data:b64(data),recursive:true});
      }
      const {uri}=await call('Filesystem','getUri',{path:dir,directory});
      const path=decodeURIComponent(uri.replace(/^file:\/\//,''));
      /* gửi liền hai lệnh: lệnh đầu nạp lại trang, lệnh sau ghi nhớ cho lần mở sau */
      call('WebView','setServerBasePath',{path});
      call('WebView','persistServerBasePath');
    }catch(e){if(!quiet)toast('Không cập nhật được: '+(e.message||e))}
    finally{busy=false}
  }
  if(window.Capacitor?.isNativePlatform?.())setTimeout(()=>run(true),4000);
  return{run};
})();
