/* 데이스냅 / DaySnap — service worker (offline app shell) · v16
 * v19: 사용자 순서 바꾸기(▲▼ — 뉴스 기사 · 세계 지수 · 내 관심종목, localStorage 저장) · '더 보기' 상세 화면 흰 바탕 테마(메인은 다크 유지) — 셸 캐시 갱신
 * v17: 익명 방문 통계(GoatCounter, 쿠키 없음) 스크립트 태그 추가 — 셸 캐시 갱신
 * v18: 생년월일 입력을 숫자 8자리(19701223) 직접 입력으로 통일(27개 언어 placeholder·오류 문구) — 셸 캐시 갱신
 * v16: 27개 언어(PT·AR·SW·AM·NL·IT·PL·UK·RO·CS·EL·SV 추가) · 72개 지역(아프리카 32·남미+멕시코 14·유럽 10 추가) · 브랜드명 통일(데이스냅/DaySnap)
 * v15: 15개 언어(ID·MS·TH·VI·MY·FIL 추가) · 기기 지역(국가) 자동 감지 — 시간대·통화·대표 지수·기본 도시·그 나라 뉴스 에디션.
 * v14: 진청(딥 네이비-틸) 프리미엄 다크 테마 복원(레이아웃·기능은 v13 그대로) · 새 v14 앱 아이콘(PWA 포함).
 * v13: 첫 화면에 4장 카드(날씨 → 운세 → 세계 지수 → 오늘의 뉴스)가 스크롤 없이 한눈에 · 카드 순서 키 v13과 v12 순서 마이그레이션.
 * v12: 라이트(밝은) 테마 전면 전환 · 슬림 헤더 + '모두 무료' 배지(9개 언어) · 뉴스 카드 확대 · 타로 일러스트 · 지수 미니 스파크라인.
 * v11: index.html에 공용 평가·의견 위젯(../feedback.js) 스크립트 태그 추가
 * v10: '오늘의 뉴스' 카드 + #view-news 화면 · data/news.json(GitHub Pages의 Google News RSS 헤드라인, 9개 언어)을
 *      SHELL에 넣어 오프라인 첫 실행에도 미리보기가 뜨게 함 · 9개 언어(KO·EN·ES·JA·ZH·FR·DE·RU·HI) · 기기 언어 자동 선택.
 * v9: 날씨 화면에 시간별·주간(오늘~7일) 강수 확률(%) 배지 + 히어로 오늘 최대 강수 확률 칩 (Open-Meteo precipitation_probability).
 * v8: data/history/{id}.json 일봉 히스토리는 SHELL에 넣지 않고(설치 용량 0) 아래 /data/ 런타임 캐시(네트워크 우선)로 받는다. */
var CACHE = 'morning-pulse-v19';
var SHELL = [
  './', './index.html', './privacy.html', './manifest.json',
  './css/style.css', './js/fortune.js', './js/fortune5.js', './js/i18n.js', './js/app.js',
  './data/indices.json', './data/stocks.json', './data/news.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/favicon.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // cache:'reload' bypasses the HTTP cache so a new version never installs stale files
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

  // Live data: network-first, no cache for weather API
  if (url.hostname === 'api.open-meteo.com') {
    e.respondWith(fetch(req).catch(function () { return new Response('{}', { status: 503, headers: { 'Content-Type': 'application/json' } }); }));
    return;
  }
  if (url.origin !== self.location.origin) return; // other APIs (Twelve Data, Finnhub) go straight to network

  // Snapshot data: network-first with cache fallback
  if (url.pathname.indexOf('/data/') !== -1) {
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () { return caches.match(req); }));
    return;
  }

  // App shell: cache-first, then network
  e.respondWith(caches.match(req).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    });
  }));
});
