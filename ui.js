'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const vn=(n,d=1)=>n.toFixed(d).replace('.',',');
const I=(n,s=48,c='currentColor',w=2)=>`<i data-lucide="${n}" data-s="${s}" style="color:${c};stroke-width:${w};display:block;width:${s}px;height:${s}px"></i>`;
const icons=()=>{if(!window.lucide)return;lucide.createIcons();document.querySelectorAll('svg[data-s]').forEach(e=>{e.setAttribute('width',e.dataset.s);e.setAttribute('height',e.dataset.s)})};
/* phần tử đặt đúng toạ độ ảnh mẫu (rộng 1206) */
const T=(x,y,html,style='',cls='')=>`<div class="a ${cls}" style="left:${x}px;top:${y}px;${style}">${html}</div>`;
const box=(cls,x,y,w,h,html='',style='',attr='')=>`<${cls.startsWith('btn')?'button':'div'} ${attr} class="${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${style}">${html}</${cls.startsWith('btn')?'button':'div'}>`;
const sign=(x,y,d,v,font,attr='')=>`<div ${attr} class="sign num" style="left:${x}px;top:${y}px;width:${d}px;height:${d}px;border-width:${Math.max(6,d*.075)}px;font-size:${font}px">${v??'--'}</div>`;
const C=(t,x,y,s,w=400,c='',extra='')=>T(x,y,t,`font-size:${s}px;font-weight:${w};line-height:1.3;${extra}`,c);
const header=(title,sub,icon,act)=>`<div class="a h1">${title}</div><div class="a sub gray">${sub}</div>`+(icon?`<${act?'button':'div'} class="ic" ${act?`data-act="${act}"`:''} style="left:1090px;top:133px;width:106px;height:106px">${I(icon,58)}</${act?'button':'div'}>`:'');

function gauge(cx,cy,r,w,value,id,max=120){
  const p=(a,rr)=>[cx+rr*Math.cos(a*R),cy+rr*Math.sin(a*R)];
  const arc=(a,b,rr=r)=>`M${p(a,rr)}A${rr} ${rr} 0 ${b-a>180?1:0} 1 ${p(b,rr)}`;
  const f=Math.max(.001,Math.min(value/max,1)),end=140+260*f;
  let ticks='';for(let i=0;i<=52;i++){const a=140+5*i,big=i%4===0;ticks+=`<path d="M${p(a,r+w/2+(big?-1:3))}L${p(a,r+w/2+(big?26:17))}" stroke="${big?'#91a3b8':'#4a5a6e'}" stroke-width="${big?5:3}"/>`}
  const red=S.over;
  return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${cx-r}" y1="${cy+r*.7}" x2="${cx}" y2="${cy-r}"><stop stop-color="${red?'#ff5563':'#3ee6c1'}"/><stop offset="1" stop-color="${red?'#ffab80':'#3ee6c1'}"/></linearGradient></defs>${ticks}
  <path d="${arc(140,400)}" fill="none" stroke="#263747" stroke-width="${w}"/><path d="${arc(140,end)}" fill="none" stroke="url(#${id})" stroke-width="${w}" stroke-linecap="round"/><circle cx="${p(end,r)[0]}" cy="${p(end,r)[1]}" r="${w/2+2}" fill="${red?'#ffd5c8':'#cffff0'}"/>`;
}
/* góc trên màn lái: nhiệt độ ngoài trời (độ C) và hướng xe viết bằng chữ, không dùng số độ kẻo nhầm với nhiệt độ */
const compass=h=>[S.temp!=null&&S.fix?S.temp+'°C':'',h==null?'':['Bắc','Đông Bắc','Đông','Đông Nam','Nam','Tây Nam','Tây','Tây Bắc'][Math.round(h/45)%8]].filter(Boolean).join(' · ');
const status=()=>S.over?['Đang vượt quá tốc độ!','#ff7b85','shield-alert']:S.limit==null?['Chưa có giới hạn tốc độ','#919db0','shield']:['Trong giới hạn tốc độ','#3ee6c1','shield-check'];
function alertInfo(){
  const p=S.near;if(!p||S.nearDist>Math.max(radius(),DEMO?400:0))return null;
  if(SPOT[p.type])return {icon:SPOT[p.type][0],title:SPOT[p.type][1],sub:SPOT[p.type][4]||'Theo bản đồ OpenStreetMap',d:Math.round(S.nearDist),u:'m'};
  return {icon:p.type==='camera'?'camera':p.type==='residential'?'house':'gauge',title:p.type==='camera'?'Camera phía trước':p.type==='residential'?'Khu dân cư phía trước':`Biển ${p.value} phía trước`,
    sub:p.heading!=null&&S.heading!=null&&angle(p.heading,S.heading)<=50?'Cùng chiều di chuyển':'Điểm đã lưu',d:S.nearDist>=1000?vn(S.nearDist/1000):Math.round(S.nearDist),u:S.nearDist>=1000?'km':'m'};
}

/* ---------- các màn hình ---------- */
const V={};
/* biển viền đứt nét = giới hạn ước tính theo luật, chưa phải biển thật */
const estSign=h=>S.est?h.replace('class="sign num','class="sign est num'):h;
/* la bàn: đầu xe luôn ở phía trên, kim đỏ chỉ hướng Bắc. Hướng lấy từ GPS nên đứng yên thì giữ hướng cũ, vẽ mờ. */
function compassDial(x,y,d){
  const h=S.heading,on=h!=null&&!isNaN(h),turn=on?-h:0;
  const mark=([t,a])=>`<g transform="rotate(${a} 100 100)"><text x="100" y="34" text-anchor="middle" font-size="26" font-weight="800" fill="${a?'#8d9ab3':'#ff4d55'}" transform="rotate(${-a-turn} 100 25)">${t}</text></g>`;
  let ticks='';for(let a=45;a<360;a+=90)ticks+=`<rect x="98" y="14" width="4" height="14" rx="2" fill="#8d9ab3" transform="rotate(${a} 100 100)"/>`;
  return`<svg class="a" role="img" aria-label="La bàn" style="left:${x}px;top:${y}px;opacity:${on&&S.speed>=3?1:.55}" width="${d}" height="${d}" viewBox="0 0 200 200"><circle cx="100" cy="100" r="96" fill="#141d30" stroke="#25314a" stroke-width="6"/>`
    +`<g transform="rotate(${turn} 100 100)">${ticks}${[['B',0],['Đ',90],['N',180],['T',270]].map(mark).join('')}`
    +(on?'<path d="M100 44L117 100H83Z" fill="#ff4d55"/><path d="M100 156L117 100H83Z" fill="#8d9ab3"/>':'')
    +`</g><circle cx="100" cy="100" r="9" fill="#f4f7fc"/><path d="M100 0L109 14H91Z" fill="#3ee6c1"/></svg>`;
}
V.drive=()=>{
  const a=alertInfo(),over=S.over,dim=over?'#e3a4a8':'#8d9ab3',accent=over?'#ff4d55':'#3ee6c1';
  const cx=603,cy=760,r=450,p=d=>[cx+r*Math.cos(d*R),cy+r*Math.sin(d*R)];
  const arc=(x,y)=>`M${p(x)}A${r} ${r} 0 ${y-x>180?1:0} 1 ${p(y)}`;
  const end=135+270*Math.max(.002,Math.min(S.speed/120,1));
  let h=C(`<span class="dot"></span>${S.fix?'GPS tốt':S.running?'Đang dò GPS':'GPS đang tắt'}${S.acc!=null&&S.fix?` · ± ${Math.round(S.acc)} m`:''}`,66,118,34,700,'',`color:${S.fix?accent:dim}`)
   +C('Thắng GPS',64,170,58,800)+(compass(S.heading)?C(compass(S.heading),480,152,52,800,'',`width:500px;text-align:right;white-space:nowrap;color:#f4f7fc`):'')
   +`<button class="ic" data-act="sound" style="left:1018px;top:122px;width:124px;height:124px;border-radius:40px">${I(S.set.sound?'volume-2':'volume-x',60)}</button>`
   +`<svg class="a" style="left:0;top:0" width="1206" height="1160"><path d="${arc(135,405)}" fill="none" stroke="${over?'#4d171d':'#1b2538'}" stroke-width="66" stroke-linecap="round"/><path d="${arc(135,end)}" fill="none" stroke="${accent}" stroke-width="66" stroke-linecap="round"/></svg>`
   +T(203,520,`<b class="num">${shownSpeed()}</b>`,'width:800px;text-align:center;font-size:390px;line-height:420px;letter-spacing:-8px')
   +C('km/h',203,940,58,400,'num',`width:800px;text-align:center;color:${dim}`)
   +compassDial(62,1128,246)
   +estSign(sign(453,1045,300,S.limit,130))
   +'<button class="a" data-act="fixlimit" aria-label="Sửa giới hạn tốc độ" style="left:453px;top:1045px;width:300px;height:300px;border:0;border-radius:50%;background:transparent"></button>'
   +(window.FUEL?FUEL.corner():'')+(window.GOLD?GOLD.corner():'');
  const card=(bg,html)=>box('a',52,1390,1102,300,html,`background:${bg};border-radius:72px`);
  if(over)h+=card('#ff4d55','')+C(driver()?esc(Driver())+', giảm tốc!':'Giảm tốc độ',52,1442,driver()?76:104,800,'','width:1102px;text-align:center;color:#2a0a0e')+C(`Vượt ${S.speed-S.limit} km/h${S.est?' (ước tính)':''}`,52,1592,50,700,'','width:1102px;text-align:center;color:#2a0a0e');
  else if(a){
    const near=Math.max(.04,Math.min(1-S.nearDist/radius(),1));
    h+=card('#141d30','')+`<div class="a" style="left:104px;top:1442px;width:136px;height:136px;border-radius:50%;background:#ffc66b;padding:33px">${I(a.icon,70,'#0a0f1c',2.4)}</div>`
     +C(a.title,276,1450,46,800)+C(a.sub,276,1518,36,400,'',`color:${dim}`)
     +T(760,1470,`<b style="font-size:72px">${a.d}</b> <b style="font-size:36px">${a.u}</b>`,'width:342px;text-align:right','gold')
     +box('a',104,1620,998,26,`<div style="width:${near*100}%;height:100%;border-radius:13px;background:#ffc66b"></div>`,'border-radius:13px;background:#25314a');
  }else h+=card('#141d30','')+C(S.limit==null?'Chưa có giới hạn tốc độ':'Đúng tốc độ',52,1468,58,800,'',`width:1102px;text-align:center;color:${S.limit==null?'#f4f7fc':accent}`)
     +C(S.est?`Tối đa ${S.limit} km/h theo luật (ước tính) · chạm biển để sửa`:'Biển sai hoặc chưa có? Chạm vào biển để sửa',52,1570,34,400,'gray','width:1102px;text-align:center');
  h+=box('btn',52,1735,532,160,I('navigation',48)+'Google','color:#7da0ff','data-act="gmaps"')
   +box(S.running?'btn red':'btn mint',622,1735,532,160,I(S.running?'square':'play',52)+(S.running?'Dừng':'Bật GPS'),'','data-act="gps"')
   +C('Lưu nhanh',55,1945,48,800)+C('Theo hướng xe',752,1957,32,400,'gray','width:399px;text-align:right');
  [40,50,60,80,90,100,120].forEach((v,i)=>{const x=[52,427.5,803][i%3],y=2030+Math.floor(i/3)*140;h+=box('btn',x,y,351,123,sign(127,14,95,v,40),'',`data-act="save" data-v="speed:${v}"`)});
  h+=box('btn',427.5,2310,351,123,I('camera',48)+'Camera','color:#ffc66b','data-act="save" data-v="camera:0"')+box('btn',803,2310,351,123,I('house',48)+'Dân cư','color:#7da0ff','data-act="save" data-v="residential:50"')
   +box('btn',52,2610,532,131,I('moon',48)+'Màn tối giản','','data-act="minimal"')+box('btn',622,2610,532,131,I('database',48)+'Học & chia sẻ','','data-act="plusmenu"')
   +box('btn',52,2465,532,131,I('scan-line',48)+'HUD kính lái','','data-act="hud"')+box('btn',622,2465,532,131,I('circle-off',48)+'Hết giới hạn','','data-act="clear"');
  return [h,3045];
};

let navi=null,pick=null,adding=false,pType='speed',pVal=60;
/* ---------- tab Bản đồ: bố cục kiểu app dẫn đường, nền sáng ---------- */
const gbox=(x,y,w,h,html,style='',act='',v='')=>`<${act?'button':'div'} class="a g" ${act?`data-act="${act}"`:''} ${v!==''?`data-v="${v}"`:''} style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${style}">${html}</${act?'button':'div'}>`;
const gmid=(icon,text,size=48)=>`<span style="display:flex;align-items:center;justify-content:center;gap:18px;height:100%">${icon?I(icon,size):''}${text}</span>`;
V.map=()=>{
  const m=parseFloat(getComputedStyle($('page')).marginTop)||-80,H=Math.max(1900,innerHeight/zoom),total=H-m,bottom=total-240;
  const n=navi,st=n&&n.steps[n.i],a=alertInfo(),blue='#1a73e8',grey='color:#5f6368';
  let h=`<div id="mapslot" data-y="${-m}" data-h="${H}" data-g="1"></div>`;
  const search=(ph,val)=>gbox(36,96,1134,144,'','border-radius:72px')+T(78,142,I('map-pin',54,'#ea4335'),'z-index:3')
    +`<input id="q" type="text" class="a" enterkeyhint="search" placeholder="${ph}" value="${esc(val)}" style="left:164px;top:134px;width:830px;height:70px;font-size:44px;color:#202124;z-index:3">`
    +(val?gbox(1040,110,116,116,gmid('x',''),'box-shadow:none;border-radius:50%;'+grey,'qclear'):gbox(1040,110,116,116,gmid('mic',''),'box-shadow:none;border-radius:50%;color:'+blue,'voice'));
  const chips=list=>`<div class="a gchips" style="left:0;top:264px;width:1206px">${list.map(([act,icon,text,v])=>`<button class="g" data-act="${act}" ${v?`data-v="${v}"`:''}>${I(icon,40)}${text}</button>`).join('')}</div>`;
  const locate=y=>gbox(1032,y,138,138,gmid('locate-fixed','',62),'border-radius:50%;color:'+blue,'locate-fixed');
  if(adding){
    h+=search('Tìm địa điểm','');
    const top=bottom-640;
    h+=locate(top-175)+gbox(0,top,1206,700,'','border-radius:60px 60px 0 0')+C(pick?'Vị trí đã chọn':'Chạm bản đồ để chọn vị trí',60,top+40,52,800,'gink')
      +C(pick?`${pick.lat.toFixed(5)}, ${pick.lng.toFixed(5)}`:'Hoặc tìm địa điểm ở ô phía trên',60,top+118,34,400,'num ggray');
    [['speed','gauge','Biển tốc độ'],['camera','camera','Camera'],['residential','house','Dân cư']].forEach(([k,ic,t],i)=>h+=gbox(48+i*376,top+190,358,100,gmid(ic,t,40),`border-radius:50px;box-shadow:none;border:3px solid ${pType===k?blue:'#dadce0'};${pType===k?'background:#e8f0fe;color:'+blue:''}`,'ptype',k));
    if(pType==='speed')[40,50,60,80,90].forEach((v,i)=>h+=gbox(48+i*224,top+318,214,140,sign(56,19,102,v,44),`border-radius:36px;box-shadow:none;background:${pVal===v?'#e8f0fe':'#f1f3f4'}`,'pval',v));
    h+=gbox(48,top+488,500,112,gmid('','Hủy'),'border-radius:56px;box-shadow:none;border:3px solid #dadce0;font-weight:700;color:'+blue,'addclose')
      +gbox(584,top+488,574,112,gmid('map-pin-plus','Lưu điểm'),`border-radius:56px;background:${blue};color:#fff;font-weight:700`,'addsave');
    return [h,total];
  }
  if(st)h+=gbox(36,96,1134,250,'','background:#0f7b5f;border-radius:52px;color:#fff')
    +T(80,150,I(st.icon,130,'#fff'),'z-index:3')+C(st.dist>=1000?vn(st.dist/1000)+' km':Math.round(st.dist)+' m',260,128,78,800,'gwhite')+C(st.turn+' '+esc(st.road),260,236,44,400,'gwhite','max-width:870px;overflow:hidden;text-overflow:ellipsis');
  else h+=search('Tìm kiếm ở đây',n?n.name:'')+chips([['add','map-pin-plus','Thêm điểm'],['osm','download','Tải biển báo'],['tab','bookmark','Đã lưu','points'],['sound',S.set.sound?'volume-2':'volume-x','Âm thanh']]);
  /* bảng tốc độ gom một chỗ: tốc độ thật · giới hạn · cảnh báo, ngay cả khi đang dẫn đường */
  const top=bottom-450,over=S.over,ink=over?'#fff':'#202124',soft=over?'#ffd9d6':'#5f6368';
  h+=gbox(1032,st?380:420,138,138,gmid('layers','',60),'border-radius:50%;'+grey,'layers')+locate(top-170);
  h+=gbox(300,top-150,606,120,gmid('navigation',navi?'Dẫn bằng Google Maps':'Mở Google Maps',42),`border-radius:60px;background:#fff;color:${blue};font-weight:700`,'gmaps');
  h+=gbox(0,top,1206,520,'',`border-radius:60px 60px 0 0;${over?'background:#d93025':''}`);
  h+=T(30,top+30,`<b class="num" style="display:block;font-size:170px;line-height:190px;color:${ink}">${shownSpeed()}</b><span style="display:block;font-size:32px;line-height:40px;color:${soft}">km/h</span>`,'width:350px;text-align:center;z-index:3')
    +estSign(sign(390,top+45,220,S.limit,96).replace('class="sign num" style="','class="sign num" style="z-index:3;'));
  const msg=over?[driver()?esc(Driver())+', giảm tốc!':'Giảm tốc độ',`Vượt ${S.speed-S.limit} km/h`+(a&&S.near.type==='camera'?` · Camera ${a.d} ${a.u}`:'')]
    :a?[a.title,`Còn ${a.d} ${a.u}`]
    :!S.running?['GPS đang tắt','Bấm Bật GPS']
    :S.limit==null?['Chưa có giới hạn','Đoạn này chưa có dữ liệu']:['Đúng tốc độ',S.est?`Tối đa ${S.limit} theo luật (ước tính)`:`Giới hạn ${S.limit} km/h`];
  h+=T(645,top+60,`<b style="display:block;font-size:54px;line-height:76px;white-space:normal;color:${a&&!over?'#b06000':ink}">${msg[0]}</b><span style="display:block;font-size:40px;line-height:60px;color:${soft}">${msg[1]}</span>`,'width:535px;white-space:normal;z-index:3');
  const btn=(x,w,icon,text,bg,fg,act)=>gbox(x,top+305,w,112,gmid(icon,text,44),`border-radius:56px;box-shadow:none;background:${bg};color:${fg};font-weight:700`,act);
  if(n)h+=T(48,top+325,`<b style="font-size:56px;color:${over?'#fff':'#188038'}">${n.min} phút</b> <span style="font-size:36px;color:${soft}">${vn(n.km)} km</span>`,'z-index:3')
    +btn(620,250,'x','Thoát',over?'#fff':'#d93025',over?'#d93025':'#fff','navend')+btn(890,268,'navigation','Về xe',blue,'#fff','locate-fixed');
  else h+=btn(48,520,'search','Tìm đường',blue,'#fff','gsearch')
    +(S.running?btn(604,554,'map-pin-plus','Thêm điểm',over?'#fff':'#e8f0fe',blue,'add'):btn(604,554,'play','Bật GPS','#188038','#fff','gps'));
  return [h,total];
};

let filter='all';
const counts=()=>['manual','osm','import'].map(s=>S.points.filter(p=>p.source===s).length);
V.points=()=>{
  const c=DEMO?[72,48,8]:counts(),total=c[0]+c[1]+c[2],list=S.points.filter(p=>filter==='all'||p.type===filter);
  let h=header('Điểm đã lưu','Dữ liệu ngoại tuyến','trash-2','wipe')+box('card',55,304,1097,398)+C('TỔNG ĐIỂM CẢNH BÁO',96,344,30,700,'gray')
   +T(96,405,`<b style="font-size:154px;line-height:188px">${total}</b><span class="gray" style="font-size:42px;margin-left:34px">điểm</span>`);
  let x=96;['#77f7d4','#779dff','#ffc66b'].forEach((col,i)=>{const w=total?Math.max(c[i]?38:0,449*c[i]/total):0;h+=box('a',x,614,w,16,'',`background:${col};border-radius:8px`);x+=w+(w?9:0)});
  ['Tự lưu','OSM','Nhập'].forEach((n,i)=>h+=T(688,371+i*96,`<span class="dot" style="color:${['#3ee6c1','#779dff','#ffc66b'][i]}"></span><span class="gray">${n}</span>`,'font-size:35px')+T(900,367+i*96,`<b>${c[i]}</b>`,'width:207px;text-align:right;font-size:50px'));
  h+=box('btn',55,734,532,124,I('download',48)+'Nhập JSON / GPX','','data-act="import"')+box('btn',619,734,533,124,I('upload',48)+'Xuất JSON','','data-act="export"')
   +box('seg',55,890,1097,116,[['all','Tất cả'],['speed','Tốc độ'],['camera','Camera'],['residential','Dân cư']].map(([k,n])=>`<button data-act="filter" data-v="${k}" class="${filter===k?'on':''}">${n}</button>`).join(''))
   +C('Danh sách điểm',55,1035,48,800)+C(`${DEMO?128:list.length} điểm`,752,1047,32,400,'gray','width:399px;text-align:right');
  const rows=Math.max(list.length,1),H=list.length?rows*186.4+33:200;
  h+=box('card soft',55,1123,1097,H);
  if(!list.length)h+=C('Chưa có điểm nào trong mục này.',55,1195,34,400,'gray','width:1097px;text-align:center');
  list.slice(0,200).forEach((p,i)=>{const y=1157+i*186.4;
    h+=box('a',91,y,123,123,p.type==='speed'?sign(11,11,101,p.value,44):`<div style="padding:32px">${I(p.type==='camera'?'camera':'house',58,p.type==='camera'?'#ffc66b':'#7da0ff')}</div>`,`border-radius:35px;background:${p.type==='speed'?'#3a2634':p.type==='camera'?'#4a3825':'#253a52'}`)
     +C(label(p),249,y-4,39,700)+C(`${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}${p.heading!=null?' · '+Math.round(p.heading)+'°':''}`,249,y+57,30,400,'gray num')+C(p.source==='osm'?'OSM':p.source==='import'?'NHẬP GPX':'TỰ LƯU',249,y+101,27,700,'cyan')
     +T(1060,y+40,I('chevron-right',50,'#66758a'))+`<button class="a" data-act="point" data-v="${esc(p.id)}" style="left:55px;top:${y-25}px;width:1097px;height:180px"></button>`
     +(i<list.length-1?`<div class="line" style="left:91px;top:${y+157}px;width:1025px"></div>`:'')});
  return [h,Math.max(2576,1123+H+303)];
};

V.trips=()=>{
  const t=S.trips,km=DEMO?486.2:t.reduce((a,b)=>a+b.km,0),over=DEMO?3:t.reduce((a,b)=>a+b.over,0);
  let h=header('Hành trình','Nhật ký di chuyển','chart-column','report')+box('card',55,304,1097,527)+C('TỔNG QUÃNG ĐƯỜNG',99,344,30,700,'gray')+T(1018,358,I('route',80,'#3ee6c1'))
   +T(99,399,`<b style="font-size:146px;line-height:178px;letter-spacing:-2px">${vn(km)}</b><span class="gray" style="font-size:50px;margin-left:8px">km</span>`)
   +`<div class="line" style="left:99px;top:607px;width:1008px;background:#2e4a60"></div><div class="a" style="left:596px;top:650px;width:2.5px;height:142px;background:#2e4a60"></div>`
   +C(`<b>${DEMO?24:t.length}</b>`,99,637,76,800)+C('Chuyến đã lưu',99,752,32,400,'gray')+C(`<b>${over}</b>`,658,637,76,800,'gold')+C('Lần vượt tốc',658,752,32,400,'gray');
  const c=S.trip;
  h+=box('a',55,862,1097,218,'',`border:2.5px solid ${c?'#376b59':'#2b384a'};border-radius:48px;background:${c?'linear-gradient(100deg,#173830,#132a29)':'#121a26'}`)
   +C(`<span class="dot"></span>${c?'Đang ghi hành trình':'Chưa ghi — bật GPS để bắt đầu'}`,96,901,32,700,c?'green':'gray')+T(96,970,`<b>${c?vn(c.km):'0,0'} km</b>`,'font-size:52px',c?'green':'gray')+C(`Max ${c?c.max:0} km/h · ${c?c.over:0} lần vượt`,307,986,30,400,'gray')+T(1011,934,I('activity',92,c?'#3ee6c1':'#66758a'))
   +C('Chuyến đã lưu',55,1117,48,800);
  const H=t.length?t.length*202.7+55:200;h+=box('card soft',55,1197,1097,H);
  if(!t.length)h+=C('Chưa có chuyến nào.',55,1270,34,400,'gray','width:1097px;text-align:center');
  t.forEach((r,i)=>{const y=1260+i*202.7,d=new Date(r.start),z=n=>String(n).padStart(2,'0');
    h+=box('a',91,y,115,115,`<div style="padding:28px">${I('route',59,'#779dff')}</div>`,'border-radius:34px;background:#253a52')
     +C(`${z(d.getDate())}/${z(d.getMonth()+1)}/${d.getFullYear()}`,238,y-3,37,700)+C(`${z(d.getHours())}:${z(d.getMinutes())} · ${Math.max(1,Math.round((r.end-r.start)/60000))} phút`,238,y+51,30,400,'gray')+C(`Max ${r.max} · ${PRO.score(r)} điểm`,238,y+100,30,400,'gray')+C(`${r.over} lần vượt tốc`,560,y+100,30,400,r.over?'gold':'green')
     +T(700,y-4,`<b>${vn(r.km)}</b>`,'width:410px;text-align:right;font-size:64px')+C('km',700,y+80,30,400,'gray','width:410px;text-align:right')+(i<t.length-1?`<div class="line" style="left:91px;top:${y+149}px;width:1025px"></div>`:'')});
  return [h,Math.max(2576,1197+H+310)];
};

V.settings=()=>{
  const s=S.set,sw=(k,y)=>`<button class="sw ${s[k]?'on':''}" data-act="toggle" data-v="${k}" style="left:990px;top:${y}px"></button>`;
  const row=(icon,y)=>box('a',93,y,82,82,`<div style="padding:17px">${I(icon,48,'#779dff')}</div>`,'border-radius:25px;background:#23354e');
  const ln=y=>`<div class="line" style="left:96px;top:${y}px;width:1014px"></div>`;
  const c=DEMO?[72,48,8]:counts(),total=c[0]+c[1]+c[2];
  const mac=!!window.webkit?.messageHandlers?.claude;
  let h=header('Cài đặt','Cảnh báo và chẩn đoán','shield-check','')
   +(mac?C('Phiên bản '+APP_VERSION,55,330,34,700,'gray'):box('btn mint',55,304,700,120,I('refresh-cw',48)+'Cập nhật (đang '+APP_VERSION+')','','data-act="update"')+box('btn',775,304,377,120,I('wrench',48)+'Sổ xe','background:#23354e','data-act="car"'))
   +box('card soft',55,454,1097,270)+C('Tài xế',96,474,45,800)+C('App gọi tên khi cảnh báo',500,488,30,400,'gray','width:610px;text-align:right')
   +['anh','chị','bạn'].map((p,i)=>`<button class="a" data-act="pronoun" data-v="${p}" style="left:${96+i*142}px;top:568px;width:130px;height:110px;border-radius:30px;font-size:38px;font-weight:700;${s.pronoun===p?'background:#3ee6c1;color:#06231d':'background:#202d4a;color:#aab6ca'}">${p[0].toUpperCase()+p.slice(1)}</button>`).join('')
   +`<input type="text" id="dname" class="a" maxlength="20" autocomplete="off" enterkeyhint="done" placeholder="Nhập tên" value="${esc(s.name)}" style="left:540px;top:568px;width:570px;height:110px;border:2.5px solid #34466a;border-radius:30px;padding:0 30px;font-size:44px;font-weight:700;background:#121b2e">`
   +box('card soft',55,754,1097,530)+C('Tự động & giao diện',96,776,45,800)
   +C('Tự bật GPS và chào khi mở app',96,875,36,700)+`<button class="sw ${s.autoGps?'on':''}" data-act="autogps" style="left:990px;top:862px"></button>`
   +C('Màn hình',96,1000,36,700)+box('seg',420,970,690,116,[['auto','Theo giờ'],['dark','Tối'],['light','Sáng']].map(([k,n])=>`<button data-act="theme" data-v="${k}" class="${s.theme===k?'on':''}">${n}</button>`).join(''))
   +box('btn',96,1120,1015,120,I('video',48)+(window.DASH?.on()?'Tắt camera hành trình':'Bật camera hành trình'),'background:#23354e','data-act="dash"')
   +'<div style="position:absolute;left:0;top:1010px">'+box('card soft',55,304,1097,464)+C('Cảnh báo tốc độ',96,323,45,800)
   +row('radar',408)+C('Tự giãn khoảng cách',208,408,36,700)+C('Theo tốc độ hiện tại',208,452,30,400,'gray')+sw('auto',416)+ln(503)
   +row('gauge',529)+C('Dung sai vượt tốc',208,528,36,700)+C('Theo biển giới hạn',208,572,30,400,'gray')+box('a',923,529,185,78,`+${s.tol} km/h`,'border:2.5px solid #34466a;border-radius:40px;background:#202d4a;color:#7da0ff;text-align:center;line-height:74px;font-size:32px;font-weight:700','data-act="tol"')+ln(624)
   +row('navigation',652)+C('Lọc theo hướng xe',208,652,36,700)+C('Hạn chế cảnh báo nhầm',208,696,30,400,'gray')+sw('dir',660)
   +box('card soft',55,800,1097,440)+C('An toàn đường dài',96,822,45,800)+row('mountain',907)+C('Cảnh báo đổ đèo',208,926,36,700)+sw('slope',915)+ln(1008)
   +row('route',1028)+C('Cảnh báo cua gấp',208,1046,36,700)+sw('curve',1036)+ln(1128)+row('coffee',1151)+C('Nhắc nghỉ sau 2 giờ',208,1170,36,700)+sw('rest',1159)
   +box('card soft',55,1271,1097,429)+C('Giọng nói tiếng Việt',96,1293,45,800)+box('btn',760,1283,350,78,'Người nói','font-size:32px','data-act="voices"')+row('volume-2',1376)+C('Âm thanh & giọng nói',208,1394,36,700)+sw('sound',1384)+C('Tốc độ đọc',96,1490,32,400,'gray')
   +`<input type="range" id="rate" class="a" min="0" max="1" step=".05" value="${s.rate}" style="--p:${s.rate*100}%;left:304px;top:1501px;width:694px">`+T(1000,1486,`<b id="rv">${vn(s.rate,2)}</b>`,'width:110px;text-align:right;font-size:33px')
   +box('btn',96,1567,570,102,I('play',48)+'Phát thử giọng nói','','data-act="test"')+C('Trò chuyện',760,1598,32,700)+`<button class="sw ${s.chat!==false?'on':''}" data-act="chat" style="left:990px;top:1584px"></button>`
   +box('card',55,1731,1097,544)+C('GPS & dữ liệu',96,1756,45,800)+C(`<span class="dot"></span>${S.fix?'Khả dụng':'Chưa có tín hiệu'}`,828,1767,32,700,S.fix?'green':'gray');
  [['Sai số',S.acc!=null?`±${Math.round(S.acc)} m`:'--'],['Độ cao',S.alt!=null?`${Math.round(S.alt)} m`:'--'],['Hướng',S.heading!=null?`${Math.round(S.heading)}°`:'--'],['Điểm lưu',total]].forEach(([n,v],i)=>h+=box('a',93+i*257.6,1847,242,181,`<div class="gray" style="font-size:30px;margin-top:22px">${n}</div><div class="num cyan" style="font-size:46px;font-weight:800;margin-top:30px">${v}</div>`,'border:2.5px solid #33475c;border-radius:30px;background:#202c3d;text-align:center'));
  h+=C('Tọa độ',96,2075,32,400,'gray')+T(500,2075,`<b>${S.fix?S.lat.toFixed(5)+', '+S.lng.toFixed(5):'--'}</b>`,'width:608px;text-align:right;font-size:32px')+ln(2139)+C('Nguồn dữ liệu',96,2171,32,400,'gray')+C(`Tự lưu ${c[0]} · OSM ${c[1]} · Nhập ${c[2]}`,400,2171,32,700,'','width:708px;text-align:right')
   +box('btn',55,2390,1097,115,I('car',48)+'Xem mẫu màn CarPlay','','data-act="carplay"')+box('btn',55,2525,1097,115,I('monitor-smartphone',48)+'Xem mẫu màn Android Auto','','data-act="androidauto"')+box('btn',55,2660,1097,115,I('route',48)+'Chạy mô phỏng thử cảnh báo','','data-act="sim"')
   +C(`Dữ liệu đường OSM: ${Roads.at?Roads.ways.length+' đoạn, tải ngày '+new Date(Roads.at).toLocaleDateString('vi-VN'):'chưa tải'}<br>Camera OSM ở Việt Nam còn rất ít. Luôn làm theo biển báo thực tế.`,55,2800,30,400,'gold','width:1097px;text-align:center;line-height:1.6')
   +C('Thắng GPS · Cảnh báo tốc độ, viết bởi Thắng',55,2930,34,700,'gray','width:1097px;text-align:center');
  return [h+'</div>',4210];
};

let rec=null,heard='';
V.voice=()=>{
  const on=!!rec||DEMO;
  let h=header('Giọng nói','Trợ lý rảnh tay · Tiếng Việt','x','voiceclose')+C(`<span class="dot"></span>${on?'Micro đang hoạt động':'Micro đang tắt'}`,0,336,33,700,on?'green':'gray','width:1206px;text-align:center');
  let dots='';[[542,446],[723,462],[871,566],[948,731],[932,912],[828,1060],[664,1137],[483,1121],[334,1017],[257,853],[273,672],[377,523]].forEach(([x,y],i)=>dots+=`<circle cx="${x}" cy="${y}" r="5" fill="${i%3?'#56779f':'#3ee6c1'}"/>`);
  let bars='';[10,28,38,70,45,93,62,128,83,141,101,72,120,67,45,80,33,57,31,18].forEach((v,i)=>bars+=`<rect x="${365+i*24.7}" y="${1181-v/2}" width="13" height="${v}" rx="6.5" fill="url(#wv)"/>`);
  h+=`<svg class="a" style="left:0;top:0;pointer-events:none" width="1206" height="1260"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset=".1" stop-color="#8ff4e8"/><stop offset=".4" stop-color="#55c3da"/><stop offset=".65" stop-color="#4361b4"/><stop offset="1" stop-color="#1d2a5c"/></linearGradient><linearGradient id="wv" gradientUnits="userSpaceOnUse" x1="0" y1="1110" x2="0" y2="1250"><stop stop-color="#83b4ff"/><stop offset="1" stop-color="#77f7d4"/></linearGradient></defs>
  <g fill="none"><circle cx="603" cy="792" r="359" stroke="#202e45" stroke-width="3"/><circle cx="603" cy="792" r="299" stroke="#2c3e68" stroke-width="3"/><path d="M354 618A304 304 0 0 1 810 569M858 958A304 304 0 0 1 451 1055" stroke="#7aa2fb" stroke-width="7" stroke-linecap="round"/><circle cx="603" cy="792" r="239" stroke="#305b76" stroke-width="3"/></g>
  <circle cx="603" cy="792" r="222" fill="url(#rg)" stroke="#b9fbff" stroke-width="6"/><circle cx="603" cy="792" r="164" fill="#1e3654" stroke="#5d86a5" stroke-width="2"/>${dots}${DEMO?bars:''}</svg>`
   +`<button class="a" data-act="listen" style="left:524px;top:712px">${I('mic',158,'#c5fff2',1.8)}</button>`
   +C(on?(rec&&!rec.ready?'Đang bật micro...':'Nói đi, em nghe'):'Chạm để nói',0,1246,80,800,'','width:1206px;text-align:center')+(on?box('a',303,1170,600,26,'<div id="mlevel" style="width:8%;height:100%;border-radius:9px;background:#3ee6c1"></div>','border-radius:9px;background:#25314a'):'')+(window.GEMINI&&!GEMINI.on()?box('btn blue',55,1360,532,120,'1 · Lấy khoá Gemini','font-size:40px','data-act="gkeyget"')+box('btn blue',619,1360,533,120,'2 · Dán khoá','font-size:40px','data-act="gkeypaste"'):C(window.GEMINI?.on()?'Đang dùng Gemini<br>Hỏi em gì cũng được.':'Hỏi em gì cũng được, em trả lời<br>bằng giọng nói. Không cần nhìn màn hình.',0,1365,35,400,'gray','width:1206px;text-align:center;line-height:1.5'))
   +box('card',55,1509,1097,289,'','border-radius:55px')+C('NHẬN DIỆN GIỌNG NÓI',96,1546,30,700,'gray')+C(heard?`“${esc(heard)}”`:'“…”',96,1600,heard.length>18?44:74,800,'green','width:1015px;max-height:120px;overflow:hidden;line-height:1.3')+T(96,1725,I('audio-lines',46,'#779dff'))+C(on?'Đang xử lý lệnh':'Sẵn sàng',165,1729,32,400,'gray')
   +C('Lệnh gợi ý',55,1827,48,800);
  [['gauge','Lưu 60','lưu 60'],['camera','Camera','camera'],['house','Dân cư','dân cư'],['circle-off','Hết biển','hết biển']].forEach(([ic,n,cmd],i)=>h+=box('btn',i%2?619:55,i<2?1904:2028,532,108,I(ic,50,'#779dff')+n,'justify-content:flex-start;padding-left:34px;background:#19263a',`data-act="cmd" data-v="${cmd}"`));
  h+=box('btn red',55,2162,1097,121,I(on?'square':'mic',44)+(on?'Dừng nghe':'Bắt đầu nghe'),'','data-act="listen"');
  return [h,2576];
};
function command(text){
  const t=text.toLowerCase();heard=text.charAt(0).toUpperCase()+text.slice(1);
  if(/camera|phạt nguội|bắn tốc độ/.test(t))quickSave('camera',0);
  else if(/dân cư/.test(t))quickSave('residential',50);
  else if(/hết biển|xóa giới hạn|hết hạn chế/.test(t))clearLimit();
  else{const m=[[120,/120|một trăm hai/],[100,/100|một trăm/],[90,/90|chín mươi/],[80,/80|tám mươi/],[60,/60|sáu mươi/],[50,/50|năm mươi/],[40,/40|bốn mươi/]].find(([,r])=>r.test(t));
    if(m&&/lưu|biển|tốc độ/.test(t))quickSave('speed',m[0]);else toast('Chưa hiểu lệnh: '+text)}
  render();
}
function listen(follow){
  follow=follow===true; /* nghe tiếp sau câu trả lời */
  if(rec){rec.stop();rec=null;return render()}
  /* mở micro thì ngưng đọc, không để máy tự nghe tiếng của mình */
  window.nativeHush?nativeHush():window.speechSynthesis?.cancel();
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR)return toast('Trình duyệt này không hỗ trợ nhận giọng nói. Hãy bấm các lệnh gợi ý.');
  const r=new SR();rec=r;r.lang='vi-VN';r.ready=!window.nativeHush;heard='';
  r.onready=()=>{r.ready=true;render()};
  /* vạch âm lượng: thấy nhúc nhích là micro đang nghe */
  r.onlevel=v=>{const e=$('mlevel');if(e)e.style.width=Math.round(8+v*92)+'%'};
  r.onresult=e=>{const x=e.results[e.results.length-1];heard=x[0].transcript;if(x.isFinal)answer(heard);else render()};
  r.onerror=e=>{
    const m={'not-allowed':'Chưa được cấp quyền micro. Vào Cài đặt iPhone, Thắng GPS, bật Micro và Nhận dạng giọng nói.','no-speech':'Em chưa nghe thấy gì. Chạm micro rồi nói sau tiếng ting.',network:'Mạng yếu nên em chưa nhận được giọng. Thử lại sau.',busy:'Micro đang bận, có thể đang gọi điện. Thử lại.'}[e.error];
    if(!m||(follow&&e.error==='no-speech'))return;toast(m);if(e.error!=='not-allowed')setTimeout(()=>speak(m),200);
  };
  r.onend=()=>{if(rec===r){rec=null;render()}};
  r.start();render();
}

/* tự hỏi tự đáp: trả lời, đọc xong thì nghe câu kế, không phải bấm gì */
async function answer(q){
  window.lastSpeech=null;
  await TALK.hear(q);
  if(/^(thôi|tạm biệt|im đi|nghỉ đi|dừng|hết rồi|không hỏi nữa)/i.test(q.trim()))return;
  const done=window.lastSpeech;if(!done?.then)return;
  await done;
  setTimeout(()=>{if(overlay==='voice'&&!rec&&document.visibilityState==='visible')listen(true)},400);
}

/* ---------- màn ngang: HUD / CarPlay / Android Auto (2400×1350) ---------- */
let land=null,mirror=true;
const head=(t,sub,ok)=>`<div class="ic" data-act="landclose" style="left:69px;top:51px;width:128px;height:128px">${I('x',96,'#3ee6c1',2.4)}</div>`+C(t,230,55,60,800)+C(sub,232,134,26,400,'gray')+C(`<span class="dot" style="width:16px;height:16px;margin-right:14px"></span>${ok}`,2000,93,23,700,S.fix?'green':'gray');
function landHtml(){
  const a=alertInfo(),gps=S.fix?'GPS đang chạy':'GPS đang tắt';
  if(land==='hud'){
    const p=(d,r)=>[982+r*Math.cos(d*R),622+r*Math.sin(d*R)],arc=(x,y)=>`M${p(x,318)}A318 318 0 ${y-x>180?1:0} 1 ${p(y,318)}`;
    let ticks='';for(let i=0;i<=26;i++){const d=145+250*i/26;ticks+=`<path d="M${p(d,329)}L${p(d,345)}" stroke="#2e6b58" stroke-width="4"/>`}
    const col=S.over?'#ff6b76':'#77f7d4',end=145+250*Math.max(.01,Math.min(S.speed/120,1));
    const inner=`<svg class="a" style="left:0;top:0" width="2400" height="1350">${ticks}<path d="${arc(145,395)}" fill="none" stroke="#153027" stroke-width="8"/><path d="M${p(145,318)}A318 318 0 ${end-145>180?1:0} 1 ${p(end,318)}" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round"/></svg>`
     +T(682,440,`<b>${shownSpeed()}</b>`,`width:600px;text-align:center;font-size:350px;line-height:350px;color:${col};letter-spacing:-6px`)+C('KM/H',682,765,54,800,'',`width:600px;text-align:center;color:${col}`)
     +box('a',1403,455,302,302,S.limit??'--',`border:22px solid ${col};border-radius:50%;text-align:center;line-height:258px;font:700 128px/258px Inter;color:${col};background:#071710`)
     +(a?T(750,944,I(a.icon,60,'#ffc66b'))+C(a.title.toUpperCase(),832,942,48,800,'gold')+C(`${a.d} ${a.u.toUpperCase()}`,1457,942,50,800,'gold num'):'')
     +C(status()[0].toUpperCase(),0,1035,30,800,'',`width:2400px;text-align:center;color:${col}`);
    return box('a',0,0,2400,1350,'','background:#020405')+head('HUD kính lái',`${mirror?'Lật gương':'Xem thẳng'} · Chế độ ban đêm`,gps)+box('a',69,219,2262,914,'','background:#000;border:2px solid #1d4a3d;border-radius:64px')
     +`<div class="a" style="left:0;top:0;width:2400px;height:1350px;pointer-events:none;${mirror?'transform:scaleX(-1)':''}">${inner}</div>`
     +box('btn',807,1185,442,104,I('flip-horizontal',40)+(mirror?'Tắt lật gương':'Bật lật gương'),'font-size:26px','data-act="mirror"')
     +box('a',1275,1211,320,52,mirror?'Đang lật gương':'Đang xem thẳng','border:2px solid #2c6354;background:#12352f;color:#3ee6c1;border-radius:30px;text-align:center;line-height:48px;font-size:23px;font-weight:700')
     +box('btn',69,1185,300,104,I('x',40)+'Thoát','font-size:26px','data-act="landclose"');
  }
  const cp=land==='carplay',[st,sc,si]=status();
  let h=head(cp?'Cảnh báo tốc độ Pro':'Cảnh báo tốc độ Auto',`Mẫu ${cp?'Apple CarPlay':'Android Auto'} · chỉ xem trên điện thoại, không hiện lên xe`,gps)+box('card',69,225,1036,862,'','border-width:2px;border-radius:52px')
   +`<svg class="a" style="left:0;top:0" width="2400" height="1100">${gauge(588,644,320,42,S.speed,'g2')}</svg>`+C(`<span class="dot" style="width:16px;height:16px;margin-right:14px"></span>${S.fix?'GPS hoạt động':'GPS đang tắt'}`,116,273,23,700,S.fix?'green':'gray')
   +C('TỐC ĐỘ GPS',288,494,27,700,'gray','width:600px;text-align:center')+T(288,510,`<b>${shownSpeed()}</b>`,'width:600px;text-align:center;font-size:262px;line-height:274px;letter-spacing:-4px')+C('km/h',288,760,54,400,'gray num','width:600px;text-align:center')
   +`<div class="line" style="left:116px;top:937px;width:942px;background:#2e4a60"></div>`+T(116,978,I(si,54,sc))+C(st,196,980,42,700,'',`color:${sc}`)
   +box('card soft',1139,225,1192,390,'','border-radius:52px;border-width:2px')+sign(1208,284,272,S.limit,116)+C('GIỚI HẠN ĐANG ÁP DỤNG',1544,315,26,700,'gray')+C(`<b>${S.limit??'--'} km/h</b>`,1544,375,72,800)+C('Biển báo tốc độ',1546,488,32,400,'gray')
   +box('a',1139,649,1192,438,'','border:2px solid #75563a;border-radius:52px;background:linear-gradient(110deg,#3d2e20,#201f25)')+box('a',1142,694,8,348,'','background:#ffc66b;border-radius:4px')
   +box('a',1193,761,144,144,`<div style="padding:37px">${I(a?a.icon:'radar',66,'#ffc66b')}</div>`,'border:2px solid #97713f;border-radius:36px;background:#58432a')
   +C('CẢNH BÁO GẦN NHẤT',1380,712,25,700,'gray')+C(a?a.title:'Chưa có cảnh báo gần',1380,786,53,800)+C(a?(cp?a.sub:'Điểm đã lưu'):'',1382,881,29,400,'gray')
   +(a?T(1900,884,`<b>${a.d}</b>`,'width:376px;text-align:right;font-size:104px;line-height:110px','gold')+C(a.u,1900,996,31,800,'gold','width:376px;text-align:right'):'');
  const b=(cls,x,w,ic,n,v)=>box('btn '+cls,x,1125,w,164,I(ic,52)+n,'font-size:40px;border-radius:28px',`data-act="${v?'save':'clear'}" data-v="${v||''}"`);
  h+=cp?b('mint',69,732,'gauge','Lưu 50','speed:50')+b('amber',835,732,'camera','Camera','camera:0')+b('',1601,730,'circle-off','Hết giới hạn'):b('mint',69,1112,'gauge','Lưu 50 km/h','speed:50')+b('amber',1219,1112,'camera','Lưu Camera','camera:0');
  return h;
}

/* ---------- bản đồ (Leaflet, giữ nguyên 1 phiên bản) ---------- */
const mapEl=document.createElement('div');mapEl.className='map';let map,marks,car,route,pickMark,follow=true;
let tiles,satellite=false;const tileUrl=n=>`https://server.arcgisonline.com/ArcGIS/rest/services/${n}/MapServer/tile/{z}/{y}/{x}`;
function placeMap(slot){
  mapEl.style.top=slot.dataset.y+'px';mapEl.style.height=slot.dataset.h+'px';mapEl.classList.add('map');mapEl.classList.toggle('g',!!slot.dataset.g);slot.replaceWith(mapEl);
  if(!window.L){mapEl.innerHTML='<p style="padding:500px 60px;font-size:36px;text-align:center">Cần có mạng để tải bản đồ.</p>';return}
  if(!map){
    map=L.map(mapEl,{zoomControl:false}).setView([S.lat,S.lng],16);
    tiles=L.tileLayer(tileUrl('World_Street_Map'),{maxZoom:19,attribution:'Tiles © Esri'}).addTo(map);
    marks=L.layerGroup().addTo(map);
    car=L.marker([S.lat,S.lng],{zIndexOffset:1000,icon:L.divIcon({className:'',iconSize:[120,120],html:'<svg id="carsvg" width="120" height="120" viewBox="0 0 120 120"><path d="M60 4 86 46 34 46Z" fill="#1a73e8" opacity=".45"/><circle cx="60" cy="60" r="28" fill="#1a73e8" stroke="#fff" stroke-width="9"/></svg>'})}).addTo(map);
    map.on('click',e=>{if(!adding)return;pick=e.latlng;render()});map.on('dragstart',()=>follow=false);
  }
  setTimeout(()=>{map.invalidateSize();if(follow)map.setView([S.lat,S.lng],map.getZoom(),{animate:false});moveMap()},0);
  marks.clearLayers();
  for(const p of S.points)L.marker([p.lat,p.lng],{icon:L.divIcon({className:'',iconSize:[86,58],html:`<div class="pin" style="${p.type==='camera'?'border-color:#ffc66b;color:#ffc66b':p.type==='residential'?'border-color:#7da0ff;color:#7da0ff':''}">${p.type==='camera'?'CAM':p.type==='residential'?'KDC':Number(p.value)}</div>`})}).addTo(marks);
  /* camera có sẵn: chỉ vẽ những điểm quanh xe cho nhẹ máy */
  for(const c of (window.CAMS||[]).filter(c=>Math.abs(c[0]-S.lat)<.15&&Math.abs(c[1]-S.lng)<.15))L.marker(c,{icon:L.divIcon({className:'',iconSize:[86,58],html:'<div class="pin" style="border-color:#ffc66b;color:#ffc66b">CAM</div>'})}).addTo(marks);
  if(pickMark)pickMark.remove();if(adding&&pick)pickMark=L.circleMarker(pick,{radius:40,color:'#84e6ff',weight:6,fillColor:'#a4f4ff',fillOpacity:.8}).addTo(map);
  if(route)route.remove();if(navi&&!adding)route=L.featureGroup([L.polyline(navi.line,{color:'#0d47a1',weight:28}),L.polyline(navi.line,{color:'#4285f4',weight:18})]).addTo(map);
}
function moveMap(){if(!map)return;car.setLatLng([S.lat,S.lng]);const c=$('carsvg');if(c)c.style.transform=`rotate(${S.heading||0}deg)`;if(follow&&mapEl.isConnected&&!adding)map.panTo([S.lat,S.lng])}

/* ---------- tìm địa điểm + dẫn đường (Nominatim + OSRM, miễn phí) ---------- */
function maneuver(s){
  const m=s.maneuver.modifier||'',t=s.maneuver.type;
  return t==='arrive'?['Đến nơi','map-pin']:/uturn/.test(m)?['Quay đầu','undo-2']:/roundabout|rotary/.test(t)?['Vào vòng xuyến','refresh-cw']:/right/.test(m)?['Rẽ phải','corner-up-right']:/left/.test(m)?['Rẽ trái','corner-up-left']:['Đi thẳng','arrow-up'];
}
async function geocode(q){
  try{
    const r=await(await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=vi&countrycodes=vn&q='+encodeURIComponent(q),{signal:AbortSignal.timeout(6000)})).json();
    return r[0]&&{to:{lat:+r[0].lat,lng:+r[0].lon},name:r[0].display_name.split(',')[0]};
  }catch(e){
    const near=S.fix?`&location=${S.lng},${S.lat}`:'';
    const c=(await(await fetch(`https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&maxLocations=1&countryCode=VNM${near}&singleLine=${encodeURIComponent(q)}`)).json()).candidates[0];
    return c&&{to:{lat:c.location.y,lng:c.location.x},name:c.address.split(',')[0]};
  }
}
async function route2(to,name){
    const r=(await(await fetch(`https://router.project-osrm.org/route/v1/driving/${S.lng},${S.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&steps=true`)).json()).routes[0];
    navi={name,to,at:Date.now(),off:0,km:r.distance/1000,min:Math.round(r.duration/60),i:0,line:r.geometry.coordinates.map(([x,y])=>[y,x]),
      steps:r.legs[0].steps.slice(1).map(s=>{const [turn,icon]=maneuver(s);return{turn,icon,road:s.name?'vào '+s.name:'',lat:s.maneuver.location[1],lng:s.maneuver.location[0],dist:0}})};
    updateNav();follow=true;window.FB&&FB.route(true);render();window.PRO&&PRO.corridor(navi.line);
}
/* gợi ý địa chỉ ngay khi đang gõ (ArcGIS, không cần khoá) */
const ARC='https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/';
let sugs=[],sugSeq=0,sugTimer;
function hideSug(){clearTimeout(sugTimer);sugSeq++;sugs=[];$('sug')?.remove()}
function suggest(text){
  clearTimeout(sugTimer);
  if(text.trim().length<2)return hideSug();
  sugTimer=setTimeout(async()=>{
    const seq=++sugSeq,near=S.fix?`&location=${S.lng},${S.lat}`:'';
    try{
      const ask=async extra=>(await(await fetch(`${ARC}suggest?f=json&countryCode=VNM&maxSuggestions=5${near}${extra}&text=${encodeURIComponent(text)}`,{signal:AbortSignal.timeout(6000)})).json()).suggestions||[];
      const [close,all]=await Promise.all([S.fix?ask(`&searchExtent=${S.lng-.7},${S.lat-.7},${S.lng+.7},${S.lat+.7}`):[],ask('')]);
      if(seq!==sugSeq||!$('q'))return;
      sugs=[...close,...all.filter(a=>!close.some(c=>c.text===a.text))].slice(0,5);
      let box_=$('sug');
      if(!box_){box_=document.createElement('div');box_.id='sug';$('stage').append(box_)}
      let y=0;for(let el=$('q');el&&el!==$('stage');el=el.offsetParent)y+=el.offsetTop;
      box_.style.top=(y-$('scroll').scrollTop+$('q').offsetHeight+44)+'px';
      box_.innerHTML=sugs.length?sugs.map((s,i)=>{const [name,...rest]=s.text.split(', ');return`<button data-act="sug" data-v="${i}">${I('map-pin',48,'#5f6368')}<span><b>${esc(name)}</b><small>${esc(rest.filter(x=>x!=='VNM'&&!/^\d+$/.test(x)).join(', '))}</small></span></button>`}).join(''):'<p>Không thấy địa chỉ phù hợp</p>';
    }catch(e){}
  },300);
}
async function pickSug(i){
  const s=sugs[i];if(!s)return;
  const name=s.text.split(',')[0];hideSug();document.activeElement?.blur();toast('Đang tìm...');
  try{
    const c=(await(await fetch(`${ARC}findAddressCandidates?f=json&maxLocations=1&magicKey=${encodeURIComponent(s.magicKey)}&singleLine=${encodeURIComponent(s.text)}`)).json()).candidates[0];
    if(!c)return toast('Không tìm thấy địa điểm này.');
    await goTo({lat:c.location.y,lng:c.location.x},name);
  }catch(e){window.FB&&FB.route(false);toast('Không tìm được đường. Kiểm tra mạng rồi thử lại.')}
}
async function goTo(to,name){
  if(adding){follow=false;pick=to;map&&map.setView([to.lat,to.lng],17);return render()}
  if(!S.fix)return toast('Bật GPS trước để biết vị trí xuất phát.');
  await route2(to,name);if(window.BRIEF)await BRIEF(name);else speak(`Bắt đầu dẫn đường đến ${name}`);
}
async function search(q){
  if(!q.trim())return;toast('Đang tìm...');
  try{
    const found=await geocode(q);
    if(!found)return toast('Không tìm thấy địa điểm này.');
    await goTo(found.to,found.name);
  }catch(e){window.FB&&FB.route(false);toast('Không tìm được đường. Kiểm tra mạng rồi thử lại.')}
}
/* đi lệch tuyến thì tự tìm đường lại */
async function checkRoute(){
  const n=navi;if(!n.to||!S.fix||S.sim)return;
  let d=Infinity;for(let i=1;i<n.line.length;i++)d=Math.min(d,segment(S,n.line[i-1],n.line[i]).d);
  n.off=d>60?n.off+1:0;
  if(n.off>=5&&Date.now()-n.at>15000){n.at=Date.now();n.off=0;speak('Đang tìm đường lại');await route2(n.to,n.name)}
}
function updateNav(){
  if(!navi)return;const s=navi.steps[navi.i];if(!s)return;s.dist=dist(S,s);
  checkRoute();
  if(s.dist<200&&!s.said){s.said=true;speak(`${s.turn} ${s.road}`)}
  if(s.dist<30&&navi.i<navi.steps.length-1){navi.i++;updateNav()}
}

/* ---------- điều hướng ---------- */
let tab='drive',overlay=null;
const TABS=[['drive','gauge','Lái xe'],['map','map','Bản đồ'],['points','map-pin','Điểm lưu'],['trips','history','Hành trình'],['settings','sliders-horizontal','Cài đặt']];
let zoom=1,lastHtml='';
function fit(){
  const w=Math.min(innerWidth,500);zoom=w/1206;const st=$('stage');st.style.zoom=zoom;st.style.height=innerHeight/zoom+'px';
  const k=Math.min(innerWidth/2400,innerHeight/1350),l=$('land');l.style.transform=`translate(${(innerWidth-2400*k)/2}px,${(innerHeight-1350*k)/2}px) scale(${k})`;
}
function render(){
  if(/^(q|dname|car-|ai-)/.test(document.activeElement?.id||''))return;
  const l=$('land');l.style.display=land?'block':'none';
  /* màn ngang phủ cả máy: ẩn trang phía sau để không chồng chữ, không bấm nhầm */
  $('stage').style.visibility=$('fab').style.visibility=land?'hidden':'';
  if(land){l.innerHTML=landHtml();icons();return}
  const [html,h]=V[overlay||tab](),page=$('page'),full=(DEMO?C('<b>9:41</b>',72,38,42,700):'')+html;
  /* không vẽ lại khi nội dung không đổi: mượt hơn, đỡ tốn pin */
  $('stage').classList.toggle('gmap',tab==='map'&&!overlay);
  $('stage').classList.toggle('over',!!S.over&&tab==='drive'&&!overlay);
  if(full===lastHtml&&page.firstChild)return;
  lastHtml=full;page.innerHTML=full;page.style.height=h+'px';
  page.style.marginTop=DEMO?'0':'calc(-80px + env(safe-area-inset-top,0px) / '+zoom+')';
  $('tabs').innerHTML=TABS.map(([k,ic,n])=>`<button data-act="tab" data-v="${k}" class="${k===tab?'on':''}" style="left:${{drive:16,map:238.5,points:461,trips:683.5,settings:906}[k]}px">${I(ic,66)}${n}</button>`).join('');
  const slot=page.querySelector('#mapslot');if(slot)placeMap(slot);
  icons();
}
let pressing=0;addEventListener('pointerdown',()=>pressing=Date.now());addEventListener('pointerup',()=>pressing=0);addEventListener('pointercancel',()=>pressing=0);
window.onDrive=()=>{window.CAR&&CAR();updateNav();moveMap();if(Date.now()-pressing>800&&!(tab==='settings'&&!overlay&&!land&&document.activeElement?.id==='rate'))render()};
function go(o){overlay=o;land=null;$('scroll').scrollTop=0;render()}
const ACT={
  update:()=>Updater.run(),
  tab:v=>{tab=v;adding=false;follow=true;go(null)},
  sound:()=>{S.set.sound=!S.set.sound;persist();if(S.set.sound)speak('Đã bật âm thanh');else window.speechSynthesis?.cancel();render()},
  gps:()=>{if(S.running){window.PRO&&PRO.manualStop();stop()}else startGps()}, sim:()=>{tab='drive';startSim();go(null)},
  save:v=>{const [t,n]=v.split(':');quickSave(t,+n)}, clear:clearLimit,
  voice:()=>{heard='';go('voice');if(!DEMO)listen()}, voiceclose:()=>{rec&&rec.abort();rec=null;go(null)}, listen, cmd:command,
  fixlimit:()=>openFix(), hud:()=>{land='hud';render()},carplay:()=>{land='carplay';render()},androidauto:()=>{land='androidauto';render()},
  landclose:()=>{land=null;render()},mirror:()=>{mirror=!mirror;render()},
  add:()=>{adding=true;pick=S.fix?{lat:S.lat,lng:S.lng}:null;go(null)}, addclose:()=>{adding=false;pick=null;go(null)},
  ptype:v=>{pType=v;render()},pval:v=>{pVal=+v;render()},
  addsave:()=>{if(!pick)return toast('Chạm vào bản đồ để chọn vị trí trước.');const p=addPoint(pType,pType==='speed'?pVal:pType==='camera'?0:50,pick.lat,pick.lng,null);adding=false;pick=null;toast('Đã lưu: '+label(p));render()},
  osm:()=>loadRoads(true), qclear:()=>{hideSug();$('q').value='';$('q').focus()}, sug:v=>pickSug(+v), gsearch:()=>$('q')?.focus(),
  layers:()=>{satellite=!satellite;tiles?.setUrl(tileUrl(satellite?'World_Imagery':'World_Street_Map'))},
  plus:()=>map?.zoomIn(),minus:()=>map?.zoomOut(),'locate-fixed':()=>{follow=true;map?.setView([S.lat,S.lng],17)},
  navend:()=>{navi=null;render()},
  /* Google Maps lo bản đồ và chỉ đường, app này chạy phía sau để cảnh báo tốc độ (thẻ trên đảo động và CarPlay) */
  gmaps:()=>{
    const wait=S.running?0:900;if(!S.running)startGps();
    const url=navi?.to?`https://www.google.com/maps/dir/?api=1&destination=${navi.to.lat},${navi.to.lng}&travelmode=driving&dir_action=navigate`:'https://www.google.com/maps';
    setTimeout(()=>window.open(url,'_blank'),wait);
  },
  filter:v=>{filter=v;render()}, import:()=>$('file').click(), export:exportJson,
  wipe:()=>{if(S.points.length&&confirm('Xóa toàn bộ điểm đã lưu? Nên bấm "Xuất JSON" trước.')){S.points=[];S.limit=null;S.near=null;persist();render()}},
  point:v=>{const p=S.points.find(x=>x.id===v);if(p&&confirm(`${label(p)}\n${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}\n\nXóa điểm này?`)){S.points=S.points.filter(x=>x!==p);if(S.near===p)S.near=null;persist();render()}},
  pronoun:v=>{S.set.pronoun=v;persist();render()},
  chat:()=>{S.set.chat=S.set.chat===false;persist();render();if(S.set.chat)speak(CHAT.line())},
  toggle:v=>{S.set[v]=!S.set[v];persist();render()}, tol:()=>{S.set.tol={0:3,3:5,5:10,10:0}[S.set.tol]??0;persist();render()},
  test:()=>{S.set.sound=true;speak('Chú ý phía trước 300 mét có camera phạt nguội, giới hạn tốc độ 50 ki lô mét trên giờ');render()}
};
document.addEventListener('click',e=>{if(!e.target.closest('#sug,#q'))hideSug();if(e.target.closest('.map'))return;const b=e.target.closest('#stage [data-act],#land [data-act]');if(b&&!['gsearch','qclear','sug'].includes(b.dataset.act)&&document.activeElement?.matches?.('input'))document.activeElement.blur();if(b&&ACT[b.dataset.act]&&(!window.Auth||Auth.allow(b.dataset.act)))ACT[b.dataset.act](b.dataset.v)});
document.addEventListener('keydown',e=>{if(e.target.id==='q'&&e.key==='Enter'){const q=e.target.value;e.target.blur();if(sugs.length)return pickSug(0);hideSug();search(q)}});
document.addEventListener('keydown',e=>{if(e.target.id==='dname'&&e.key==='Enter')e.target.blur()});
document.addEventListener('focusout',e=>{if(e.target.id==='dname')setTimeout(render)});
document.addEventListener('input',e=>{if(e.target.id==='q')suggest(e.target.value)});
/* rời ô tìm (bấm xong trên bàn phím) thì đóng gợi ý; chờ một chút để còn kịp chạm vào gợi ý */
document.addEventListener('focusout',e=>{if(e.target.id==='q')setTimeout(()=>{if(document.activeElement?.id!=='q')hideSug()},500)});
document.addEventListener('input',e=>{if(e.target.id==='dname'){S.set.name=e.target.value.replace(/[<>&"']/g,'').slice(0,20);persist()}
  if(e.target.id==='rate'){S.set.rate=+e.target.value;e.target.style.setProperty('--p',S.set.rate*100+'%');$('rv').textContent=vn(S.set.rate,2);persist()}});
$('file').addEventListener('change',e=>{const f=e.target.files[0];if(f)f.text().then(importText);e.target.value=''});
addEventListener('resize',()=>{fit();render()});

/* ?demo=<màn> : dữ liệu mẫu giống ảnh thiết kế để đối chiếu, không ghi vào máy */
function demo(){
  const P=(type,value,lat,lng,heading,source)=>({id:'d'+lat,type,value,lat,lng,heading,source});
  S.points=[P('speed',60,12.6812,108.04531,64,'manual'),P('camera',0,12.68215,108.04617,64,'manual'),P('residential',50,12.68304,108.04822,90,'osm'),P('speed',80,12.68521,108.05218,90,'osm'),P('speed',50,12.68912,108.058,180,'import'),P('camera',0,12.69014,108.0601,180,'manual')];
  Object.assign(S,{speed:48,limit:60,lat:12.6812,lng:108.04531,fix:true,running:true,heading:64,acc:4,alt:536,near:S.points[1],nearDist:320,trip:{start:Date.now(),km:8.4,max:58,over:0}});
  S.trips=[[26,8,15,42,32.8,58,0],[25,15,42,29,18.6,61,1],[25,7,30,58,46.2,72,0],[24,16,20,38,27.5,59,0],[23,9,10,27,21.1,70,0]].map(([d,h,m,len,km,max,over])=>{const start=+new Date(2026,11,d,h,m);return{start,end:start+len*60000,km,max,over}});
  if(['map','add'].includes(DEMO)){tab='map';if(DEMO==='add'){adding=true;pick={lat:S.lat,lng:S.lng}}else navi={name:'Nhà văn hóa trung tâm',km:8.4,min:16,i:0,line:[[12.6812,108.04531],[12.6822,108.0462],[12.6835,108.0468]],steps:[{turn:'Rẽ phải',icon:'corner-up-right',road:'vào đường Đại Lộ',dist:800}]}}
  else if(DEMO==='voice'){overlay='voice';heard='Lưu 60'}
  else if(['hud','carplay','androidauto'].includes(DEMO))land=DEMO;
  else if(V[DEMO])tab=DEMO;
}
if(DEMO)demo();
if('serviceWorker' in navigator&&!DEMO)navigator.serviceWorker.register('sw.js').catch(()=>{});
fit();render();
