/* 데이스냅 포털 시범판 (portal/) — service worker (0원 정적 호스팅·오프라인 셸) · v8 · 카드 순서: 검색→쇼핑→뉴스→날씨→운세→지수
 * v11: 익명 방문 통계(GoatCounter, 쿠키 없음) 스크립트 태그 추가 — 셸 캐시 갱신
 * v6: 검색·쇼핑 카드 입력창·버튼·인기 검색어 칩 테두리를 밝은 하늘색으로
 * v7: 세로 여백 균등 배분 — 상단 여백·카드 간격·안내문 위 여백을 같게 나누고, 안내문·평가 위젯은 화면 맨 밑까지
 * v8: 쇼핑 입력줄을 밝은 하늘색 2px 테두리 상자(.shop-box) 하나로 묶고 → 버튼을 그 안 오른쪽 끝에 넣음 + 인기 검색어를 ../data/shop_keywords.json(매일 05:30 갱신)에서 읽어 kr 칩에 반영
 * 뉴스·지수 JSON 은 ../today/data/ 의 공용 데이터를 그대로 읽는다(네트워크 우선 → 실패 시 캐시). */
var CACHE = 'today-portal-v11';
var SHELL = [
  './', './index.html', './manifest.json',
  './css/portal.css',
  './js/fortune.js', './js/fortune5.js', './js/i18n.js', './js/portal-i18n.js', './js/portal.js',
  './data/indices-extra.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/favicon.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  // 날씨 API(Open-Meteo): 네트워크 직행
  if (url.hostname === 'api.open-meteo.com') {
    e.respondWith(fetch(req).catch(function () { return new Response('{}', { status: 503, headers: { 'Content-Type': 'application/json' } }); }));
    return;
  }
  if (url.origin !== self.location.origin) return; // 다른 출처(검색·쇼핑 링크 등)는 관여하지 않음

  // 데이터(뉴스·지수 JSON — portal/data/ 와 today/data/ 둘 다): 네트워크 우선 → 캐시
  if (url.pathname.indexOf('/data/') !== -1) {
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () { return caches.match(req); }));
    return;
  }

  // 앱 셸: 캐시 우선 → 네트워크
  e.respondWith(caches.match(req).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    });
  }));
});
