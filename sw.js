// AIレシート家計簿：オフラインでも画面が開くように、アプリ本体だけを保存する
// （AIへの通信やレシートの画像は保存しない。記録は端末のIndexedDBにある）
// 版42（値段調べで量と量あたりの値段を見比べられるように）
const CACHE = "kakeibo-v42";
const FILES = ["./", "index.html", "privacy.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"];
const WAIT_MS = 3000;
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // 新しい版を先に取りに行く。つながらない時や、返事が3秒より遅い時は、保存した版を先に出す
  // （取りに行くのは続けるので、次に開くときには新しくなる。電波が弱いときに、まっ白のまま待たせないため）
  let put = null;
  const net = fetch(e.request, { cache: "no-cache" }).then(r => {
    if (r.ok) { const copy = r.clone(); put = caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  });
  e.waitUntil(net.then(() => put).catch(() => {}));
  const saved = () => caches.match(e.request).then(r => r || (e.request.mode === "navigate" ? caches.match("index.html") : undefined));
  e.respondWith(new Promise((ok, ng) => {
    const timer = setTimeout(() => saved().then(r => { if (r) ok(r); }), WAIT_MS);
    net.then(r => { clearTimeout(timer); if (r.ok) ok(r); else saved().then(s => ok(s || r)); },
      err => { clearTimeout(timer); saved().then(s => s ? ok(s) : ng(err)); });
  }));
});
