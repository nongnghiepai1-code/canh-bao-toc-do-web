'use strict';
/* 6.4: xếp giọng nói theo mức độ. Khẩn thì chen ngang; cảnh báo đường đi trước; chuyện phiếm chờ sau; câu đã lỡ thời thì bỏ. */
(()=>{
  /* mức, thời gian còn đáng đọc (giây) */
  const RULES=[
    [3,10,/vượt tốc|quá tốc độ|camera|đường sắt|cầu hẹp|trường học|khu vực chợ|cua gấp|dốc xuống|đổ dốc|cấm đường|sương mù|mưa to/i],
    [2,12,/phía trước|sắp (tới|qua|vào|vô)|còn khoảng|giới hạn|khu dân cư|đèn giao thông|gờ giảm tốc|thu phí|tắc đường|đang đông|có mưa|biển báo/i],
    [0,90,/uống nước|khát|buồn ngủ|mỏi|nghỉ (ngơi|tay|chút|sau)|dừng nghỉ|nghe nhạc|ăn (sáng|trưa|tối|cơm|gì)|hết hạn|đăng kiểm|bảo hiểm|thay nhớt/i]];
  const rank=(text,urgent)=>urgent?[4,15]:(RULES.find(r=>r[2].test(text))||[1,45]).slice(0,2);
  function make(raw,clock=Date.now){
    let queue=[],current=null;
    const done=x=>{x.resolve();};
    function start(x){
      current=x;
      /* phải chờ câu khác đọc xong thì số mét đã cũ: trừ quãng xe chạy thêm */
      const waited=(clock()-x.at)/1000,v=typeof S==='undefined'?0:S.speed/3.6;
      const text=waited>1&&v>2?x.text.replace(/(\d+) mét/,(m,n)=>Math.max(20,Math.round((n-v*waited)/10)*10)+' mét'):x.text;
      let timer;
      const end=()=>{clearTimeout(timer);if(current!==x)return done(x);current=null;done(x);pump()};
      timer=setTimeout(end,8000+text.length*110); /* phòng khi máy không báo đọc xong */
      Promise.resolve(raw(text,x.rate,x.level===4)).then(end,end);
    }
    function pump(){
      if(current)return;
      const now=clock();
      queue=queue.filter(x=>now<=x.until||(done(x),false));
      if(!queue.length)return;
      queue.sort((a,b)=>b.level-a.level||a.n-b.n);
      start(queue.shift());
    }
    let n=0;
    function say(text,rate,urgent){
      const [level,ttl]=rank(text,urgent);
      const same=[current,...queue].find(x=>x&&x.text===text);if(same)return same.promise;
      const x={text,rate,level,at:clock(),until:clock()+ttl*1000,n:++n};
      x.promise=new Promise(r=>x.resolve=r);
      if(level===4&&current){
        const cut=current;current=null;
        /* câu trả lời đang đọc dở bị chen thì lát đọc lại một lần */
        if(cut.level===1&&!cut.again){cut.again=true;cut.until=clock()+45000;queue.push(cut)}
        start(x);
      }else{
        queue.push(x);
        while(queue.length>4){queue.sort((a,b)=>b.level-a.level||a.n-b.n);done(queue.pop())}
        pump();
      }
      return x.promise;
    }
    say.clear=()=>{queue.forEach(done);queue=[];if(current){const x=current;current=null;done(x)}};
    say.waiting=()=>queue.map(x=>x.text);
    return say;
  }
  window.VOICE={make,rank};
  if(window.nativeSpeak){
    const say=make(window.nativeSpeak),hush=window.nativeHush;
    window.nativeSpeak=say;
    window.nativeHush=()=>{say.clear();return hush?.()};
  }
})();
