/* Mở được app khi mất mạng: ưu tiên bản mới trên mạng, lỗi thì dùng bản đã lưu. */
const C='cbtd-8.3';
const FILES=['./', 'index.html', 'style.css', 'panel.css', 'native.js', 'version.js', 'update.js', 'cameras.js', 'engine.js', 'quen.js', 'clips.js', 'compass.js', 'steps.js', 'giong/nungniu.json', 'giong/hoaimy.json', 'giong/namminh.json', 'giong/ngot.json', 'roads.js', 'routes.js', 'schools.js', 'ui.js', 'feedback.js', 'auth.js', 'assistant.js', 'pro.js', 'ask.js', 'chat.js', 'extra.js', 'police.js', 'more.js', 'plus.js', 'trip.js', 'traffic.js', 'fuel.js', 'gold.js', 'voice.js', 'ahead.js', 'crash.js', 'manifest.json', 'icon.png', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/lucide.min.js', 'vendor/fonts.css', 'vendor/fonts/inter-latin-400-normal.woff2', 'vendor/fonts/inter-latin-600-normal.woff2', 'vendor/fonts/inter-latin-700-normal.woff2', 'vendor/fonts/inter-latin-800-normal.woff2', 'vendor/fonts/inter-vietnamese-400-normal.woff2', 'vendor/fonts/inter-vietnamese-600-normal.woff2', 'vendor/fonts/inter-vietnamese-700-normal.woff2', 'vendor/fonts/inter-vietnamese-800-normal.woff2', 'vendor/fonts/noto-sans-latin-400-normal.woff2', 'vendor/fonts/noto-sans-latin-600-normal.woff2', 'vendor/fonts/noto-sans-latin-700-normal.woff2', 'vendor/fonts/noto-sans-latin-800-normal.woff2', 'vendor/fonts/noto-sans-vietnamese-400-normal.woff2', 'vendor/fonts/noto-sans-vietnamese-600-normal.woff2', 'vendor/fonts/noto-sans-vietnamese-700-normal.woff2', 'vendor/fonts/noto-sans-vietnamese-800-normal.woff2'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x))))));
/* bản đã lưu trước (mở tức thì), đồng thời tải bản mới cho lần sau */
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(C).then(async c=>{
    const hit=await c.match(e.request,{ignoreSearch:true});
    const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
    if(hit){net.catch(()=>{});return hit}
    return net;
  }));
});
