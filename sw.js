// Service Worker：安裝後單機可離線；連線時永遠優先抓最新版（network-first）
// 所有網址都相對於 SW 所在位置，所以放在 GitHub Pages 的 /專案名稱/ 底下也能運作
const CACHE = 'uno-v4.9.0-r4';
const ROOT = self.registration.scope;
const abs = (p, base = ROOT) => new URL(p, base).href;
const STATIC = ['./', 'index.html', 'css/style.css', 'manifest.json', 'audio/我是.mp3', 'audio/我才是.mp3', 'audio/菜就多練.mp3', 'audio/柳琪.mp3', 'audio/總共八坪.mp3', 'assets/menu-bg.jpg', 'assets/nailong.jpg', 'assets/bg-sakura.jpg', 'assets/bg-ice.jpg', 'assets/bg-dragon.jpg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'].map((p) => abs(p));

// 從 main.js 開始沿著 import 自動找出所有模組，免去手動維護清單
async function crawl(url, seen, cache) {
  if (seen.has(url)) return;
  seen.add(url);
  const res = await fetch(url, { cache: 'reload' });
  if (!res.ok) return;
  await cache.put(url, res.clone());
  const text = await res.text();
  for (const m of text.matchAll(/from '(\.[^']+)'/g)) await crawl(abs(m[1], url), seen, cache);
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(STATIC);
    await crawl(abs('js/main.js'), new Set(), cache);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // PeerJS / 其他網域不攔截
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch {
      return (await cache.match(req)) || (req.mode === 'navigate' ? cache.match(abs('index.html')) : Response.error());
    }
  })());
});
