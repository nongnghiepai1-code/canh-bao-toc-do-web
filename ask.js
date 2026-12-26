'use strict';
/* 4.3: trả lời câu hỏi tự do ở nút Nói. Thứ tự: số liệu thật (mạng) → Claude (nếu có khoá) → câu trả lời sẵn →
   AI trên iPhone (Apple Intelligence) → Wikipedia. Không biết thì nói không biết. */
(()=>{
  const me=()=>driver()?S.set.pronoun:'bạn';
  const get=async(url,opt)=>{const r=await fetch(url,{signal:AbortSignal.timeout(9000),...opt});if(!r.ok)throw 0;return r.json()};
  const far=m=>m<950?`${Math.round(m/10)*10} mét`:`${vn(m/1000)} cây số`;
  const side=p=>{if(S.heading==null)return'';const d=(bearing(S,p)-S.heading+360)%360;return d<45||d>315?' phía trước':d<135?' bên phải':d>225?' bên trái':' phía sau'};
  let place=null; /* chỗ vừa nhắc tới, để nói "đi đến đó" */

  const POI=[[/xăng|đổ dầu/,'["amenity"="fuel"]','cây xăng'],[/cà phê|cafe/,'["amenity"="cafe"]','quán cà phê'],[/quán (ăn|cơm|phở|nhậu)|ăn (cơm|sáng|trưa|tối) ở|nhà hàng|chỗ ăn/,'["amenity"~"^(restaurant|fast_food)$"]','quán ăn'],
    [/bệnh viện|trạm y tế|cấp cứu/,'["amenity"~"^(hospital|clinic)$"]','cơ sở y tế'],[/sửa xe|gara|ga ra|vá (xe|lốp|vỏ)/,'["shop"~"^(car_repair|tyres)$"]','chỗ sửa xe'],[/nhà nghỉ|khách sạn|chỗ ngủ/,'["tourism"~"^(hotel|motel|guest_house)$"]','chỗ nghỉ'],
    [/atm|rút tiền|cây rút/,'["amenity"="atm"]','cây ATM'],[/công an|đồn/,'["amenity"="police"]','trụ sở công an'],[/vệ sinh|toilet/,'["amenity"="toilets"]','nhà vệ sinh']];
  async function nearby([,tag,name]){
    if(!S.fix)return'Em chưa bắt được GPS nên chưa biết mình ở đâu. Bấm Bật GPS rồi hỏi lại nghen.';
    for(const r of [3000,15000]){
      const j=await get('https://overpass-api.de/api/interpreter',{method:'POST',body:new URLSearchParams({data:`[out:json][timeout:8];nwr${tag}(around:${r},${S.lat},${S.lng});out center tags 60;`})});
      const list=j.elements.map(e=>({lat:e.lat??e.center?.lat,lng:e.lon??e.center?.lon,name:e.tags?.name||''})).filter(p=>p.lat!=null).sort((a,b)=>dist(S,a)-dist(S,b));
      if(!list.length)continue;
      const p=list[0];place={to:{lat:p.lat,lng:p.lng},name:p.name||name};
      return`${name[0].toUpperCase()+name.slice(1)} gần nhất${p.name?' là '+p.name:''}, cách ${far(dist(S,p))}${side(p)}. Muốn tới thì nói: đi đến đó.`;
    }
    return`Bản đồ của em không thấy ${name} nào trong 15 cây số quanh đây.`;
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
  async function distance(name){
    if(!S.fix)return'Bật GPS rồi em mới tính được từ chỗ mình tới đó.';
    const p=await find(name);if(!p)return`Em không tìm ra ${name} trên bản đồ.`;
    place=p;
    const r=(await get(`https://router.project-osrm.org/route/v1/driving/${S.lng},${S.lat};${p.to.lng},${p.to.lat}?overview=false`)).routes[0];
    const min=Math.round(r.duration/60);
    return`Tới ${p.name} khoảng ${vn(r.distance/1000,0)} cây số, chạy chừng ${min>=60?Math.floor(min/60)+' giờ ':''}${min%60} phút. Muốn đi thì nói: đi đến đó.`;
  }
  async function drive(name){
    if(!S.fix)return'Bật GPS trước đã, em mới dẫn đường được.';
    const p=/^(đó|chỗ đó|đấy)$/.test(name)?place:await find(name);
    if(!p)return/^(đó|chỗ đó|đấy)$/.test(name)?'Em chưa biết đó là đâu. Nói tên chỗ cần đến nghen.':`Em không tìm ra ${name}.`;
    tab='map';go(null);await goTo(p.to,p.name); /* goTo tự đọc bản tin chuyến */
    return'';
  }
  /* mức phạt ô tô chạy quá tốc độ, Nghị định 168/2024 */
  const FINE='Ô tô chạy quá tốc độ theo Nghị định 168: quá 5 đến dưới 10 cây phạt 800 nghìn đến 1 triệu. Quá 10 đến 20 phạt 4 đến 6 triệu, trừ 2 điểm. Quá 20 đến 35 phạt 6 đến 8 triệu, trừ 4 điểm. Quá 35 phạt 12 đến 14 triệu, trừ 6 điểm. Luật có thể đã sửa, mình nên xem lại văn bản mới.';

  /* câu cần số liệu thật; trả undefined nếu không thuộc nhóm nào */
  function facts(t){
    let m;
    if(m=t.match(/^(?:em |cho )?(?:(?:chỉ|dẫn) đường|đi|chạy)(?: (?:đến|tới))+ (.+)$/)||t.match(/^(?:chỉ|dẫn) đường (?:về |đi )?(.+)$/))return drive(m[1]);
    if(m=t.match(/(?:đến|tới) (.+?) (?:còn )?(?:bao xa|bao nhiêu (?:cây|km|ki lô mét)|mấy (?:cây|km|tiếng)|bao lâu)/)||t.match(/(?:bao xa|bao lâu|mấy cây).*(?:đến|tới) (.+)$/))return distance(m[1]);
    if(/phạt/.test(t)&&/tốc độ|quá|vượt/.test(t)&&!/camera|nguội/.test(t))return FINE;
    if(/thời tiết|trời.*(mưa|nắng)|có mưa|nhiệt độ|mấy độ|sương mù/.test(t))return weather(t);
    if(/(đang )?ở đâu( đây| vậy)?$|đây là (đâu|đường)|đường (gì|nào|tên)|xã nào|phường nào|huyện nào|tỉnh nào/.test(t)&&!/xăng|quán|viện|gara|atm/.test(t))return where();
    const poi=/gần|quanh|ở đâu|chỗ nào|tìm|kiếm|đâu có/.test(t)&&POI.find(([r])=>r.test(t));
    if(poi)return nearby(poi);
    if(/làm được gì|giúp (được )?gì|biết (làm )?gì|hỏi (được )?gì/.test(t))return'Em trả lời được thời tiết, đang ở đường nào, cây xăng, quán ăn, chỗ sửa xe gần nhất, đi đâu bao xa, mức phạt tốc độ, giới hạn, camera và sổ xe. Nói đi đến đâu là em dẫn đường. Thấy camera thì nói: chỗ này có camera.';
  }

  /* AI chạy ngay trên iPhone: miễn phí, không gửi câu hỏi ra ngoài */
  const call=(m,o)=>window.Capacitor?.isNativePlatform?.()?Capacitor.nativePromise('SpeedActivity',m,o||{}):Promise.reject();
  const WHY={off:'Muốn em trả lời được câu gì cũng được thì Sếp bật Apple Intelligence trong Cài đặt của iPhone.',loading:'AI trên máy đang tải, lát nữa hỏi lại em nghen.',device:'Máy này không chạy được AI của Apple.',old:'Cập nhật iOS mới thì em mới dùng được AI trên máy.',lang:'AI trên máy chưa hiểu tiếng Việt, cập nhật iOS mới nghen.'};
  const log=[];
  async function device(q){
    const system=`Bạn là cô bạn đồng hành nói chuyện với người lái xe ở Việt Nam. Trả lời bằng tiếng Việt, tối đa 2 câu ngắn, không ký hiệu, không danh sách. Xưng em, gọi người lái là "${driver()||'bạn'}". Không biết chắc, hoặc câu hỏi cần tin mới như giá cả, tin tức, thì nói thật là em không biết. Không bịa số liệu.`;
    const past=log.slice(-4).map(x=>`Hỏi: ${x[0]}\nĐáp: ${x[1]}`).join('\n');
    const {text}=await call('ai',{system,prompt:(past?past+'\n':'')+'Hỏi: '+q});
    if(text)log.push([q,text]);
    return text;
  }
  async function wiki(q){
    const m=q.match(/^(.+?) (?:là gì|là ai|là cái gì|ở đâu|là con gì|là cây gì)/i)||q.match(/(?:biết gì về|kể về|nói về) (.+)$/i);
    if(!m)return null;
    const j=await get(`https://vi.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=1&gsrsearch=${encodeURIComponent(m[1])}&prop=extracts&exintro=1&explaintext=1&exsentences=2`);
    const p=Object.values(j.query?.pages||{})[0];
    return p?.extract?`Theo Wikipedia: ${p.extract.replace(/\([^)]*\)/g,'').replace(/\s+/g,' ').trim()}`:null;
  }
  async function unknown(q){
    let why='';
    try{const {status}=await call('aiStatus');if(status==='ok'){const a=await device(q);if(a)return a}else why=WHY[status]||''}catch(e){}
    try{const w=await wiki(q);if(w)return w}catch(e){}
    return`Câu này em chưa trả lời được. ${why||'Hỏi em thời tiết, đường đi, cây xăng, quán ăn, mức phạt thì em biết.'}`;
  }
  window.ASK={facts,unknown};
})();
