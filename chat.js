'use strict';
/* Bạn đồng hành: lâu lâu hỏi thăm, nói vui cho bác tài đỡ buồn.
   Chỉ nói khi đường đang yên: không vượt tốc, không có cảnh báo gần, không đang tìm đường. */
(()=>{
  const ANY=[
    '{y} ơi, chạy nãy giờ có mỏi vai không? Xoay cổ nhẹ cái cho đỡ nghen.',
    '{y} uống miếng nước đi nè. Em không uống được nên em nhắc giùm.',
    'Em ngồi đây canh tốc độ, {y} cứ yên tâm ngó đường nghen.',
    'Hỏi thiệt nghen, {y} ăn gì chưa? Bụng đói là lái hổng có vui đâu.',
    '{y} mở bài nhạc {y} ưng đi, hát theo cho tỉnh. Em hổng chê giọng đâu.',
    'Đố {y} nè: con gì càng chạy chậm càng được khen? Con xe của {y} trong khu dân cư đó.',
    'Ở nhà chắc đang trông {y} về đó, mình đi cẩn thận nghen.',
    '{y} lái êm ghê á. Em chấm mười điểm, chừa một điểm để {y} cố gắng.',
    'Có ai gọi thì {y} tấp vô lề rồi hẵng nghe nghen, em lo lắm.',
    'Đường dài có em nói chuyện, {y} đừng lo buồn ngủ nha.',
    'Hít một hơi thiệt sâu đi {y}. Rồi, tỉnh queo liền hà.',
    'Công việc hôm nay dù sao thì {y} cũng giỏi lắm rồi đó.',
    '{y} thấy trong người sao rồi? Mệt thì nghỉ chút, trễ mười phút hổng sao đâu.',
    'Em kể chuyện cười nghen: camera phạt nguội không biết cười, nên mình đừng chọc nó.'];
  const TIME=[
    [4,10,['Chào buổi sáng {y}! Cà phê chưa đó? Tỉnh táo rồi mình đi nghen.','Sáng sớm mát trời, {y} chạy thong thả cho khoẻ người.']],
    [10,14,['Trưa rồi đó {y}, nhớ ăn cơm nghen, đừng nhịn mà chạy.','Giờ này nắng gắt dễ buồn ngủ lắm, {y} thấy díp mắt là tấp vô nghỉ liền nha.']],
    [14,18,['Xế chiều rồi, {y} làm ly nước cho tỉnh nghen.','Chiều tan tầm xe đông, mình nhường nhau chút cho vui {y} ha.']],
    [18,22,['Trời tối rồi đó {y}, bật đèn đầy đủ nghen.','Tối rồi, {y} chạy chậm chậm, về tới nhà là vui nhất.']],
    [22,4,['Khuya lắc rồi đó {y}. Buồn ngủ thì ngủ một giấc ngắn, đừng ráng nha.','Đêm hôm có em thức cùng {y} nè, mà thấy mệt là phải nghỉ đó.']]];
  let next=Date.now()+4*60000,last='';
  const wait=()=>Date.now()+(10+Math.random()*8)*60000;
  function line(){
    const h=new Date().getHours(),slot=TIME.find(([a,b])=>a<b?h>=a&&h<b:h>=a||h<b);
    const pool=(slot&&Math.random()<.3?slot[2]:ANY).filter(t=>t!==last);
    last=pool[Math.floor(Math.random()*pool.length)];
    const d=driver(),y=d||'bạn'; /* driver() đã kèm xưng hô: "anh Thắng" */
    let n=0;
    /* lần đầu gọi cả tên, sau đó chỉ xưng anh/chị cho tự nhiên */
    return last.replace(/\{y\}/g,()=>n++&&d?S.set.pronoun:y).replace(/(^|[.!?]\s+)(\p{Ll})/gu,(m,a,c)=>a+c.toUpperCase());
  }
  function tick(){
    if(!S.running||S.set.chat===false||!S.set.sound){next=Math.max(next,Date.now()+2*60000);return}
    if(Date.now()<next||S.speed<10||S.over||S.near||navi)return;
    next=wait();
    speak(line());
  }
  window.CHAT={line,tick};
  setInterval(tick,5000);
})();

/* Trò chuyện hai chiều bằng giọng nói: hỏi → đọc câu trả lời → nghe tiếp. Không cần nhìn màn hình. */
(()=>{
  const log=[];
  const me=()=>driver()?S.set.pronoun:'bạn';
  const one=a=>a[Math.floor(Math.random()*a.length)];
  function camera(){
    let best=Infinity;
    for(const c of window.CAMS||[]){const p={lat:c[0],lng:c[1]},d=dist(S,p);if(d<best&&(S.heading==null||angle(S.heading,bearing(S,p))<60))best=d}
    return best<3000?`Phía trước khoảng ${Math.round(best/10)*10} mét có camera đó ${me()}, chạy chậm thôi nghen.`:`Trong danh sách của em chưa thấy camera nào gần phía trước. Mà danh sách chưa đủ hết đâu, ${me()} cứ chạy đúng tốc độ nghen.`;
  }
  /* trả lời ngay trên máy, không cần mạng; null nghĩa là em không biết */
  function local(q){
    const t=q.toLowerCase(),y=me(),trip=S.trip;
    if(/camera|phạt nguội|bắn tốc/.test(t))return camera();
    if(/giới hạn|tối đa|được (chạy|đi) bao nhiêu/.test(t))return S.limit==null?'Đoạn này em chưa có giới hạn, mình nhìn biển nghen.':`Đoạn này tối đa ${S.limit}${S.est?', em ước theo luật thôi':''} nghen ${y}.`;
    if(/tốc độ|chạy (bao nhiêu|nhanh)/.test(t))return S.fix?`${y} đang chạy ${S.speed} ki lô mét trên giờ.`:'Em đang chờ GPS, chưa biết tốc độ.';
    if(/mấy giờ|giờ rồi/.test(t)){const d=new Date();return`Bây giờ là ${d.getHours()} giờ ${d.getMinutes()} phút đó ${y}.`}
    if(/ngày (mấy|bao nhiêu)|thứ mấy/.test(t))return`Hôm nay là ${new Date().toLocaleDateString('vi-VN',{weekday:'long',day:'numeric',month:'long'})}.`;
    if(/đi được|chạy được|đã chạy|chuyến này/.test(t))return trip?`Chuyến này mình đi được ${vn(trip.km)} cây số, ${Math.round((Date.now()-trip.start)/60000)} phút rồi.`:'Mình chưa bắt đầu chuyến nào hết.';
    if(/buồn ngủ|mệt|oải/.test(t))return`Vậy là phải nghỉ liền đó ${y}. Tấp chỗ an toàn, ngủ mười lăm phút rồi đi tiếp, em chờ.`;
    if(/đói|khát/.test(t))return`Ghé quán ăn miếng, uống nước đi ${y}. Có thực mới vực được vô lăng.`;
    if(/buồn|chán|cô đơn/.test(t))return'Có em đây nè. Mở bài nhạc vui lên, hoặc gọi về nhà lúc mình dừng xe nghen.';
    if(/chuyện cười|kể chuyện|vui/.test(t))return one(['Bác tài hỏi vợ: em muốn đi đâu? Vợ nói đâu cũng được. Chạy ba tiếng vẫn chưa tới chỗ đâu cũng được.','Đi đâu mà vội mà vàng, mà vấp phải đá mà quàng phải dây. Ông bà dặn chạy chậm từ xưa rồi đó.','Cái xe nói với cái phanh: tui chạy được là nhờ biết có người cản.']);
    if(/khỏe không|sao rồi/.test(t))return`Em khoẻ re, không ăn không ngủ. Còn ${y} thấy sao rồi?`;
    if(/cảm ơn|giỏi/.test(t))return`Dạ, ${y} khen làm em vui ghê.`;
    if(/chào|alo|em ơi/.test(t))return`Dạ, em nghe nè ${driver()||'bạn'}.`;
    if(/(em|cô|bạn|mày) (tên gì|là ai)|tên (là )?gì$/.test(t))return`Em là cô bạn đồng hành trong app Thắng GPS, chuyên canh tốc độ cho ${y}.`;
    return null;
  }
  async function smart(q){
    if(!window.Auth?.key())return null;
    const data=JSON.stringify({tocDo:S.speed,gioiHan:S.limit,uocTinh:!!S.est,camera:camera(),gio:new Date().toLocaleString('vi-VN'),kmChuyenNay:S.trip?+S.trip.km.toFixed(1):0});
    const system=`Bạn là cô bạn đồng hành nói chuyện với người đang lái xe ở Việt Nam. Câu trả lời sẽ được đọc thành tiếng: tối đa 2 câu ngắn, không ký hiệu, không danh sách. Giọng Miền Tây thân thiện, lanh lợi, hài hước, xưng em, gọi người lái là "${driver()||'bạn'}". Không rủ người lái nhìn màn hình. Không biết hoặc cần thông tin mới (thời tiết, tin tức) thì nói thật. Số liệu xe: ${data}`;
    const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',signal:AbortSignal.timeout(20000),headers:{'content-type':'application/json','x-api-key':Auth.key(),'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
      body:JSON.stringify({model:'claude-opus-5-6',max_tokens:4000,system,messages:[...log.slice(-6),{role:'user',content:q}]})});
    const j=await r.json();
    if(!r.ok||j.stop_reason==='refusal')return null;
    const out=j.content.filter(b=>b.type==='text').map(b=>b.text).join('').trim();
    if(out)log.push({role:'user',content:q},{role:'assistant',content:out});
    return out||null;
  }
  const say=text=>{const on=S.set.sound;S.set.sound=true;const done=speak(text);S.set.sound=on;return done};
  async function hear(q){
    const t=q.toLowerCase();heard=q.charAt(0).toUpperCase()+q.slice(1);
    if(/^(em ơi )?(báo sai|sai rồi|biển sai)/.test(t)){render();return reportWrong()}
    const said=saidLimit(t);if(said){voiceFix(said);return render()}
    /* lệnh lưu điểm như trước */
    if(/^(lưu|hết biển|xóa giới hạn|hết hạn chế)/.test(t))return command(q);
    render();
    if(/^(thôi|tạm biệt|im đi|nghỉ đi)/.test(t))return say('Dạ, em im đây. Cần thì bấm kêu em nghen.');
    let out=null;
    toast('Em đang tìm câu trả lời...');
    try{out=await ASK.facts(t.trim().replace(/[?.!]+$/,''))}catch(e){out='Em chưa lấy được số liệu, chắc mạng yếu. Lát hỏi lại em nghen.'}
    if(out==='')return; /* đã tự nói (bản tin chuyến đi) */
    if(out==null){
      try{out=await smart(q)}catch(e){}
      const car=/camera|phạt nguội|bắn tốc|giới hạn|tối đa|tốc độ|mấy giờ|giờ rồi|đi được|chạy được|đã chạy|chuyến này/.test(t);
      out=out||(window.GEMINI?.on()&&!car?await ASK.unknown(q):local(q)||await ASK.unknown(q));
    }
    toast(out);
    say(out); /* đọc xong thì ui.js tự mở micro nghe tiếp */
  }
  window.TALK={hear,local};
})();
