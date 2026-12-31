'use strict';
/* Cầu nối khi chạy trong app cài đặt (Capacitor trên iPhone/Android). Trên web thì không làm gì. */
(()=>{
  const C=window.Capacitor;if(!C||!C.isNativePlatform||!C.isNativePlatform())return;
  const call=(p,m,o)=>C.nativePromise(p,m,o||{});
  /* GPS chạy cả khi tắt màn hình */
  const watchers={};let seq=0;
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
    watchPosition(ok,err){
      const id=++seq;
      watchers[id]=C.nativeCallback('BackgroundGeolocation','addWatcher',{backgroundTitle:'Cảnh báo tốc độ đang chạy',backgroundMessage:'Đang theo dõi tốc độ và camera',requestPermissions:true,stale:false,distanceFilter:0},(l,e)=>{
        if(e)return err&&err({code:e.code==='NOT_AUTHORIZED'?1:2});
        if(l)ok({timestamp:l.time,coords:{latitude:l.latitude,longitude:l.longitude,accuracy:l.accuracy,altitude:l.altitude,speed:l.speed,heading:l.bearing}});
      });
      return id;
    },
    clearWatch(id){Promise.resolve(watchers[id]).then(w=>call('BackgroundGeolocation','removeWatcher',{id:w}));delete watchers[id]}
  }});
  /* nhận giọng nói tiếng Việt: giả lập webkitSpeechRecognition bằng plugin của máy */
  const SR='SpeechRecognition';
  const Plugin=class{
    start(){
      let text='',timer,ended=false,ids=[];
      const finish=async error=>{
        if(ended)return;ended=true;clearTimeout(timer);
        await call(SR,'stop').catch(()=>{});await call(SR,'removeAllListeners').catch(()=>{});
        if(error)this.onerror&&this.onerror({error});
        else if(text){const r=[{transcript:text}];r.isFinal=true;this.onresult&&this.onresult({results:[r]})}
        this.onend&&this.onend();
      };
      this.stop=()=>finish();
      /* im lặng 2 giây sau câu nói thì coi như xong; chưa nói gì thì đợi 8 giây */
      const wait=ms=>{clearTimeout(timer);timer=setTimeout(()=>finish(),ms)};
      (async()=>{
        const p=await call(SR,'requestPermissions');
        if(p.speechRecognition!=='granted')return finish('not-allowed');
        if(ended)return;
        C.nativeCallback(SR,'addListener',{eventName:'partialResults'},d=>{
          if(ended||!d?.matches?.[0])return;text=d.matches[0];
          const r=[{transcript:text}];r.isFinal=false;this.onresult&&this.onresult({results:[r]});wait(2000);
        });
        wait(8000);
        await call(SR,'start',{language:this.lang||'vi-VN',partialResults:true,popup:false,maxResults:1});
      })().catch(()=>finish('not-allowed'));
    }
  };
  /* iPhone: thu âm bằng phần gốc riêng (báo lúc micro sẵn sàng, hiện chữ ngay khi nói, báo lỗi rõ ràng) */
  let active=null;
  const Own=class{
    start(){
      active?.close();active=this;
      this.safety=setTimeout(()=>this.close(),45000);
      const words=['cây xăng','quán ăn','camera phạt nguội','chỗ này có chốt','giới hạn tốc độ','đoạn này biển','đi đến','thời tiết','sổ xe','Buôn Ma Thuột','Đắk Lắk','Pleiku','Đà Lạt','Nha Trang',...(window.NOTES?.()||[]).slice(-10)];
      call('SpeedActivity','listen',{language:this.lang||'vi-VN',hints:words}).catch(()=>{this.onerror&&this.onerror({error:'busy'});this.close()});
    }
    close(){if(active!==this)return;active=null;clearTimeout(this.safety);this.onend&&this.onend()}
    stop(){call('SpeedActivity','stopListen').catch(()=>this.close())}
    abort(){active=null;clearTimeout(this.safety);call('SpeedActivity','stopListen',{discard:true}).catch(()=>{})}
    on(e){
      if(e.type==='ready')this.onready&&this.onready();
      else if(e.type==='level')this.onlevel&&this.onlevel(e.level);
      else if(e.type==='partial'||e.type==='final'){
        const r=[{transcript:e.text}];r.isFinal=e.type==='final';this.onresult&&this.onresult({results:[r]});
        if(r.isFinal)this.close();
      }else if(e.type==='error'){this.onerror&&this.onerror({error:e.code});this.close()}
    }
  };
  if(C.getPlatform?.()==='ios'){
    window.SpeechRecognition=Own;
    C.nativeCallback('SpeedActivity','addListener',{eventName:'speech'},e=>{if(e&&active)active.on(e)});
    /* cắm vào xe là tự chạy: lúc vừa cắm, và lúc mở lại app khi đang cắm */
    const drive=()=>{if(S.set.autoGps&&!S.running){startGps();speak('Đã kết nối xe, em bắt đầu cảnh báo tốc độ')}};
    C.nativeCallback('SpeedActivity','addListener',{eventName:'car'},e=>{if(e)drive()});
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')call('SpeedActivity','inCar').then(r=>{if(r?.value)drive()}).catch(()=>{})});
  }else window.SpeechRecognition=Plugin;
  /* thẻ tốc độ trên màn hình khoá và CarPlay: chỉ gửi khi số liệu đổi, tối đa 1 lần/giây */
  let warned=false,sent='',at=0,shown=false,alerted=0,renew=true,renewed=0;
  /* mở lại app hoặc vừa cắm xe thì dựng thẻ mới, cách nhau ít nhất 30 giây */
  window.renewCard=()=>{renew=true;sent='';window.CAR&&CAR()};
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')renewCard()});
  if(C.getPlatform?.()==='ios')C.nativeCallback('SpeedActivity','addListener',{eventName:'car'},e=>{if(e)renewCard()});
  /* Google Maps chiếm hết màn xe thì thẻ bị che: báo nổi khi sắp tới camera, khi giới hạn đổi, và nhắc định kỳ */
  let lastLimit=0,told='',banner=0;
  function news(a){
    if(!S.set.popup||S.speed<10)return null;
    if(!a)told='';
    const now=Date.now(),every=S.set.every??10;if(now-banner<(every&&every<20?every:20)*1000)return null;
    const limit=S.limit,cap=limit?`tối đa ${limit}${S.est?' (ước tính)':''}`:'chưa biết giới hạn',say=(title,body)=>{banner=now;return{title,body}};
    if(a&&a.title!==told){told=a.title;return say(a.title,`Còn ${a.d} ${a.u} · ${cap}`)}
    if(limit&&limit!==lastLimit){lastLimit=limit;return say(`Giới hạn ${limit}${S.est?' (ước tính)':''}`,`Đang chạy ${shownSpeed()} km/h`)}
    return every&&now-banner>=every*1000?say(`${shownSpeed()} km/h`,cap[0].toUpperCase()+cap.slice(1)):null;
  }
  /* thử thông báo nổi khi xe đang đỗ: 8 giây để kịp mở Google Maps toàn màn hình */
  window.testBanner=()=>setTimeout(()=>call('SpeedActivity','update',{speed:shownSpeed(),limit:S.limit||0,over:false,note:'Thử thông báo',alert:true,silent:true,title:'Thử thông báo',body:'Thấy dòng này là thông báo nổi đã chạy'}).catch(()=>{}),8000);
  window.CAR=()=>{
    if(!S.running){lastLimit=0;told='';if(shown){shown=false;sent='';call('SpeedActivity','end').catch(()=>{})}return}
    const a=alertInfo(),speed=shownSpeed(),state={speed:speed<3?0:speed,limit:S.limit||0,over:!!S.over,note:!S.fix?'Đang dò GPS':S.over?`Vượt ${S.speed-S.limit} km/h`:a?`${a.title} · ${a.d} ${a.u}`:S.limit==null?(speed<3?'Đang đỗ':'Chưa có giới hạn'):S.est?'Ước tính theo luật':'Đúng tốc độ'};
    const key=JSON.stringify(state);
    /* đang vượt tốc: 15 giây bật thông báo nổi một lần, hiện cả khi Google Maps chiếm hết màn xe */
    const over=!!S.set.popup&&state.over&&Date.now()-alerted>15000;if(!state.over)alerted=0;
    const info=state.over?null:news(a),alert=over||!!info;
    const fresh=renew&&document.visibilityState==='visible'&&Date.now()-renewed>30000;
    if(!alert&&!fresh&&(key===sent||(Date.now()-at<1000&&!state.over)))return;
    if(fresh){renew=false;renewed=Date.now()}
    if(over)alerted=Date.now();
    sent=key;at=Date.now();shown=true;call('SpeedActivity','update',{...state,alert,renew:fresh,silent:!over,...info}).catch(e=>{sent='';
      /* iPhone đang tắt Hoạt động trực tiếp: nói rõ ngay, đừng im lặng */
      if(!warned&&/denied/i.test(e?.message||'')&&S.speed<10){warned=true;speak('Màn hình xe đang bị tắt trong cài đặt điện thoại, mình bật lại giúp em');window.PLUS&&PLUS.car()}});
  };
  /* giọng đọc của hệ thống (WebView Android không có speechSynthesis) */
  /* chọn giọng tiếng Việt hay nhất máy đang có (bản Nâng cao nếu đã tải) */
  let voice;
  call('TextToSpeech','getSupportedVoices').then(({voices})=>{const good=v=>/premium/i.test(v.voiceURI)?2:/enhanced/i.test(v.voiceURI)?1:0;let best=0;voices.forEach((v,i)=>{if(/^vi/i.test(v.lang)&&good(v)>best){best=good(v);voice=i}})}).catch(()=>{});
  /* iPhone: đọc bằng phần gốc để tiếng ra loa xe; Android (không có phần đó) dùng plugin đọc */
  window.nativeHush=()=>call('SpeedActivity','hush').catch(()=>{});
  window.nativeSpeak=(text,rate,urgent)=>call('SpeedActivity','speak',{text,rate,urgent:!!urgent,...(voice!=null&&{voice}),...(window.CLIPS?.has(text)&&{clips:CLIPS.get(text)})}).catch(()=>call('TextToSpeech','stop').catch(()=>{}).then(()=>call('TextToSpeech','speak',{text,lang:'vi-VN',rate,category:'playback',...(voice!=null&&{voice})}))).catch(()=>{});
})();
