'use strict';
/* Vòng phản hồi: ghi lại cảnh báo/vượt tốc/góp ý, học từ đó (tắt điểm báo sai, nhắc nơi hay vượt tốc). Chỉ lưu trên máy. */
const FB=(()=>{
  const K='cbtd_feedback_v1';
  const d=Object.assign({alerts:0,votes:{},over:[],notes:[],acc:{n:0,sum:0},load:[],routes:{ok:0,fail:0},km:0},load(K,{}));
  let last=null,warned=0,dirty=0;
  const put=()=>{save(K,d);dirty=0};
  addEventListener('load',()=>{const t=Math.round(performance.now());d.load=[...d.load,t].slice(-20);put()});
  addEventListener('pagehide',put);
  const bad=id=>{const v=d.votes[id];return !!v&&v.no-v.yes>=2};
  return{
    data:d,
    muted:bad,
    alert(p){if(S.sim||p.demo)return;d.alerts++;last={id:p.id,label:label(p),at:Date.now()};put()},
    last:()=>last&&Date.now()-last.at<10*60000?last:null,
    vote(ok){const a=this.last();if(!a)return false;const v=d.votes[a.id]||(d.votes[a.id]={yes:0,no:0});ok?v.yes++:v.no++;last=null;put();return true},
    unmute(){for(const id in d.votes)if(bad(id))delete d.votes[id];put()},
    note(screen,good,text){d.notes=[{t:Date.now(),screen,good,text:String(text||'').slice(0,300)},...d.notes].slice(0,100);put()},
    route(ok){d.routes[ok?'ok':'fail']++;put()},
    fix(newOver){
      if(S.sim)return;
      if(S.acc!=null){d.acc.n++;d.acc.sum+=S.acc}
      if(newOver){d.over=[...d.over,{t:Date.now(),lat:+S.lat.toFixed(4),lng:+S.lng.toFixed(4),h:S.heading,limit:S.limit,speed:S.speed}].slice(-200);put()}
      /* nơi đã vượt tốc từ 2 lần trở lên: nhắc trước */
      if(S.speed>25&&S.heading!=null&&Date.now()-warned>60000){
        const hits=d.over.filter(o=>{const x=dist(S,o);return x>80&&x<250&&Date.now()-o.t>3600000&&o.h!=null&&angle(o.h,S.heading)<40&&angle(S.heading,bearing(S,o))<60});
        if(hits.length>=2){warned=Date.now();if(!window.QUEN?.quiet('habit',S,250))speak(`Chú ý, đoạn phía trước ${you()} hay chạy quá tốc độ`)}
      }
      if(++dirty>60)put();
    },
    stats(){
      const votes=Object.values(d.votes),yes=votes.reduce((a,v)=>a+v.yes,0),no=votes.reduce((a,v)=>a+v.no,0);
      const week=Date.now()-7*864e5,km=S.trips.reduce((a,t)=>a+t.km,0),overs=S.trips.reduce((a,t)=>a+t.over,0);
      return{alerts:d.alerts,correct:yes,wrong:no,accuracy:yes+no?Math.round(yes*100/(yes+no)):null,muted:Object.keys(d.votes).filter(bad).length,
        over7:d.over.filter(o=>o.t>week).length,points:S.points.length,trips:S.trips.length,km:+km.toFixed(1),per100:km>1?+(overs*100/km).toFixed(1):null,
        gps:d.acc.n?Math.round(d.acc.sum/d.acc.n):null,loadMs:d.load.length?Math.round(d.load.reduce((a,b)=>a+b)/d.load.length):null,
        routes:d.routes,roads:Roads.ways.length,roadsAt:Roads.at,good:d.notes.filter(n=>n.good).length,bad:d.notes.filter(n=>!n.good).length};
    },
    /* đề xuất dựa trên số liệu (chạy được không cần mạng) */
    suggest(){
      const s=this.stats(),out=[];
      if(!s.roadsAt||Date.now()-s.roadsAt>7*864e5)out.push('Dữ liệu đường đã cũ hoặc chưa tải. Vào Bản đồ > Thêm điểm > Tải biển báo OpenStreetMap.');
      if(s.points<10)out.push('Số điểm lưu còn ít. Khi qua camera hoặc biển trên tuyến quen, bấm Lưu nhanh.');
      if(s.accuracy!=null&&s.accuracy<80)out.push(`Cảnh báo đúng mới ${s.accuracy}%. Tiếp tục bấm Đúng/Sai để app tắt các điểm báo nhầm.`);
      if(s.per100!=null&&s.per100>3)out.push(`Trung bình ${s.per100} lần vượt tốc mỗi 100 km. Cân nhắc đặt dung sai +0 và bật âm thanh.`);
      if(s.gps!=null&&s.gps>15)out.push(`Sai số GPS trung bình ${s.gps} m. Đặt điện thoại gần kính lái, tắt tiết kiệm pin.`);
      if(!S.set.sound)out.push('Âm thanh đang tắt nên sẽ không nghe được cảnh báo.');
      return out.length?out:['Chưa có gì cần chỉnh. Lái thêm vài chuyến để có số liệu.'];
    }
  };
})();
window.FB=FB;
