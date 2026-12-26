'use strict';
/* Tài khoản và phân quyền trên từng máy. Mật khẩu băm PBKDF2; khoá API mã hoá AES-GCM.
   Đây là phân quyền trong app, không thay được khoá màn hình điện thoại. */
const Auth=(()=>{
  const K='cbtd_auth_v1',SK='cbtd_session';
  const db=Object.assign({users:[],keys:{}},load(K,{}));
  let me=null,apiKey=null,tries=0,wait=0;
  const put=()=>save(K,db),enc=new TextEncoder(),b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))),un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  async function derive(pw,salt){
    const base=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveBits']);
    return crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:210000,hash:'SHA-256'},base,512);
  }
  const aes=bits=>crypto.subtle.importKey('raw',bits.slice(32),'AES-GCM',false,['encrypt','decrypt']);
  const hash=bits=>b64(bits.slice(0,32));
  const find=n=>db.users.find(u=>u.name.toLowerCase()===String(n).trim().toLowerCase());
  async function add(name,pw,role){
    name=String(name).trim().slice(0,30);
    if(!name||String(pw).length<6)throw new Error('Cần tên đăng nhập và mật khẩu từ 6 ký tự.');
    if(find(name))throw new Error('Tên đăng nhập đã có.');
    if(!db.users.length)role='owner';else if(!me||me.role!=='owner')throw new Error('Chỉ chủ được thêm tài khoản.');
    const salt=crypto.getRandomValues(new Uint8Array(16)),bits=await derive(pw,salt);
    db.users.push({name,role,salt:b64(salt),hash:hash(bits)});put();
    if(db.users.length===1)await login(name,pw);
  }
  async function login(name,pw){
    if(Date.now()<wait)throw new Error('Sai quá nhiều lần. Đợi 30 giây.');
    const u=find(name),bits=u&&await derive(pw,un(u.salt));
    if(!u||hash(bits)!==u.hash){if(++tries>=5){tries=0;wait=Date.now()+30000}throw new Error('Sai tên hoặc mật khẩu.')}
    tries=0;me=u;apiKey=null;
    const k=db.keys[u.name];
    if(k)apiKey=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un(k.iv)},await aes(bits),un(k.data)));
    try{sessionStorage.setItem(SK,u.name)}catch(e){}
  }
  async function setKey(key,pw){
    if(!me)throw new Error('Cần đăng nhập.');
    const bits=await derive(pw,un(me.salt));if(hash(bits)!==me.hash)throw new Error('Mật khẩu không đúng.');
    if(!key){delete db.keys[me.name];apiKey=null;return put()}
    const iv=crypto.getRandomValues(new Uint8Array(12));
    db.keys[me.name]={iv:b64(iv),data:b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},await aes(bits),enc.encode(key)))};apiKey=key;put();
  }
  /* nhân viên: được lái, xem, lưu điểm; không được xoá, nhập/xuất, đổi cài đặt */
  const OWNER_ONLY=['wipe','point','import','export','toggle','tol','update'];
  function lock(){
    const el=document.getElementById('lock');
    el.hidden=false;el.innerHTML='<form><h2>Cảnh báo tốc độ</h2><input class="in" name="u" placeholder="Tên đăng nhập" autocomplete="username"><input class="in" name="p" type="password" placeholder="Mật khẩu" autocomplete="current-password"><button class="pb">Đăng nhập</button><p class="note" role="alert"></p></form>';
    el.firstChild.onsubmit=async e=>{e.preventDefault();const f=e.target;try{await login(f.u.value,f.p.value);el.hidden=true;el.innerHTML=''}catch(x){f.querySelector('p').textContent=x.message}};
  }
  const api={
    db,add,login,setKey,lock,
    me:()=>me,key:()=>apiKey,
    isOwner:()=>!db.users.length||me?.role==='owner',
    allow(act){if(!OWNER_ONLY.includes(act)||api.isOwner())return true;toast('Tài khoản nhân viên không có quyền này.');return false},
    remove(name){if(me?.role!=='owner'||name===me.name)return;db.users=db.users.filter(u=>u.name!==name);delete db.keys[name];put()},
    logout(){me=null;apiKey=null;try{sessionStorage.removeItem(SK)}catch(e){}lock()}
  };
  if(db.users.length&&!DEMO)lock();
  return api;
})();
window.Auth=Auth;
