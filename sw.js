/* 체육 워크스페이스 서비스 워커: 설치형 앱 + 오프라인 열기
   - 같은 사이트 파일은 '인터넷 먼저, 안 되면 저장본'이라 업데이트가 바로 반영돼요.
   - 라이브러리(CDN)는 저장본을 먼저 쓰고 뒤에서 새로 받아요.
   - 로그인·데이터 저장(Firebase/Firestore) 통신은 건드리지 않아요. */
const CACHE = "pe-app-v1";
const LIB_HOSTS = ["cdnjs.cloudflare.com", "cdn.jsdelivr.net", "www.gstatic.com", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (!same && !LIB_HOSTS.includes(url.hostname)) return;
  if (url.hostname === "www.gstatic.com" && !url.pathname.startsWith("/firebasejs/")) return;

  if (same) {
    e.respondWith(fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((m) => m || (req.mode === "navigate" ? caches.match("./") || caches.match("index.html") : undefined))));
    return;
  }
  e.respondWith(caches.match(req).then((m) => {
    const net = fetch(req).then((res) => { if (res && (res.ok || res.type === "opaque")) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; }).catch(() => m);
    return m || net;
  }));
});
