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
  /* giọng đọc của hệ thống (WebView Android không có speechSynthesis) */
  window.nativeSpeak=(text,rate)=>call('TextToSpeech','stop').catch(()=>{}).then(()=>call('TextToSpeech','speak',{text,lang:'vi-VN',rate,category:'playback'})).catch(()=>{});
})();
