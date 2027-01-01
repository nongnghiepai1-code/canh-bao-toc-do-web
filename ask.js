'use strict';
/* 4.3: trả lời câu hỏi tự do ở nút Nói. Thứ tự: số liệu thật (mạng) → Claude (nếu có khoá) → câu trả lời sẵn →
   AI trên iPhone (Apple Intelligence) → Wikipedia. Không biết thì nói không biết. */
(()=>{
  const me=()=>you();
  const get=async(url,opt)=>{const r=await fetch(url,{signal:AbortSignal.timeout(9000),...opt});if(!r.ok)throw 0;return r.json()};
  const far=m=>m<950?`${Math.round(m/10)*10} mét`:`${vn(m/1000)} cây số`;
  const side=p=>{if(S.heading==null)return'';const d=(bearing(S,p)-S.heading+360)%360;return d<45||d>315?' phía trước':d<135?' bên phải':d>225?' bên trái':' phía sau'};
  let place=null; /* chỗ vừa nhắc tới, để nói "đi đến đó" */

  const POI=[[/xăng|đổ dầu|cây dầu/,'["amenity"="fuel"]','cây xăng','Gas Station'],[/cà phê|cafe/,'["amenity"="cafe"]','quán cà phê','Coffee Shop'],[/quán (ăn|cơm|phở|nhậu)|ăn (cơm|sáng|trưa|tối) ở|nhà hàng|chỗ ăn/,'["amenity"~"^(restaurant|fast_food)$"]','quán ăn','Vietnamese Food'],
    [/bệnh viện|trạm y tế|cấp cứu/,'["amenity"~"^(hospital|clinic)$"]','cơ sở y tế','Hospital,Medical Clinic'],[/sửa xe|gara|ga ra|vá (xe|lốp|vỏ)/,'["shop"~"^(car_repair|tyres)$"]','chỗ sửa xe','Auto Maintenance'],[/nhà nghỉ|khách sạn|chỗ ngủ/,'["tourism"~"^(hotel|motel|guest_house)$"]','chỗ nghỉ','Hotel'],
    [/atm|rút tiền|cây rút/,'["amenity"="atm"]','cây ATM','ATM'],[/công an|đồn/,'["amenity"="police"]','trụ sở công an','Police Station'],[/vệ sinh|toilet/,'["amenity"="toilets"]','nhà vệ sinh','Public Restroom']];
  /* chưa bật GPS thì tự bật và chờ có sóng, khỏi bắt người lái bấm rồi hỏi lại */
  async function located(){
    if(S.fix)return true;
    if(!S.running)startGps();
    for(let i=0;i<24&&!S.fix;i++)await new Promise(r=>setTimeout(r,500));
    return S.fix;
  }
  /* hai nguồn: ArcGIS (nhanh, nhiều điểm) rồi tới OpenStreetMap */
  /* hỏi đúng món: "ăn phở ở đâu", "thèm bún bò" */
  const DISH=/(?:ăn|quán|tiệm|thèm|bán)\s+(phở|bún bò|bún chả|bún riêu|bún|cơm tấm|cơm gà|hủ tiếu|mì quảng|bánh mì|bánh xèo|bánh canh|lẩu|cháo|chè|nem nướng|ốc|đồ chay|hải sản|gà nướng|thịt dê)(?= |$)/;
  async function dishes(dish){
    if(!await located())return'Em chưa bắt được GPS nên chưa biết mình ở đâu. Ra chỗ thoáng rồi hỏi lại.';
    const within=l=>l.filter(p=>p.name.toLowerCase().includes(dish.replace('đồ ',''))&&dist(S,p)<20000).sort((a,b)=>dist(S,a)-dist(S,b));
    let list=[];
    for(const source of [()=>arc('Vietnamese Food'),()=>osm(`["amenity"~"^(restaurant|fast_food|cafe)$"]["name"~"${dish.replace('đồ ','')}",i]`)]){
      try{list=within(await source())}catch(e){}
      if(list.length)break;
    }
    if(!list.length){const any=await nearby(POI[2]);return`Em chưa thấy quán nào ghi tên ${dish} quanh đây. ${any}`}
    const p=list[0];
    place={to:{lat:p.lat,lng:p.lng},name:p.name};
    return`Quán ${dish} gần nhất là ${p.name}, cách ${far(dist(S,p))}${side(p)}. Muốn tới thì nói: đi đến đó.`;
  }
  async function arc(cat){
    const j=await get(`https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&category=${encodeURIComponent(cat)}&location=${S.lng},${S.lat}&maxLocations=50&outFields=PlaceName`);
    return(j.candidates||[]).map(c=>({lat:c.location.y,lng:c.location.x,name:c.attributes?.PlaceName||c.address.split(',')[0]}));
  }
  async function osm(tag){
    const j=await get('https://overpass-api.de/api/interpreter',{method:'POST',body:new URLSearchParams({data:`[out:json][timeout:8];nwr${tag}(around:15000,${S.lat},${S.lng});out center tags 60;`})});
    return j.elements.map(e=>({lat:e.lat??e.center?.lat,lng:e.lon??e.center?.lon,name:e.tags?.name||''})).filter(p=>p.lat!=null);
  }
  async function nearby([,tag,name,cat]){
    if(!await located())return'Em chưa bắt được GPS nên chưa biết mình ở đâu. Ra chỗ thoáng rồi hỏi lại.';
    /* trạm cấp phát nội bộ của quân đội, cơ quan không bán cho dân */
    const within=l=>l.filter(p=>dist(S,p)<30000&&!/quân sự|quốc phòng|cấp phát|nội bộ/i.test(p.name)).sort((a,b)=>dist(S,a)-dist(S,b));
    let list=[],failed=0;
    for(const source of [()=>arc(cat),()=>osm(tag)]){
      try{list=within(await source())}catch(e){failed++}
      if(list.length)break;
    }
    if(!list.length){if(failed===2)throw 0;return`Em không thấy ${name} nào trong 30 cây số quanh đây.`}
    /* ưu tiên chỗ nằm phía trước, đỡ phải quay đầu */
    const ahead=S.speed>=15&&S.heading!=null&&list.find(p=>angle(S.heading,bearing(S,p))<60);
    const p=ahead&&dist(S,ahead)<Math.max(3000,dist(S,list[0])*2.5)?ahead:list[0];
    place={to:{lat:p.lat,lng:p.lng},name:p.name||name};
    return`${name[0].toUpperCase()+name.slice(1)} gần nhất${p.name?' là '+p.name:''}, cách ${far(dist(S,p))}${side(p)}. Muốn tới thì nói: đi đến đó.`;
  }
  async function weather(q){
    if(!S.fix)return'Em chưa bắt được GPS nên chưa xem thời tiết chỗ mình được.';
    const j=await get(`https://api.open-meteo.com/v1/forecast?latitude=${S.lat.toFixed(1)}&longitude=${S.lng.toFixed(1)}&current=temperature_2m,weather_code&hourly=precipitation_probability&forecast_hours=${/mai/.test(q)?36:6}`);
    const c=j.current.weather_code,rain=Math.max(...j.hourly.precipitation_probability.map(v=>v||0));
    const sky=c>=95?'đang có giông':c>=80||(c>=51&&c<=67)?'đang mưa':c===45||c===48?'có sương mù':c>=2?'nhiều mây':'trời quang';
    return`Chỗ mình đang ${Math.round(j.current.temperature_2m)} độ, ${sky}. Khả năng mưa ${/mai/.test(q)?'từ giờ tới mai':'trong mấy tiếng tới'} cao nhất ${rain} phần trăm.`;
  }
  async function where(){
    if(!S.fix)return'Em chưa bắt được GPS nên chưa biết mình ở đâu.';
    const a=(await get(`https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?f=json&langCode=vi&location=${S.lng},${S.lat}`)).address||{};
    const parts=[...new Set([a.Address,a.Neighborhood,a.District,a.City,a.Region].filter(Boolean))];
    return parts.length?`Mình đang ở gần ${parts.join(', ')}.`:'Chỗ này bản đồ chưa ghi tên đường.';
  }
  async function find(name){
    const near=S.fix?`&location=${S.lng},${S.lat}`:'';
    const c=(await get(`https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&maxLocations=1&countryCode=VNM${near}&singleLine=${encodeURIComponent(name)}`)).candidates[0];
    return c&&{to:{lat:c.location.y,lng:c.location.x},name:c.address.split(',')[0]};
  }
  async function distance(name,from){
    const here=!from||/^(đây|chỗ (này|mình|anh|tôi)|nhà mình)$/.test(from);
    if(here&&!S.fix)return'Bật GPS rồi em mới tính được từ chỗ mình tới đó.';
    const [a,p]=await Promise.all([here?{to:{lat:S.lat,lng:S.lng}}:find(from),find(name)]);
    if(!p)return`Em không tìm ra ${name} trên bản đồ.`;
    if(!a)return`Em không tìm ra ${from} trên bản đồ.`;
    place=p;
    const r=(await get(`https://router.project-osrm.org/route/v1/driving/${a.to.lng},${a.to.lat};${p.to.lng},${p.to.lat}?overview=false`)).routes[0];
    const min=Math.round(r.duration/60);
    return`${here?'Tới ':'Từ '+a.name+' tới '}${p.name} khoảng ${vn(r.distance/1000,0)} cây số, chạy chừng ${min>=60?Math.floor(min/60)+' giờ ':''}${min%60} phút.${here?' Muốn đi thì nói: đi đến đó.':''}`;
  }
  /* "từ A lên B bao nhiêu km", "B cách đây bao xa", "đi B mất bao lâu" */
  const HOW='(?:bao xa|xa không|bao nhiêu (?:cây số|cây|km|ki lô mét|kilomet|tiếng|giờ)|mấy (?:cây số|cây|km|ki lô mét|tiếng|giờ)|bao lâu|mất bao)';
  const GO='(?:đến|tới|lên|xuống|về|ra|vào|qua|sang|đi)';
  function route(t){
    let m;
    if(m=t.match(new RegExp(`^(?:đi )?từ (.+?) ${GO} (.+?) (?:là |thì |còn |mất |hết |khoảng |cách )*${HOW}`)))return distance(m[2],m[1]);
    if(m=t.match(new RegExp(`^(.+?) cách (.+?) ${HOW}`)))return distance(m[1],m[2]);
    if(m=t.match(new RegExp(`(?:^| )${GO} (.+?) (?:là |thì |còn |mất |hết |khoảng |cách đây )*${HOW}`)))return distance(m[1]);
    if(m=t.match(new RegExp(`${HOW} (?:nữa )?(?:thì |là )?(?:tới|đến) (.+)$`)))return distance(m[1]);
  }
  /* lịch âm: tính ngay trên máy */
  function lunar(t){
    if(!/âm lịch|lịch âm|ngày âm|mùng mấy|rằm|còn .* tết/.test(t))return;
    const part=d=>Object.fromEntries(new Intl.DateTimeFormat('en-u-ca-chinese',{day:'numeric',month:'numeric'}).formatToParts(d).map(p=>[p.type,p.value]));
    const now=new Date(),d=new Date(now.getTime()+(/mai/.test(t)?864e5:0));
    if(/tết/.test(t)){for(let i=1;i<400;i++){const x=part(new Date(now.getTime()+i*864e5));if(x.month==='1'&&x.day==='1')return`Còn ${i} ngày nữa là tới Tết ${me()} ơi.`}}
    const x=part(d);
    return`${/mai/.test(t)?'Ngày mai':'Hôm nay'} là ${+x.day<=10?'mùng':'ngày'} ${x.day} tháng ${x.month.replace(/\D+/,' nhuận')} âm lịch.`;
  }
  async function drive(name){
    if(!S.fix)return'Bật GPS trước đã, em mới dẫn đường được.';
    const p=/^(đó|chỗ đó|đấy)$/.test(name)?place:await find(name);
    if(!p)return/^(đó|chỗ đó|đấy)$/.test(name)?'Em chưa biết đó là đâu. Nói tên chỗ cần đến.':`Em không tìm ra ${name}.`;
    tab='map';go(null);await goTo(p.to,p.name); /* goTo tự đọc bản tin chuyến */
    return'';
  }
  /* mức phạt ô tô chạy quá tốc độ, Nghị định 168/2024 */
  const FINE='Ô tô chạy quá tốc độ theo Nghị định 168: quá 5 đến dưới 10 cây phạt 800 nghìn đến 1 triệu. Quá 10 đến 20 phạt 4 đến 6 triệu, trừ 2 điểm. Quá 20 đến 35 phạt 6 đến 8 triệu, trừ 4 điểm. Quá 35 phạt 12 đến 14 triệu, trừ 6 điểm. Luật có thể đã sửa, mình nên xem lại văn bản mới.';

  /* câu cần số liệu thật; trả undefined nếu không thuộc nhóm nào */
  function facts(t){
    let m;
    if(m=t.match(/^(?:em |cho )?(?:(?:chỉ|dẫn) đường|đi|chạy)(?: (?:đến|tới))+ (.+)$/)||t.match(/^(?:chỉ|dẫn) đường (?:về |đi )?(.+)$/))return drive(m[1]);
    const am=lunar(t);if(am)return am;
    if(window.AHEAD&&/phía trước|sắp tới/.test(t)&&/(có (gì|chi|cái gì)|gì không|báo gì)/.test(t))return AHEAD.say();
    if(!/chuyến này|đi được|chạy được|đã chạy/.test(t)){const r=route(t);if(r)return r}
    /* giá xăng dầu, vàng đã có sẵn trong app */
    if(window.FUEL&&/giá (xăng|dầu)|(xăng|dầu) (giá|bao nhiêu)/.test(t))return FUEL.answer();
    if(window.GOLD&&/giá vàng|vàng (giá|bao nhiêu)/.test(t))return GOLD.answer();
    if(/còn (bao xa|bao lâu|mấy (cây|km|tiếng))|bao (xa|lâu) nữa/.test(t)&&!navi)return'Mình chưa chọn điểm đến nên em chưa tính được. Nói: đi đến, rồi tên chỗ cần tới.';
    if(/giá (xăng|dầu|vàng|cà phê|tiêu|sầu riêng)|tỷ giá|xổ số|tin tức|thời sự|bóng đá/.test(t)&&!localStorage.getItem('thang_gemini_v1'))return'Tin mới và giá cả hôm nay em không xem được, em không muốn đoán bừa.';
    if(/phạt/.test(t)&&/tốc độ|quá|vượt/.test(t)&&!/camera|nguội/.test(t))return FINE;
    if(/thời tiết|trời.*(mưa|nắng)|có mưa|nhiệt độ|mấy độ|sương mù/.test(t))return weather(t);
    if(/(mình|anh|chị|tôi|đang|đây)( đang)? ở (đâu|chỗ nào)( đây| vậy| rồi)?$|^(đang )?ở đâu( đây| vậy)?$|đây là (đâu|đường)|đường (gì|nào|tên)|xã nào|phường nào|huyện nào|tỉnh nào/.test(t)&&!/xăng|quán|viện|gara|atm/.test(t))return where();
    const dish=t.match(DISH);
    if(dish&&/gần|quanh|ở đâu|chỗ nào|tìm|kiếm|đâu|thèm|muốn|đói|quán|tiệm/.test(t))return dishes(dish[1]);
    const poi=/gần|quanh|ở đâu|chỗ nào|tìm|kiếm|đâu có/.test(t)&&POI.find(([r])=>r.test(t));
    if(poi)return nearby(poi);
    if(/làm được gì|giúp (được )?gì|biết (làm )?gì|hỏi (được )?gì/.test(t))return'Em trả lời được thời tiết, đang ở đường nào, cây xăng, quán ăn, chỗ sửa xe gần nhất, đi đâu bao xa, mức phạt tốc độ, giới hạn, camera và sổ xe. Nói đi đến đâu là em dẫn đường. Thấy camera thì nói: chỗ này có camera.';
  }

  /* AI chạy ngay trên iPhone: miễn phí, không gửi câu hỏi ra ngoài */
  const call=(m,o)=>window.Capacitor?.isNativePlatform?.()?Capacitor.nativePromise('SpeedActivity',m,o||{}):Promise.reject();
  const WHY={off:'Muốn em trả lời được câu gì cũng được thì Sếp bật Apple Intelligence trong Cài đặt của iPhone.',loading:'AI trên máy đang tải, lát nữa hỏi lại em.',device:'Máy này không chạy được AI của Apple.',old:'Cập nhật iOS mới thì em mới dùng được AI trên máy.',lang:'AI trên máy chưa hiểu tiếng Việt, cập nhật iOS mới.'};
  const log=[];
  async function device(q){
    const system=`Bạn là cô bạn đồng hành nói chuyện với người lái xe ở Việt Nam. Trả lời bằng tiếng Việt, tối đa 2 câu ngắn, không ký hiệu, không danh sách. Không kết câu bằng chữ "nghen". Xưng em, gọi người lái là "${driver()||you()}" (chỉ dùng "${you()}", không bao giờ gọi là "bạn" nếu cách xưng hô khác). Điều người lái đã dặn: ${(window.NOTES?.()||[]).slice(-10).join('; ')||'không có'}. Bây giờ là ${new Date().toLocaleString('vi-VN')}. Không biết chắc, hoặc câu hỏi cần tin mới như giá cả, tin tức, thì nói thật là em không biết. Không bịa số liệu.`;
    const past=log.slice(-4).map(x=>`Hỏi: ${x[0]}\nĐáp: ${x[1]}`).join('\n');
    const {text}=await call('ai',{system,prompt:(past?past+'\n':'')+'Hỏi: '+q});
    if(text)log.push([q,text]);
    return text;
  }
  async function wiki(q){
    const t=q.toLowerCase().replace(/[?.!,]/g,'');
    const subject=t.replace(/(là (gì|ai|cái gì|con gì|cây gì)|ở (đâu|tỉnh nào|nước nào)|là bao nhiêu|bao nhiêu|như thế nào|thế nào|ra sao|có gì (hay|đặc biệt|chơi)|biết gì về|kể (cho .{2,6} nghe )?về|nói về|cho (anh|chị|tôi|mình) (biết|hỏi)|hỏi em|em ơi|vậy|nghen|hả)/g,' ').replace(/\s+/g,' ').trim();
    if(subject.length<3)return null;
    const j=await get(`https://vi.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=5&gsrsearch=${encodeURIComponent(subject)}&prop=extracts&exintro=1&explaintext=1&exsentences=2&exlimit=5`);
    const pages=Object.values(j.query?.pages||{}).sort((a,b)=>a.index-b.index);
    const p=pages.find(x=>x.extract&&t.includes(x.title.toLowerCase().replace(/ \(.*\)$/,'')));
    return p?`Theo Wikipedia: ${p.extract.replace(/\([^)]*\)/g,'').replace(/\s+/g,' ').trim()}`:null;
  }
  async function unknown(q){
    let why='';
    try{const {status}=await call('aiStatus');if(status==='ok'){const a=await device(q);if(a)return a}else why=WHY[status]||''}catch(e){}
    try{const w=await wiki(q);if(w)return w}catch(e){}
    return`Câu này em chưa trả lời được. ${why||'Hỏi em thời tiết, đường đi, cây xăng, quán ăn, mức phạt thì em biết.'}`;
  }
  let ai='';
  const check=()=>call('aiStatus').then(r=>{ai=r.status}).catch(()=>{});
  check();document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check()});
  window.ASK={facts,unknown,ai:()=>ai,why:()=>WHY[ai]||''};
})();
