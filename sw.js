// 离线缓存：全部网络优先（保证拿到最新题目和程序），离线时回退到缓存
const CACHE = 'kb-v25';
const SHELL = ['./', 'index.html', 'style.css', 'pixelcats.js', 'room.js', 'app.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // 题库和程序都走网络优先，离线时回退缓存
  e.respondWith(
    // no-cache：每次都向服务器确认有没有新版本（GitHub Pages 默认让浏览器缓存 10 分钟）
    fetch(new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })).then(res => {
      if (res.redirected && e.request.mode === 'navigate') return Response.redirect(res.url, 302); // Safari 不接受重定向过的页面响应
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
