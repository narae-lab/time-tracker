// 최소 service worker.
// 오프라인 캐싱은 하지 않는다(데이터가 Supabase에 있어 오프라인 동작이 불완전하므로).
// PWA 설치 요건 충족을 위한 fetch 핸들러만 둔다.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // 네트워크 우선(패스스루). 별도 캐싱 없음.
});
