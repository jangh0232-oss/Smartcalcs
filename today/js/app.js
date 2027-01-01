/* 오늘한눈 / DaySnap / HoyEnUno / 今日ひとめ / 今日一览 — app logic (vanilla JS, no external deps)
 * v2: "한눈에(Overview)" 3-card home + full-screen detail views (weather / fortune / indices)
 *     with hash routing (#weather, #fortune, #indices) so the browser back button works.
 * v3: larger type on the overview cards, equal-height 1:1:1 cards filling the first screen,
 *     and ▲ / ▼ reorder buttons per card (order persisted in localStorage).
 * v5: birth date (localStorage only, never sent) → 3-range fortune tabs (today / this year / lifetime)
 *     with auto zodiac · birth animal · natal five-element · life-path badges.
 * v6: single-stock search on the indices screen (data/stocks.json snapshot, 47 stocks, 4-language aliases),
 *     external live quote / chart links (TradingView · Yahoo Finance · Naver) for anything not in the list,
 *     and "my watchlist" (localStorage['morning_pulse_watchlist'], device only, empty by default, max 10).
 * v7: sticky stock bar at the top of the indices screen — market filter pills (all 47 · Korea 18 · US/Global 29)
 *     + a horizontally scrolling ticker strip of every stock (name/ticker · price · ▲/▼ change), and an
 *     "all stocks" card list below the indices (no search needed) with flag · name · ticker · exchange · price ·
 *     change · ref badge · time · [+ watchlist]/[remove] · chart link. Tapping a ticker chip scrolls to and
 *     highlights that stock's card in the list. */
(function () {
  'use strict';

  var F = window.MPFortune, F5 = window.MPFortune5, T = window.MPI18N;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var LANGS = ['ko', 'en', 'es', 'ja', 'zh'];
  var LOCALE = { ko: 'ko-KR', en: 'en-US', es: 'es-ES', ja: 'ja-JP', zh: 'zh-CN' };
  var HTML_LANG = { ko: 'ko', en: 'en', es: 'es', ja: 'ja', zh: 'zh-CN' };
  var DETAIL_ROUTES = ['weather', 'fortune', 'indices'];

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  var CITIES = [
    { id: 'goyang',    names: { ko: '고양 일산', en: 'Goyang Ilsan', es: 'Goyang Ilsan', ja: '高陽イルサン', zh: '高阳一山' }, lat: 37.6584, lon: 126.7700 },
    { id: 'seoul',     names: { ko: '서울', en: 'Seoul', es: 'Seúl', ja: 'ソウル', zh: '首尔' }, lat: 37.5665, lon: 126.9780 },
    { id: 'busan',     names: { ko: '부산', en: 'Busan', es: 'Busán', ja: '釜山', zh: '釜山' }, lat: 35.1796, lon: 129.0756 },
    { id: 'incheon',   names: { ko: '인천', en: 'Incheon', es: 'Incheon', ja: '仁川', zh: '仁川' }, lat: 37.4563, lon: 126.7052 },
    { id: 'daegu',     names: { ko: '대구', en: 'Daegu', es: 'Daegu', ja: '大邱', zh: '大邱' }, lat: 35.8714, lon: 128.6014 },
    { id: 'daejeon',   names: { ko: '대전', en: 'Daejeon', es: 'Daejeon', ja: '大田', zh: '大田' }, lat: 36.3504, lon: 127.3845 },
    { id: 'gwangju',   names: { ko: '광주', en: 'Gwangju', es: 'Gwangju', ja: '光州', zh: '光州' }, lat: 35.1595, lon: 126.8526 },
    { id: 'tokyo',     names: { ko: '도쿄', en: 'Tokyo', es: 'Tokio', ja: '東京', zh: '东京' }, lat: 35.6762, lon: 139.6503 },
    { id: 'newyork',   names: { ko: '뉴욕', en: 'New York', es: 'Nueva York', ja: 'ニューヨーク', zh: '纽约' }, lat: 40.7128, lon: -74.0060 },
    { id: 'losangeles', names: { ko: '로스앤젤레스', en: 'Los Angeles', es: 'Los Ángeles', ja: 'ロサンゼルス', zh: '洛杉矶' }, lat: 34.0522, lon: -118.2437 },
    { id: 'london',    names: { ko: '런던', en: 'London', es: 'Londres', ja: 'ロンドン', zh: '伦敦' }, lat: 51.5072, lon: -0.1276 },
    { id: 'paris',     names: { ko: '파리', en: 'Paris', es: 'París', ja: 'パリ', zh: '巴黎' }, lat: 48.8566, lon: 2.3522 },
    { id: 'beijing',   names: { ko: '베이징', en: 'Beijing', es: 'Pekín', ja: '北京', zh: '北京' }, lat: 39.9042, lon: 116.4074 },
    { id: 'hongkong',  names: { ko: '홍콩', en: 'Hong Kong', es: 'Hong Kong', ja: '香港', zh: '香港' }, lat: 22.3193, lon: 114.1694 },
    { id: 'singapore', names: { ko: '싱가포르', en: 'Singapore', es: 'Singapur', ja: 'シンガポール', zh: '新加坡' }, lat: 1.3521, lon: 103.8198 },
    { id: 'sydney',    names: { ko: '시드니', en: 'Sydney', es: 'Sídney', ja: 'シドニー', zh: '悉尼' }, lat: -33.8688, lon: 151.2093 }
  ];

  var CITY_LABEL = {
    KOSPI: { ko: '서울', en: 'Seoul', es: 'Seúl', ja: 'ソウル', zh: '首尔' },
    KOSDAQ: { ko: '서울', en: 'Seoul', es: 'Seúl', ja: 'ソウル', zh: '首尔' },
    SP500: { ko: '뉴욕', en: 'New York', es: 'Nueva York', ja: 'ニューヨーク', zh: '纽约' },
    NASDAQ: { ko: '뉴욕', en: 'New York', es: 'Nueva York', ja: 'ニューヨーク', zh: '纽约' },
    NIKKEI: { ko: '도쿄', en: 'Tokyo', es: 'Tokio', ja: '東京', zh: '东京' },
    HANGSENG: { ko: '홍콩', en: 'Hong Kong', es: 'Hong Kong', ja: '香港', zh: '香港' },
    DAX: { ko: '프랑크푸르트', en: 'Frankfurt', es: 'Fráncfort', ja: 'フランクフルト', zh: '法兰克福' }
  };

  var INDEX_NAME = {
    KOSPI: { ko: '코스피', en: 'KOSPI', es: 'KOSPI', ja: 'KOSPI', zh: 'KOSPI' },
    KOSDAQ: { ko: '코스닥', en: 'KOSDAQ', es: 'KOSDAQ', ja: 'KOSDAQ', zh: 'KOSDAQ' },
    SP500: { ko: 'S&P 500', en: 'S&P 500', es: 'S&P 500', ja: 'S&P 500', zh: '标普500' },
    NASDAQ: { ko: '나스닥', en: 'NASDAQ', es: 'NASDAQ', ja: 'ナスダック', zh: '纳斯达克' },
    NIKKEI: { ko: '닛케이 225', en: 'Nikkei 225', es: 'Nikkei 225', ja: '日経225', zh: '日经225' },
    HANGSENG: { ko: '항셍', en: 'Hang Seng', es: 'Hang Seng', ja: 'ハンセン', zh: '恒生指数' },
    DAX: { ko: 'DAX', en: 'DAX', es: 'DAX', ja: 'DAX', zh: 'DAX' }
  };

  // Overview card shows these four headline indices (in this order).
  var OV_INDEX_KEYS = ['KOSPI', 'SP500', 'NASDAQ', 'NIKKEI'];

  var LIVE_SYMBOLS = {
    twelvedata: {
      KOSPI: ['KS11', 'KOSPI'], KOSDAQ: ['KQ11', 'KOSDAQ'], SP500: ['SPX', 'GSPC'],
      NASDAQ: ['IXIC', 'NASDAQ'], NIKKEI: ['N225', 'NI225'], HANGSENG: ['HSI'], DAX: ['DAX', 'GDAXI']
    },
    finnhub: {
      KOSPI: ['^KS11'], KOSDAQ: ['^KQ11'], SP500: ['^GSPC'], NASDAQ: ['^IXIC'],
      NIKKEI: ['^N225'], HANGSENG: ['^HSI'], DAX: ['^GDAXI']
    }
  };

  var BD_KEY = 'morning_pulse_birthdate';
  function readBirthdate() {
    try {
      var v = localStorage.getItem(BD_KEY);
      if (v && F5 && F5.parseBirth(v)) return v;
    } catch (e) {}
    return null;
  }
  function writeBirthdate(v) {
    try { if (v) localStorage.setItem(BD_KEY, v); else localStorage.removeItem(BD_KEY); } catch (e) {}
  }

  var storedLang = LS.get('mp_lang', 'ko');
  var S = {
    lang: LANGS.indexOf(storedLang) >= 0 ? storedLang : 'ko',
    route: 'overview',
    cityId: LS.get('mp_city', 'goyang'),
    customLoc: LS.get('mp_geo', null),
    kind: LS.get('mp_fkind', 'zodiac') === 'animal' ? 'animal' : 'zodiac',
    fid: LS.get('mp_fid', { zodiac: 'capricorn', animal: 'dog' }),
    weather: null, weatherAt: 0, fromCache: false, weatherKey: '', weatherErr: false,
    snapshot: null, snapshotErr: false,
    live: [], liveMode: 'snapshot', liveCfg: LS.get('mp_live', { provider: 'twelvedata', key: '' }) || { provider: 'twelvedata', key: '' },
    liveStatus: '', liveStatusErr: false, liveAt: 0,
    span: 'day', birthdate: null, profile: null, manualFid: null, manualKind: null,
    // v6: single-stock search + watchlist
    stocks: null, stocksErr: false, stockQuery: '', watch: [], stockLive: {}, stockLiveDone: {}, stockLiveMsg: '', stockLiveErr: false, watchMsg: '', watchMsgErr: false, stockLiveBusy: false, stockLiveAgain: false,
    // v7: 시장 필터 ('all' | 'kr' | 'us') — 상단 종목 바·전체 종목 목록에 함께 적용
    stockFilter: 'all'
  };
  if (!S.stockLiveDone) S.stockLiveDone = {};
  if (!S.fid || typeof S.fid !== 'object') S.fid = { zodiac: 'capricorn', animal: 'dog' };
  // v6: 내 관심종목 (기기 localStorage에만 저장 · 서버 전송 없음 · 기본 비어 있음)
  S.watch = (function () {
    var arr = LS.get('morning_pulse_watchlist', []);
    if (!Array.isArray(arr)) return [];
    var out = [], seen = {};
    arr.forEach(function (x) { if (typeof x === 'string' && x && !seen[x]) { seen[x] = true; out.push(x); } });
    return out.slice(0, 10);
  })();

  // v5: 생년월일(localStorage에만 저장, 서버 전송 없음) → 별자리·띠·오행·라이프패스
  S.birthdate = readBirthdate();
  S.profile = S.birthdate ? F5.profileOf(S.birthdate) : null;
  if (S.profile) {
    S.manualFid = { zodiac: S.fid.zodiac, animal: S.fid.animal };
    S.manualKind = S.kind;
    S.fid.zodiac = S.profile.zodiac;
    S.fid.animal = S.profile.animal;
    S.kind = 'zodiac';
  }

  // ───────────────────────── overview card order (v3) ─────────────────────────
  var CARD_KEYS = ['weather', 'fortune', 'indices'];
  var CARD_IDS = { weather: 'ovCardWeather', fortune: 'ovCardFortune', indices: 'ovCardIndices' };
  var CARD_CONTENT_IDS = { weather: 'ovWeather', fortune: 'ovFortune', indices: 'ovIndices' };
  var CARD_OPEN_IDS = { weather: 'ovOpenWeather', fortune: 'ovOpenFortune', indices: 'ovOpenIndices' };
  var CARD_TITLE_KEYS = { weather: 'ovWeatherLabel', fortune: 'fortuneTitle', indices: 'ovIndicesLabel' };
  var CARD_ORDER_KEY = 'morning_pulse_card_order';

  function normalizeOrder(o) {
    if (!Array.isArray(o) || o.length !== CARD_KEYS.length) return CARD_KEYS.slice();
    var seen = {};
    for (var i = 0; i < o.length; i++) {
      if (CARD_KEYS.indexOf(o[i]) < 0 || seen[o[i]]) return CARD_KEYS.slice();
      seen[o[i]] = true;
    }
    return o.slice();
  }
  S.order = normalizeOrder(LS.get(CARD_ORDER_KEY, CARD_KEYS));

  // ───────────────────────── i18n helpers ─────────────────────────
  function t(k, vars) {
    var v = (T[S.lang] && T[S.lang][k] !== undefined) ? T[S.lang][k] : (T.ko[k] !== undefined ? T.ko[k] : k);
    if (typeof v !== 'string') return v;
    if (vars) { Object.keys(vars).forEach(function (a) { v = v.replace(new RegExp('\\{' + a + '\\}', 'g'), vars[a]); }); }
    return v;
  }
  function nm(obj) { return obj ? (obj[S.lang] || obj.ko || obj.en || '') : ''; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  function applyI18n() {
    document.documentElement.lang = HTML_LANG[S.lang];
    document.title = t('pageTitle');
    $$('[data-i18n]').forEach(function (el) {
      var v = T[S.lang][el.getAttribute('data-i18n')];
      if (typeof v === 'string') el.textContent = v;
    });
    $$('[data-i18n-aria]').forEach(function (el) {
      var v = T[S.lang][el.getAttribute('data-i18n-aria')];
      if (typeof v === 'string') el.setAttribute('aria-label', v);
    });
    $$('[data-i18n-title]').forEach(function (el) {
      var v = T[S.lang][el.getAttribute('data-i18n-title')];
      if (typeof v === 'string') el.setAttribute('title', v);
    });
    // v6: 검색창 placeholder
    $$('[data-i18n-ph]').forEach(function (el) {
      var v = T[S.lang][el.getAttribute('data-i18n-ph')];
      if (typeof v === 'string') el.setAttribute('placeholder', v);
    });
    refreshMoveButtons();
    $('#appName').textContent = t('appName');
    $('#tagline').textContent = t('tagline');
    $('#adSlotText').textContent = t('adSlot');
    $('#langBtn').textContent = S.lang.toUpperCase() + ' ▾';
    $$('#langMenu [data-lang]').forEach(function (b) {
      var on = b.getAttribute('data-lang') === S.lang;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('#view-overview').setAttribute('aria-label', t('tabOverview'));
    renderHeaderDate();
    buildCitySelect();
    applyFortuneStaticLabels();
  }

  // v5: 탭 라벨의 연도({y})와 날짜 입력 max를 해마다 맞춤
  function applyFortuneStaticLabels() {
    var y = new Date().getFullYear();
    var sy = $('#spanYearBtn'); if (sy) sy.textContent = t('spanYear', { y: y });
    var inp = $('#bdInput'); if (inp) inp.setAttribute('max', F.dateKeyOf(new Date()));
  }

  function renderHeaderDate() {
    var d = new Date(), loc = LOCALE[S.lang];
    var y = d.getFullYear();
    var wd = new Intl.DateTimeFormat(loc, { weekday: 'short' }).format(d);
    var text;
    if (S.lang === 'ko') text = y + '.' + (d.getMonth() + 1) + '.' + d.getDate() + ' (' + wd + ')';
    else if (S.lang === 'en') text = new Intl.DateTimeFormat(loc, { month: 'short', day: 'numeric', year: 'numeric' }).format(d);
    else if (S.lang === 'es') text = d.getDate() + ' ' + new Intl.DateTimeFormat(loc, { month: 'short' }).format(d).replace('.', '') + ' ' + y + ' (' + wd + ')';
    else text = y + '.' + (d.getMonth() + 1) + '.' + d.getDate() + ' (' + wd + ')';
    $('#todayLabel').textContent = text;
  }

  // ───────────────────────── routing (hash: #weather / #fortune / #indices) ─────────────────────────
  function cleanRoute(r) {
    r = String(r || '').replace(/^#\/?/, '').split('?')[0].toLowerCase();
    return DETAIL_ROUTES.indexOf(r) >= 0 ? r : 'overview';
  }
  function hashFor(route) { return route === 'overview' ? '' : '#' + route; }

  function applyRoute(route, silent) {
    route = cleanRoute(route);
    var prev = S.route;
    var changed = prev !== route;
    S.route = route;
    $$('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + route); });
    $$('.tab-btn').forEach(function (b) {
      var on = b.getAttribute('data-tab') === route;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    document.body.setAttribute('data-route', route);
    if (route === 'fortune') requestAnimationFrame(centerActiveChip);
    if (route === 'overview') fitOvCards();
    if (route === 'indices') requestAnimationFrame(measureChrome);
    if (changed) {
      window.scrollTo(0, 0);
      if (!silent) {
        // Native ad hook (Android): a section (detail) was opened from the overview.
        if (route !== 'overview') {
          try { if (window.AndroidBridge && AndroidBridge.onTabChanged) AndroidBridge.onTabChanged(route); } catch (e) {}
        }
        if (route === 'weather' && S.weather && Date.now() - S.weatherAt > 10 * 60 * 1000) loadWeather();
      }
    }
  }

  function go(route) {
    route = cleanRoute(route);
    if (S.route === route) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    var url = location.pathname + location.search + hashFor(route);
    try { history.pushState({ route: route }, '', url); } catch (e) { location.hash = hashFor(route); }
    applyRoute(route, false);
  }

  function initialRoute() {
    var h = cleanRoute(location.hash);
    if (h !== 'overview') return h;
    var qt = '';
    try { qt = (new URLSearchParams(location.search).get('tab') || '').toLowerCase(); } catch (e) {}
    if (DETAIL_ROUTES.indexOf(qt) >= 0) return qt; // legacy ./?tab=weather links (old PWA shortcuts)
    return 'overview';
  }

  // ───────────────────────── weather ─────────────────────────
  function currentCity() {
    if (S.customLoc && typeof S.customLoc.lat === 'number') {
      return { id: 'geo', names: { ko: t('myLocation'), en: t('myLocation'), es: t('myLocation'), ja: t('myLocation'), zh: t('myLocation') }, lat: S.customLoc.lat, lon: S.customLoc.lon };
    }
    for (var i = 0; i < CITIES.length; i++) if (CITIES[i].id === S.cityId) return CITIES[i];
    return CITIES[0];
  }

  function buildCitySelect() {
    var sel = $('#citySelect'); if (!sel) return;
    var cur = (S.customLoc) ? 'geo' : S.cityId;
    var html = '';
    if (S.customLoc) html += '<option value="geo">◎ ' + esc(t('myLocation')) + '</option>';
    CITIES.forEach(function (c) { html += '<option value="' + c.id + '">' + esc(nm(c.names)) + '</option>'; });
    sel.innerHTML = html;
    sel.value = cur;
    if (sel.selectedIndex < 0) sel.value = 'goyang';
  }

  function wmoEmoji(code, isDay) {
    if (code === 0) return isDay ? '☀️' : '🌙';
    if (code === 1) return isDay ? '🌤️' : '🌙';
    if (code === 2) return '⛅';
    if (code === 3) return '☁️';
    if (code === 45 || code === 48) return '🌫️';
    if (code >= 51 && code <= 57) return '🌦️';
    if (code >= 61 && code <= 67) return '🌧️';
    if (code >= 71 && code <= 77) return '❄️';
    if (code >= 80 && code <= 82) return '🌦️';
    if (code === 85 || code === 86) return '🌨️';
    if (code >= 95) return '⛈️';
    return '🌡️';
  }
  function wmoText(code) {
    var m = T[S.lang].wmo || T.ko.wmo;
    return m[code] !== undefined ? m[code] : (T.ko.wmo[code] !== undefined ? T.ko.wmo[code] : '—');
  }

  async function loadWeather() {
    var c = currentCity();
    S.weatherKey = c.id + '|' + c.lat + '|' + c.lon;
    if (!S.weather) {
      $('#weatherBody').innerHTML = '<div class="skeleton">' + esc(t('loading')) + '</div>';
      renderOvWeather();
    }
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + c.lat + '&longitude=' + c.lon +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day' +
      '&hourly=temperature_2m,weather_code,precipitation_probability' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset' +
      '&forecast_days=7&timezone=auto&wind_speed_unit=ms';
    $('#refreshWeather').disabled = true;
    try {
      var res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var data = await res.json();
      if (!data.current || !data.daily || !data.hourly) throw new Error('bad payload');
      S.weather = data; S.weatherAt = Date.now(); S.fromCache = false; S.weatherErr = false;
      LS.set('mp_wx_cache', { key: S.weatherKey, at: S.weatherAt, data: data });
      renderWeather();
    } catch (e) {
      var cache = LS.get('mp_wx_cache', null);
      if (cache && cache.key === S.weatherKey && cache.data) {
        S.weather = cache.data; S.weatherAt = cache.at; S.fromCache = true; S.weatherErr = false; renderWeather();
      } else {
        S.weather = null; S.weatherAt = 0; S.weatherErr = true; renderWeatherError();
      }
    }
    $('#refreshWeather').disabled = false;
  }

  function renderWeatherError() {
    $('#weatherUpdated').textContent = '';
    $('#weatherBody').innerHTML = '<div class="error-box">' + esc(t('weatherError')) +
      '<br><button class="btn small" type="button" data-action="retry-weather">' + esc(t('retry')) + '</button></div>';
    renderOvWeather();
  }

  function hhmm(ms) {
    var d = new Date(ms);
    return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
  }

  function renderWeather() {
    var d = S.weather; if (!d) return;
    var c = currentCity();
    var cur = d.current, code = cur.weather_code, isDay = cur.is_day !== 0;
    var hourKey = (cur.time || '').slice(0, 13);
    var hTimes = d.hourly.time || [], hTemps = d.hourly.temperature_2m || [], hCodes = d.hourly.weather_code || [], hPop = d.hourly.precipitation_probability || [];
    var startIdx = 0;
    for (var i = 0; i < hTimes.length; i++) { if (hTimes[i].slice(0, 13) === hourKey) { startIdx = i; break; } }
    var popNow = (hPop[startIdx] !== undefined && hPop[startIdx] !== null) ? Math.round(hPop[startIdx]) : null;
    var hs = t('hourSuffix');

    var hourlyHtml = '';
    for (var h = startIdx; h < Math.min(startIdx + 12, hTimes.length); h++) {
      var hh = hTimes[h].slice(11, 13);
      var lbl = h === startIdx ? t('now') : (hs ? hh + hs : hh + ':00');
      var pv = (hPop[h] !== undefined && hPop[h] !== null) ? Math.round(hPop[h]) : 0;
      hourlyHtml += '<div class="hour-item' + (h === startIdx ? ' now' : '') + '">' +
        '<div class="h">' + esc(lbl) + '</div>' +
        '<div class="e">' + wmoEmoji(hCodes[h], h !== startIdx ? true : isDay) + '</div>' +
        '<div class="t">' + Math.round(hTemps[h]) + '°</div>' +
        '<div class="p">' + (pv >= 10 ? pv + '%' : '') + '</div></div>';
    }

    var dTimes = d.daily.time || [], dCodes = d.daily.weather_code || [], dMax = d.daily.temperature_2m_max || [], dMin = d.daily.temperature_2m_min || [], dPop = d.daily.precipitation_probability_max || [];
    var wMin = Math.min.apply(null, dMin.filter(function (x) { return x !== null; }));
    var wMax = Math.max.apply(null, dMax.filter(function (x) { return x !== null; }));
    var wdFmt = new Intl.DateTimeFormat(LOCALE[S.lang], { weekday: 'short' });
    var dailyHtml = '';
    for (var k = 0; k < dTimes.length; k++) {
      var parts = dTimes[k].split('-');
      var wd = wdFmt.format(new Date(+parts[0], +parts[1] - 1, +parts[2]));
      var dlbl = k === 0 ? t('today') : (k === 1 ? t('tomorrow') : wd);
      var span = (wMax - wMin) || 1;
      var left = ((dMin[k] - wMin) / span) * 100, width = Math.max(((dMax[k] - dMin[k]) / span) * 100, 6);
      var dp = dPop[k] !== null && dPop[k] !== undefined ? Math.round(dPop[k]) : null;
      dailyHtml += '<div class="day-row' + (k === 0 ? ' today' : '') + '">' +
        '<span class="d">' + esc(dlbl) + '</span>' +
        '<span class="e">' + wmoEmoji(dCodes[k], true) + '</span>' +
        '<span class="p">' + (dp !== null && dp >= 10 ? dp + '%' : '') + '</span>' +
        '<span class="range-bar"><i style="left:' + left.toFixed(1) + '%;width:' + width.toFixed(1) + '%"></i></span>' +
        '<span class="t">' + Math.round(dMax[k]) + '° <span class="lo">' + Math.round(dMin[k]) + '°</span></span></div>';
    }

    var place = nm(c.names);
    var heroHtml =
      '<div class="wx-hero">' +
        '<div>' +
          '<div class="wx-place">' + esc(place) + '</div>' +
          '<div class="wx-temp-row"><span class="wx-temp">' + Math.round(cur.temperature_2m) + '°</span><span class="wx-unit">C</span></div>' +
          '<div class="wx-desc">' + esc(wmoText(code)) + '</div>' +
          '<div class="wx-feels">' + esc(t('feels')) + ' ' + Math.round(cur.apparent_temperature) + '°</div>' +
        '</div>' +
        '<div class="wx-emoji" aria-hidden="true">' + wmoEmoji(code, isDay) + '</div>' +
      '</div>';
    var statsHtml =
      '<div class="stats">' +
        '<div class="stat"><div class="k">' + esc(t('rainNow')) + '</div><div class="v">' + (popNow === null ? '—' : popNow + '%') + '</div></div>' +
        '<div class="stat"><div class="k">' + esc(t('humidity')) + '</div><div class="v">' + Math.round(cur.relative_humidity_2m) + '%</div></div>' +
        '<div class="stat"><div class="k">' + esc(t('wind')) + '</div><div class="v">' + (Math.round(cur.wind_speed_10m * 10) / 10) + ' m/s</div></div>' +
      '</div>';
    var hourlyBlock = '<div class="sub-title">' + esc(t('hourly')) + '</div><div class="hourly">' + hourlyHtml + '</div>';
    var dailyBlock = '<div class="sub-title">' + esc(t('daily')) + '</div><div class="daily">' + dailyHtml + '</div>' +
      (S.fromCache ? '<p class="cached-note">' + esc(t('cachedNote', { time: hhmm(S.weatherAt) })) + '</p>' : '');

    var html =
      '<div class="detail-cols">' +
        '<div class="dcol stack">' + heroHtml + statsHtml + '</div>' +
        '<div class="dcol stack">' + hourlyBlock + dailyBlock + '</div>' +
      '</div>';

    $('#weatherBody').innerHTML = html;
    $('#weatherUpdated').textContent = t('updated') + ' ' + hhmm(S.weatherAt);
    renderOvWeather();
  }

  // ───────────────────────── fortune ─────────────────────────
  function fortuneItems() { return S.kind === 'zodiac' ? F.ZODIACS : F.ANIMALS; }
  function fortuneItem() {
    var list = fortuneItems();
    for (var i = 0; i < list.length; i++) if (list[i].id === S.fid[S.kind]) return list[i];
    return list[0];
  }

  function centerActiveChip() {
    var box = $('#fortuneChips');
    if (!box || !box.clientWidth) return;
    if (box.scrollWidth <= box.clientWidth + 1) return;
    var act = box.querySelector('.chip.active');
    if (act) box.scrollLeft = Math.max(0, act.offsetLeft - box.clientWidth / 2 + act.clientWidth / 2);
  }

  function renderFortuneChips() {
    var html = '';
    fortuneItems().forEach(function (it) {
      html += '<button class="chip' + (it.id === S.fid[S.kind] ? ' active' : '') + '" type="button" role="option" aria-selected="' + (it.id === S.fid[S.kind]) + '" data-kind="' + S.kind + '" data-id="' + it.id + '">' +
        '<span class="ce">' + it.emoji + '</span><span>' + esc(nm(it.name)) + '</span></button>';
    });
    var box = $('#fortuneChips');
    box.innerHTML = html;
    centerActiveChip();
  }

  // ───────────────────────── v5: birth date helpers ─────────────────────────
  function zodiacObj(id) {
    for (var i = 0; i < F.ZODIACS.length; i++) if (F.ZODIACS[i].id === id) return F.ZODIACS[i];
    return F.ZODIACS[9];
  }
  function animalObj(id) {
    for (var i = 0; i < F.ANIMALS.length; i++) if (F.ANIMALS[i].id === id) return F.ANIMALS[i];
    return F.ANIMALS[10];
  }
  function animalLabel(id) { return nm(animalObj(id).name) + (t('animalSuffix') || ''); }
  function elementName(el) { return (F5.ELEMENT_NAME[el] && (F5.ELEMENT_NAME[el][S.lang] || F5.ELEMENT_NAME[el].en)) || el; }
  function yinYangName(yy) { return (F5.YINYANG[yy] && (F5.YINYANG[yy][S.lang] || F5.YINYANG[yy].en)) || yy; }

  function currentFortuneItem() { return S.profile ? zodiacObj(S.profile.zodiac) : fortuneItem(); }
  function currentFortuneKind() { return S.profile ? 'zodiac' : S.kind; }
  function dailyResult(item) {
    var dateKey = F.dateKeyOf(new Date());
    if (S.profile) return F.compute(dateKey, 'zodiac', S.profile.zodiac, S.birthdate);
    return F.compute(dateKey, S.kind, item.id);
  }

  function syncKindSeg() {
    $$('#fortuneKindSeg .seg-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-kind') === S.kind); });
  }

  function renderBirthProfile() {
    var box = $('#bdProfile'); if (!box) return;
    if (S.profile) {
      var p = S.profile, z = zodiacObj(p.zodiac), a = animalObj(p.animal);
      var lpKey = F5.lifepathText(p.lifePath);
      box.innerHTML =
        '<div class="bd-chips">' +
          '<span class="bd-chip zod"><span class="bce" aria-hidden="true">' + z.emoji + '</span>' + esc(nm(z.name)) + '</span>' +
          '<span class="bd-chip ani"><span class="bce" aria-hidden="true">' + a.emoji + '</span>' + esc(animalLabel(p.animal)) + '</span>' +
          '<span class="bd-chip el el-' + p.element + '">' + esc(elementName(p.element)) + ' · ' + esc(yinYangName(p.yinYang)) + '</span>' +
          '<span class="bd-chip lp">' + esc(t('lifePathLabel')) + ' ' + p.lifePath + '</span>' +
        '</div>' +
        '<div class="bd-sub">' + esc(S.lang === 'ko' ? p.ganjiKo + '년' : p.ganjiHanja) + (lpKey ? ' · ' + esc(nm(lpKey)) : '') + '</div>';
    } else {
      box.innerHTML = '<p class="bd-empty">' + esc(t('bdEmpty')) + '</p>';
    }
    var pick = $('#fortunePick'); if (pick) pick.hidden = !!S.profile;
    var inp = $('#bdInput'); if (inp && document.activeElement !== inp) inp.value = S.birthdate || '';
  }

  function applyBirthdate(v) {
    var p = F5.profileOf(v);
    if (!p) return false;
    if (!S.manualFid) { S.manualFid = { zodiac: S.fid.zodiac, animal: S.fid.animal }; S.manualKind = S.kind; }
    S.birthdate = v; S.profile = p;
    writeBirthdate(v);
    S.fid.zodiac = p.zodiac; S.fid.animal = p.animal; S.kind = 'zodiac';
    LS.set('mp_fid', S.fid); LS.set('mp_fkind', 'zodiac');
    syncKindSeg();
    renderFortuneChips();
    renderFortune();
    return true;
  }

  function clearBirthdate() {
    S.birthdate = null; S.profile = null;
    writeBirthdate(null);
    if (S.manualFid) { S.fid.zodiac = S.manualFid.zodiac; S.fid.animal = S.manualFid.animal; }
    if (S.manualKind) S.kind = S.manualKind;
    S.manualFid = null; S.manualKind = null;
    LS.set('mp_fid', S.fid); LS.set('mp_fkind', S.kind);
    var inp = $('#bdInput'); if (inp) inp.value = '';
    syncKindSeg();
    renderFortuneChips();
    renderFortune();
  }

  function renderFortune() {
    renderBirthProfile();
    var span = S.span || 'day';
    $$('#fortuneSpanSeg .span-tab').forEach(function (b) {
      var on = b.getAttribute('data-span') === span;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (span === 'year') renderFortuneYear();
    else if (span === 'life') renderFortuneLife();
    else renderFortuneDay();
    var pillFmt = new Intl.DateTimeFormat(LOCALE[S.lang], { month: 'short', day: 'numeric' });
    $('#fortuneDatePill').textContent = pillFmt.format(new Date());
    renderOvFortune();
    syncNativeFortune();
    requestAnimationFrame(centerActiveChip);
  }

  function fxLinesHtml(items) {
    return '<div class="fx-lines">' + items.map(function (x) {
      return '<div class="fx-line-item ' + x.k + '"><div class="lk">' + esc(x.label) + '</div><div class="lv">' + esc(x.text) + '</div></div>';
    }).join('') + '</div>';
  }

  function scoreRowsHtml(items) {
    return items.map(function (x) {
      return '<div class="score-row"><span class="k">' + esc(x.k) + '</span><span class="bar"><i style="width:' + x.v + '%"></i></span><span class="v">' + x.v + '</span></div>';
    }).join('');
  }

  // v5: 오늘 — 생년월일이 있으면 생년월일+날짜 시드로 개인화
  function renderFortuneDay() {
    var item = currentFortuneItem();
    var kind = currentFortuneKind();
    var dateKey = F.dateKeyOf(new Date());
    var r = dailyResult(item);
    var g = F.grade(r.total);
    var info = kind === 'zodiac' ? F.ZODIAC_INFO[item.id] : F.ANIMAL_INFO[item.id];
    var trait = kind === 'zodiac' ? F.ZODIAC_TRAIT[item.id] : null;

    var rows = scoreRowsHtml([
      { k: t('money'), v: r.money }, { k: t('love'), v: r.love }, { k: t('health'), v: r.health }
    ]);

    var subParts = [nm(item.name)];
    if (S.profile) subParts.push(animalLabel(S.profile.animal));
    if (trait) subParts.push(t('keyword') + ' ' + nm(trait));
    subParts.push(dateKey);
    var sub = subParts.join(' · ');

    var fxCardHtml =
      '<div class="fx-card">' +
        scoreBadge(r.total, 'fx-score', 'fxGrad') +
        '<div class="fx-main">' +
          '<div class="fx-sign">' + item.emoji + ' ' + esc(nm(item.name)) + '<span class="ovc-grade">' + esc(nm(g.label)) + '</span></div>' +
          '<div class="fx-headline">' + esc(nm(info)) + '</div>' +
          '<div class="fx-sub">' + esc(sub) + '</div>' +
        '</div>' +
      '</div>';

    var linesHtml = fxLinesHtml(['total', 'money', 'love', 'health'].map(function (k) {
      return { k: k, label: t(k), text: nm(r.lines[k]) };
    }));

    var luckyHtml =
      '<div class="lucky">' +
        '<div class="lucky-item"><span class="lucky-swatch" style="background:' + r.luckyColor.hex + '"></span><div><div class="lk">' + esc(t('luckyColor')) + '</div><div class="lv">' + esc(nm(r.luckyColor.name)) + '</div></div></div>' +
        '<div class="lucky-item"><span class="lucky-num">' + r.luckyNumber + '</span><div><div class="lk">' + esc(t('luckyNumber')) + '</div><div class="lv">' + r.luckyNumber + '</div></div></div>' +
      '</div>';

    $('#fortuneBody').innerHTML =
      '<div class="detail-cols">' +
        '<div class="dcol stack">' + fxCardHtml + linesHtml + '</div>' +
        '<div class="dcol stack"><div class="scores">' + rows + '</div>' + luckyHtml + '</div>' +
      '</div>';
  }

  // v5: 올해 — 연간 점수 + 올해의 한 줄 + 총운·재물/사업·관계/애정·건강 + 상반기/하반기
  function renderFortuneYear() {
    var year = new Date().getFullYear();
    var item = currentFortuneItem();
    var salt = S.profile ? (S.birthdate + '|' + S.profile.zodiac + '|' + S.profile.animal) : (S.kind + ':' + item.id);
    var r = F5.computeYear(year, salt);
    var g = F.grade(r.total);
    var yrLabel = F5.yearLabel(year, S.lang);

    var rows = scoreRowsHtml([
      { k: t('yearWealth'), v: r.wealth }, { k: t('yearBond'), v: r.bond }, { k: t('health'), v: r.health }
    ]);

    var subParts = [item.emoji + ' ' + nm(item.name)];
    if (S.profile) subParts.push(animalLabel(S.profile.animal));
    subParts.push(String(year));

    var fxCardHtml =
      '<div class="fx-card yr-card">' +
        scoreBadge(r.total, 'fx-score', 'fxGrad', t('scoreYear')) +
        '<div class="fx-main">' +
          '<div class="fx-sign">' + esc(yrLabel) + '<span class="ovc-grade">' + esc(nm(g.label)) + '</span></div>' +
          '<div class="fx-headline">' + esc(nm(r.core)) + '</div>' +
          '<div class="fx-sub">' + esc(subParts.join(' · ')) + '</div>' +
        '</div>' +
      '</div>';

    var linesHtml = fxLinesHtml([
      { k: 'total', label: t('total'), text: nm(r.totalLine) },
      { k: 'money', label: t('yearWealth'), text: nm(r.wealthLine) },
      { k: 'love', label: t('yearBond'), text: nm(r.bondLine) },
      { k: 'health', label: t('health'), text: nm(r.healthLine) }
    ]);

    var halvesHtml =
      '<div class="fx-halves">' +
        '<div class="fx-half h1"><div class="lk">' + esc(t('half1')) + '</div><div class="lv">' + esc(nm(r.h1)) + '</div></div>' +
        '<div class="fx-half h2"><div class="lk">' + esc(t('half2')) + '</div><div class="lv">' + esc(nm(r.h2)) + '</div></div>' +
      '</div>';

    $('#fortuneBody').innerHTML =
      '<div class="detail-cols">' +
        '<div class="dcol stack">' + fxCardHtml + linesHtml + '</div>' +
        '<div class="dcol stack"><div class="scores">' + rows + '</div>' + halvesHtml + '</div>' +
      '</div>';
  }

  // v5: 평생 — 타고난 오행·기질 + 재물 그릇 + 인연/가정 + 건강 체질 + 초년·중년·말년
  function renderFortuneLife() {
    var fallbackAnimal = S.profile ? S.profile.animal : S.fid.animal;
    var lp = F5.lifeProfile(S.profile, fallbackAnimal);
    var tx = F5.lifeTexts(lp);
    var el = lp.element;
    var lpKey = lp.lifePath ? F5.lifepathText(lp.lifePath) : null;
    var subParts = [];
    if (lp.hasBirth) {
      subParts.push(S.lang === 'ko' ? lp.ganjiKo + '년' : lp.ganjiHanja);
      subParts.push(t('lifePathLabel') + ' ' + lp.lifePath + (lpKey ? ' — ' + nm(lpKey) : ''));
    }
    var a = animalObj(lp.animal);
    subParts.push(a.emoji + ' ' + animalLabel(lp.animal));

    var fxCardHtml =
      '<div class="fx-card lf-card">' +
        '<span class="lf-seal el-' + el + '" aria-hidden="true">' + F5.ELEMENT_HANJA[el] + '</span>' +
        '<div class="fx-main">' +
          '<div class="fx-sign"><span class="lf-el el-' + el + '">' + esc(elementName(el)) + '</span>' +
            (lp.yinYang ? '<span class="ovc-grade yy">' + esc(yinYangName(lp.yinYang)) + '</span>' : '') + '</div>' +
          '<div class="fx-headline">' + esc(nm(tx.title)) + '</div>' +
          '<div class="fx-sub">' + esc(subParts.join(' · ')) + '</div>' +
        '</div>' +
      '</div>';

    var linesHtml = fxLinesHtml([
      { k: 'total', label: t('lifeNatal'), text: nm(tx.personality) },
      { k: 'money', label: t('lifeWealth'), text: nm(tx.wealth) },
      { k: 'love', label: t('lifeBond'), text: nm(tx.bond) },
      { k: 'health', label: t('lifeHealth'), text: nm(tx.health) }
    ]);

    var stages = ['early', 'mid', 'late'].map(function (k, i) {
      return '<div class="lf-stage ' + k + '"><div class="lf-stage-head"><span class="lf-num">' + (i + 1) + '</span><span class="lk">' + esc(t('life' + k.charAt(0).toUpperCase() + k.slice(1))) + '</span></div><div class="lv">' + esc(nm(tx[k])) + '</div></div>';
    }).join('');

    var hint = lp.hasBirth ? '' : '<p class="lf-hint">' + esc(t('lifeDefaultNote')) + '</p>';

    $('#fortuneBody').innerHTML =
      '<div class="detail-cols">' +
        '<div class="dcol stack">' + fxCardHtml + linesHtml + '</div>' +
        '<div class="dcol stack"><div class="sub-title">' + esc(t('lifeStages')) + '</div><div class="lf-stages">' + stages + '</div>' + hint + '</div>' +
      '</div>';
  }

  function syncNativeFortune() {
    try {
      if (window.AndroidBridge && AndroidBridge.setFortuneSign) AndroidBridge.setFortuneSign(currentFortuneKind(), currentFortuneItem().id);
    } catch (e) {}
  }
  function syncNativeCity() {
    try {
      if (window.AndroidBridge && AndroidBridge.setCity) {
        var c = currentCity();
        AndroidBridge.setCity(c.id, nm(c.names), String(c.lat), String(c.lon));
      }
    } catch (e) {}
  }

  // ───────────────────────── indices ─────────────────────────
  var nfCache = {};
  function fmtNum(n, dec) {
    dec = dec === undefined ? 2 : dec;
    var loc = LOCALE[S.lang];
    var key = loc + ':' + dec;
    if (!nfCache[key]) nfCache[key] = new Intl.NumberFormat(loc, { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return nfCache[key].format(n);
  }

  function sparkSvg(vals, dir) {
    var w = 78, h = 30;
    if (!vals || vals.length < 2) return '';
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), span = (max - min) || 1;
    var pts = vals.map(function (v, i) {
      var x = 3 + (i / (vals.length - 1)) * (w - 6);
      var y = (h - 4) - ((v - min) / span) * (h - 10);
      return [x, y];
    });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var color = dir > 0 ? '#ff6b6b' : (dir < 0 ? '#4da3ff' : '#8fa5ba');
    var last = pts[pts.length - 1];
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
      '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" opacity=".9"/>' +
      '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.3" fill="' + color + '"/></svg>';
  }

  async function loadSnapshot() {
    try {
      var res = await fetch('data/indices.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      S.snapshot = await res.json();
      S.snapshotErr = false;
    } catch (e) {
      S.snapshotErr = !S.snapshot;
    }
    renderIndices();
  }

  function mergedIndices() {
    var snap = (S.snapshot && S.snapshot.items) ? S.snapshot.items : [];
    var liveMap = {};
    (S.live || []).forEach(function (l) { liveMap[l.key] = l; });
    return snap.map(function (it) {
      var l = liveMap[it.key];
      if (l) {
        var spark = (it.spark || []).slice();
        if (spark.length) spark[spark.length - 1] = l.price; else spark = [l.prev, l.price];
        return {
          key: it.key, cc: it.cc, name: it.name, symbol: it.symbol,
          price: l.price, prevClose: l.prev, change: (l.price - l.prev), changePct: l.pct,
          timeLabel: l.time || '', live: true, spark: spark
        };
      }
      var mkt = (it.marketTimeKST || '').replace('KST', '').trim();
      var shortTime = mkt.length >= 16 ? mkt.slice(5, 16) : mkt;
      return {
        key: it.key, cc: it.cc, name: it.name, symbol: it.symbol,
        price: it.price, prevClose: it.prevClose, change: it.change, changePct: it.changePct,
        timeLabel: shortTime, live: false, spark: it.spark || []
      };
    });
  }

  function indicesStatus(items) {
    var liveCount = items.filter(function (x) { return x.live; }).length;
    if (liveCount === 0) return { cls: 'pill muted', text: t('delayedBadge'), mode: 'snapshot' };
    if (liveCount === items.length) return { cls: 'pill', text: t('liveBadge'), mode: 'live' };
    return { cls: 'pill gold', text: t('partialBadge'), mode: 'partial' };
  }

  function renderIndices() {
    var items = mergedIndices();
    var badge = $('#indicesBadge');
    var note = $('#indicesNote');
    var body = $('#indicesBody');
    if (!items.length) {
      badge.textContent = ''; badge.style.display = 'none';
      note.textContent = '';
      body.innerHTML = '<div class="skeleton">' + esc(S.snapshotErr ? t('indicesFailShort') : t('loading')) + '</div>';
      renderOvIndices();
      return;
    }
    badge.style.display = '';
    var st = indicesStatus(items);
    badge.textContent = st.text; badge.className = st.cls;
    if (st.mode === 'snapshot') note.textContent = t('snapshotNote');
    else note.textContent = t('liveNote', { provider: S.liveCfg.provider === 'finnhub' ? 'Finnhub' : 'Twelve Data', time: hhmm(S.liveAt) });

    var html = '<div class="idx-list">';
    items.forEach(function (it) {
      var pct = it.changePct;
      var dir = pct > 0.0001 ? 1 : (pct < -0.0001 ? -1 : 0);
      var cls = dir > 0 ? 'up' : (dir < 0 ? 'down' : 'flat');
      var arrow = dir > 0 ? '▲' : (dir < 0 ? '▼' : '–');
      var sign = dir > 0 ? '+' : '';
      var nameObj = INDEX_NAME[it.key] || { ko: it.name, en: it.name };
      var cityObj = CITY_LABEL[it.key] || { ko: '', en: '' };
      var city = nm(cityObj);
      html += '<div class="idx-card" data-key="' + esc(it.key) + '">' +
        '<div><div class="idx-name"><span class="fl cc">' + esc(it.cc || '') + '</span><span class="nm">' + esc(nm(nameObj)) + '</span>' +
          (it.live ? '' : '<span class="idx-src-tag">' + esc(t('refTag')) + '</span>') + '</div>' +
          '<div class="idx-city">' + esc(city) + (city ? ' · ' : '') + esc(it.symbol) + '</div></div>' +
        '<div class="idx-val">' + fmtNum(it.price) + '</div>' +
        '<div class="idx-chg-row"><span class="chg ' + cls + '">' + arrow + ' ' + sign + Math.abs(pct).toFixed(2) + '%</span>' +
          '<span class="idx-meta">' + esc(t('prevClose')) + ' ' + fmtNum(it.prevClose) + ' · ' + esc(it.timeLabel) + '</span></div>' +
        '<div class="idx-spark">' + sparkSvg(it.spark, dir) + '</div>' +
      '</div>';
    });
    html += '</div>';
    body.innerHTML = html;

    var stEl = $('#liveStatus');
    if (stEl) { stEl.textContent = S.liveStatus || ''; stEl.className = 'live-status' + (S.liveStatusErr ? ' err' : ''); }
    var prov = $('#liveProvider'); if (prov) prov.value = S.liveCfg.provider || 'twelvedata';
    var keyEl = $('#liveKey'); if (keyEl && document.activeElement !== keyEl) keyEl.value = S.liveCfg.key || '';
    renderOvIndices();
  }

  async function fetchLiveOne(provider, key, symbol) {
    if (provider === 'twelvedata') {
      var u = 'https://api.twelvedata.com/quote?symbol=' + encodeURIComponent(symbol) + '&apikey=' + encodeURIComponent(key);
      var r = await fetch(u); var j = await r.json();
      if (!j || j.code || j.status === 'error') throw new Error((j && j.message) || 'td error');
      var price = parseFloat(j.close);
      if (!isFinite(price) || price <= 0) throw new Error('td no price');
      var prev = parseFloat(j.previous_close);
      if (!isFinite(prev) || prev <= 0) throw new Error('td no prev');
      var pct = parseFloat(j.percent_change);
      if (!isFinite(pct)) pct = ((price - prev) / prev) * 100;
      return { symbol: symbol, price: price, prev: prev, pct: pct, time: (j.datetime || '').replace('T', ' ').slice(5, 16) };
    } else {
      var u2 = 'https://finnhub.io/api/v1/quote?symbol=' + encodeURIComponent(symbol) + '&token=' + encodeURIComponent(key);
      var r2 = await fetch(u2); var j2 = await r2.json();
      if (!j2 || typeof j2.c !== 'number' || j2.c <= 0) throw new Error((j2 && j2.error) || 'finnhub error');
      var prev2 = j2.pc; var pct2 = (typeof j2.dp === 'number') ? j2.dp : ((j2.c - prev2) / prev2) * 100;
      var dt = j2.t ? new Date(j2.t * 1000) : null;
      var tl = dt ? ((dt.getMonth() + 1) < 10 ? '0' : '') + (dt.getMonth() + 1) + '-' + (dt.getDate() < 10 ? '0' : '') + dt.getDate() + ' ' + (dt.getHours() < 10 ? '0' : '') + dt.getHours() + ':' + (dt.getMinutes() < 10 ? '0' : '') + dt.getMinutes() : '';
      return { symbol: symbol, price: j2.c, prev: prev2, pct: pct2, time: tl };
    }
  }

  async function fetchLive() {
    var cfg = S.liveCfg;
    if (!cfg.key || !cfg.provider) { S.liveStatus = t('liveFail'); S.liveStatusErr = true; renderIndices(); return; }
    S.liveStatus = t('loading'); S.liveStatusErr = false; renderIndices();
    var map = LIVE_SYMBOLS[cfg.provider] || LIVE_SYMBOLS.twelvedata;
    var keys = Object.keys(map);
    var got = [];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], syms = map[k];
      for (var s = 0; s < syms.length; s++) {
        try {
          var q = await fetchLiveOne(cfg.provider, cfg.key, syms[s]);
          q.key = k; got.push(q); break;
        } catch (e) { /* try next symbol candidate */ }
      }
    }
    if (got.length > 0) {
      S.live = got; S.liveMode = got.length === keys.length ? 'live' : 'partial'; S.liveAt = Date.now();
      S.liveStatus = t('liveOk', { provider: cfg.provider === 'finnhub' ? 'Finnhub' : 'Twelve Data', n: got.length }); S.liveStatusErr = false;
    } else {
      S.live = []; S.liveMode = 'snapshot';
      S.liveStatus = t('liveFail'); S.liveStatusErr = true;
    }
    renderIndices();
    if (S.watch.length) fetchStockLive();
  }

  // ───────────────────────── v6: single-stock search + my watchlist ─────────────────────────
  var WATCH_KEY = 'morning_pulse_watchlist';
  var WATCH_MAX = 10;
  var STOCK_RESULT_MAX = 8;
  var STOCK_RECS = ['005930', 'AAPL', 'NVDA', 'TSLA'];
  var stockIndex = null;

  function normText(s) { return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim(); }
  function compactText(s) { return normText(s).replace(/\s+/g, ''); }

  function stockName(st) {
    var n = (st && st.name) || {};
    return n[S.lang] || n.en || n.ko || (st && st.id) || '';
  }

  function buildStockIndex() {
    var items = (S.stocks && S.stocks.items) ? S.stocks.items : [];
    S.stockMap = {};
    stockIndex = items.map(function (st) {
      var names = st.name ? Object.keys(st.name).map(function (k) { return st.name[k]; }) : [];
      var raw = [st.ticker, st.id, st.symbol, st.tv].concat(names, st.aliases || []);
      var hay = [], hayC = [];
      raw.forEach(function (x) {
        var n = normText(x);
        if (n) { hay.push(n); hayC.push(n.replace(/\s+/g, '')); }
      });
      S.stockMap[st.id] = st;
      return { st: st, hay: hay, hayC: hayC };
    });
  }
  function findStock(id) { return (S.stockMap && S.stockMap[id]) ? S.stockMap[id] : null; }

  function stockScore(ix, q, qc) {
    var tick = normText(ix.st.ticker), sym = normText(ix.st.symbol);
    var best = 0;
    if (q === tick || q === sym) best = 100;
    else if (qc === compactText(tick) || qc === compactText(sym)) best = 98;
    else if (tick.indexOf(q) === 0 || sym.indexOf(q) === 0) best = 82;
    else if (tick.indexOf(qc) >= 0) best = 62;
    for (var i = 0; i < ix.hay.length && best < 95; i++) {
      var h = ix.hay[i], hc = ix.hayC[i];
      if (h === q || hc === qc) { best = Math.max(best, 95); break; }
      if (h.indexOf(q) === 0) best = Math.max(best, 80);
      else if (h.indexOf(q) >= 0) best = Math.max(best, 66);
      else if (qc.length >= 2 && hc.indexOf(qc) >= 0) best = Math.max(best, 58);
    }
    return best;
  }

  function searchStocks(q) {
    var nq = normText(q), qc = compactText(q);
    if (!nq || !stockIndex) return [];
    var out = [];
    stockIndex.forEach(function (ix, idx) {
      var sc = stockScore(ix, nq, qc);
      if (sc > 0) out.push({ st: ix.st, sc: sc, i: idx });
    });
    out.sort(function (a, b) { return b.sc - a.sc || a.i - b.i; });
    return out;
  }

  function fmtStockPrice(st, price) {
    var cur = st.currency || 'USD';
    if (cur === 'KRW') return S.lang === 'ko' ? fmtNum(price, 0) + '원' : '₩' + fmtNum(price, 0);
    if (cur === 'USD') return '$' + fmtNum(price, 2);
    if (cur === 'JPY') return '¥' + fmtNum(price, 0);
    if (cur === 'HKD') return 'HK$' + fmtNum(price, 2);
    return fmtNum(price, 2) + ' ' + cur;
  }

  function quoteFor(st) {
    var lv = S.stockLive && S.stockLive[st.id];
    if (lv) {
      var spark = (st.spark || []).slice();
      if (spark.length) spark[spark.length - 1] = lv.price;
      return { price: lv.price, prev: lv.prev, pct: lv.pct, live: true, time: lv.time || '', spark: spark };
    }
    var tK = st.marketTimeKST || '';
    return { price: st.price, prev: st.prevClose, pct: st.changePct, live: false, time: tK.length >= 16 ? tK.slice(5, 16) : tK, spark: st.spark || [] };
  }

  function chgPill(pct) {
    var dir = pct > 0.0001 ? 1 : (pct < -0.0001 ? -1 : 0);
    var cls = dir > 0 ? 'up' : (dir < 0 ? 'down' : 'flat');
    var arrow = dir > 0 ? '▲' : (dir < 0 ? '▼' : '–');
    var sign = dir > 0 ? '+' : '';
    return '<span class="chg ' + cls + '">' + arrow + ' ' + sign + Math.abs(pct).toFixed(2) + '%</span>';
  }

  // mode: 'result' (검색 결과) | 'watch' (내 관심종목)
  function stockRowHtml(st, mode, top) {
    var nmv = stockName(st);
    var q = quoteFor(st);
    var inWatch = S.watch.indexOf(st.id) >= 0;
    var tag = q.live
      ? '<span class="stk-tag live">' + esc(t('liveBadge')) + '</span>'
      : '<span class="stk-tag ref">' + esc(t('refTag')) + '</span>';
    var sub = esc(st.ticker) + ' · ' + esc(st.exch) + ' ' + tag + (q.time ? ' <span class="stk-time">' + esc(q.time) + '</span>' : '');
    var actHtml;
    if (mode === 'watch' || inWatch) {
      actHtml = '<button class="stk-act del" type="button" data-stock-act="remove" data-id="' + esc(st.id) + '" aria-label="' + esc(t('stockRemove') + ' — ' + nmv) + '">' + esc(t('stockRemove')) + '</button>';
    } else {
      actHtml = '<button class="stk-act add" type="button" data-stock-act="add" data-id="' + esc(st.id) + '" aria-label="' + esc(t('stockAdd') + ' — ' + nmv) + '">' + esc(t('stockAdd')) + '</button>';
    }
    return '<div class="stk-row' + (top ? ' top' : '') + '" data-id="' + esc(st.id) + '">' +
      '<span class="stk-cc">' + esc(st.cc || '') + '</span>' +
      '<span class="stk-id">' +
        '<span class="stk-name">' + esc(nmv) + '</span>' +
        '<span class="stk-sub">' + sub + '</span>' +
      '</span>' +
      '<span class="stk-num">' +
        '<span class="stk-price">' + esc(fmtStockPrice(st, q.price)) + '</span>' +
        chgPill(q.pct) +
      '</span>' +
      actHtml +
    '</div>';
  }

  function renderStockExt(top) {
    var ext = $('#stockExt'); if (!ext) return;
    var q = String(S.stockQuery || '').trim();
    if (!normText(q)) { ext.hidden = true; return; }
    var tvUrl, yhUrl, nvUrl;
    if (top) {
      tvUrl = 'https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(top.tv || top.symbol || q);
      yhUrl = 'https://finance.yahoo.com/quote/' + encodeURIComponent(top.symbol || top.ticker || q) + '/';
      nvUrl = (top.cc === 'KR')
        ? 'https://m.stock.naver.com/domestic/stock/' + encodeURIComponent(top.ticker) + '/total'
        : 'https://m.stock.naver.com/search?query=' + encodeURIComponent(top.ticker);
    } else {
      tvUrl = 'https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(q.toUpperCase());
      yhUrl = 'https://finance.yahoo.com/lookup/?s=' + encodeURIComponent(q);
      nvUrl = 'https://m.stock.naver.com/search?query=' + encodeURIComponent(q);
    }
    var links = [
      { id: 'tv', href: tvUrl, label: t('linkTV'), ico: '📊' },
      { id: 'yahoo', href: yhUrl, label: t('linkYahoo'), ico: '🌐' },
      { id: 'naver', href: nvUrl, label: t('linkNaver'), ico: '📱' }
    ];
    var linksEl = $('#stockExtLinks');
    if (linksEl) {
      linksEl.innerHTML = links.map(function (l) {
        return '<a class="ext-link" id="stockExt_' + l.id + '" href="' + esc(l.href) + '" target="_blank" rel="noopener noreferrer">' +
          '<span aria-hidden="true">' + l.ico + '</span> ' + esc(l.label) + ' <span class="ext-arrow" aria-hidden="true">↗</span></a>';
      }).join('');
    }
    ext.hidden = false;
  }

  function renderStockResults() {
    var box = $('#stockResults');
    var clearBtn = $('#stockClear');
    var q = normText(S.stockQuery || '');
    if (clearBtn) clearBtn.hidden = !(S.stockQuery && String(S.stockQuery).length);
    if (!box) return;
    if (!q) {
      box.innerHTML = '';
      renderStockExt(null);
      return;
    }
    if (!stockIndex) {
      box.innerHTML = '<p class="stk-nomatch">' + esc(t(S.stocksErr ? 'stockLoadFail' : 'loading')) + '</p>';
      renderStockExt(null);
      return;
    }
    var res = searchStocks(q);
    var shown = res.slice(0, STOCK_RESULT_MAX);
    var html = '';
    if (!shown.length) {
      html += '<p class="stk-nomatch">' + esc(t('stockNoMatch')) + '</p>';
    } else {
      html += '<div class="stk-count">' + esc(t('stockResultsCount', { n: res.length })) + '</div>';
      shown.forEach(function (r, i) { html += stockRowHtml(r.st, 'result', i === 0); });
    }
    box.innerHTML = html;
    renderStockExt(shown.length ? shown[0].st : null);
  }

  function renderWatchRecs() {
    var box = $('#watchRecs'); if (!box) return;
    var recs = STOCK_RECS.map(findStock).filter(function (st) { return !!st && S.watch.indexOf(st.id) < 0; });
    if (!recs.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="watch-rec-title">' + esc(t('watchRecTitle')) + '</div>' +
      '<div class="watch-recs-row">' + recs.map(function (st) {
        return '<button class="watch-rec" type="button" data-stock-act="add" data-id="' + esc(st.id) + '">' +
          esc(stockName(st)) + ' <span class="wr-t">' + esc(st.ticker) + '</span></button>';
      }).join('') + '</div>';
  }

  function renderWatch() {
    var list = $('#watchList'), empty = $('#watchEmpty'), cnt = $('#watchCount');
    if (!list) return;
    if (cnt) cnt.textContent = t('watchCount', { n: S.watch.length, max: WATCH_MAX });
    var html = '';
    S.watch.forEach(function (id) { var st = findStock(id); if (st) html += stockRowHtml(st, 'watch'); });
    list.innerHTML = html;
    if (empty) empty.hidden = html !== '';
    renderWatchRecs();
    var msg = $('#watchMsg');
    if (msg) { msg.textContent = S.watchMsg || ''; msg.className = 'watch-msg' + (S.watchMsgErr ? ' err' : ''); }
    var stt = $('#stockLiveStatus');
    if (stt) { stt.textContent = S.stockLiveMsg || ''; stt.className = 'stock-live-status' + (S.stockLiveErr ? ' err' : ''); }
    var asof = $('#stockAsOf');
    if (asof) asof.textContent = (S.stocks && S.stocks.asOf) ? t('stockSnapNote', { date: S.stocks.asOf }) : '';
  }

  var watchMsgT = 0;
  function setWatchMsg(text, err) {
    S.watchMsg = text; S.watchMsgErr = !!err;
    clearTimeout(watchMsgT);
    if (text) watchMsgT = setTimeout(function () { S.watchMsg = ''; S.watchMsgErr = false; renderWatch(); }, 3200);
  }

  function addWatch(id) {
    var st = findStock(id); if (!st) return;
    if (S.watch.indexOf(id) >= 0) return;
    if (S.watch.length >= WATCH_MAX) {
      setWatchMsg(t('watchFull', { n: WATCH_MAX }), true);
      renderWatch();
      return;
    }
    S.watch.push(id);
    LS.set(WATCH_KEY, S.watch);
    setWatchMsg(t('stockAdded', { name: stockName(st) }), false);
    renderStockResults();
    renderWatch();
    renderStockBar();
    renderAllStocks();
    if (S.liveCfg && S.liveCfg.key) fetchStockLive();
  }

  function removeWatch(id) {
    var i = S.watch.indexOf(id); if (i < 0) return;
    var st = findStock(id);
    S.watch.splice(i, 1);
    LS.set(WATCH_KEY, S.watch);
    if (S.stockLive) delete S.stockLive[id];
    if (S.stockLiveDone) delete S.stockLiveDone[id];
    setWatchMsg(t('stockRemoved', { name: st ? stockName(st) : id }), false);
    renderStockResults();
    renderWatch();
    renderStockBar();
    renderAllStocks();
  }

  function stockLiveSymbols(provider, st) {
    if (provider === 'twelvedata') {
      if (st.cc === 'KR') return [st.ticker + ':KRX', st.symbol, st.ticker];
      if (st.ticker === 'BRK-B') return ['BRK.B', 'BRK-B'];
      return [st.symbol || st.ticker];
    }
    // finnhub
    if (st.cc === 'KR') return [st.symbol, st.ticker + '.KS'];
    if (st.ticker === 'BRK-B') return ['BRK.B', 'BRK-B'];
    return [st.ticker];
  }

  // 이미 저장된 Twelve Data / Finnhub 키가 있으면 관심종목 티커도 실시간으로 올려 본다.
  // 실패한 종목은 그대로 스냅샷(지연 참고)으로 남고, 출처 배지는 종목별로 정직하게 표시된다.
  async function fetchStockLive() {
    var cfg = S.liveCfg;
    if (!cfg || !cfg.key || !cfg.provider || !stockIndex) return;
    if (S.stockLiveBusy) { S.stockLiveAgain = true; return; }
    var todo = S.watch.filter(function (id) { return !!findStock(id) && !S.stockLive[id] && !S.stockLiveDone[id]; });
    if (!todo.length) { renderWatch(); renderStockBar(); renderAllStocks(); return; }
    S.stockLiveBusy = true;
    S.stockLiveMsg = t('stockLiveWait'); S.stockLiveErr = false; renderWatch();
    var got = 0;
    try {
      for (var i = 0; i < todo.length; i++) {
        var st = findStock(todo[i]); if (!st) continue;
        var cands = stockLiveSymbols(cfg.provider, st);
        for (var c = 0; c < cands.length; c++) {
          try { var q = await fetchLiveOne(cfg.provider, cfg.key, cands[c]); S.stockLive[st.id] = q; got++; break; } catch (e) { /* next candidate */ }
        }
      }
    } finally {
      S.stockLiveBusy = false;
    }
    todo.forEach(function (id) { S.stockLiveDone[id] = true; });
    if (got > 0) { S.stockLiveMsg = t('stockLiveOk', { n: got }); S.stockLiveErr = false; }
    else { S.stockLiveMsg = t('stockLiveFail'); S.stockLiveErr = true; }
    renderStockResults();
    renderWatch();
    renderStockBar();
    renderAllStocks();
    if (S.stockLiveAgain) { S.stockLiveAgain = false; fetchStockLive(); }
  }

  async function loadStocks() {
    try {
      var res = await fetch('data/stocks.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      S.stocks = await res.json();
      S.stocksErr = false;
    } catch (e) {
      S.stocksErr = true;
    }
    buildStockIndex();
    // 목록에 없는(더 이상 수록되지 않은) 저장 id는 정리
    if (stockIndex && stockIndex.length) {
      var clean = S.watch.filter(function (id) { return !!findStock(id); });
      if (clean.length !== S.watch.length) { S.watch = clean; LS.set(WATCH_KEY, S.watch); }
    }
    renderStockResults();
    renderWatch();
    renderStockBar();
    renderAllStocks();
  }

  // ───────────────────────── v7: sticky stock bar + all-stocks list ─────────────────────────
  var STOCK_FILTERS = ['all', 'kr', 'us'];
  var flashT = 0;

  function flagEmoji(cc) {
    if (cc === 'KR') return '\ud83c\uddf0\ud83c\uddf7';
    if (cc === 'US') return '\ud83c\uddfa\ud83c\uddf8';
    return '';
  }
  function stockItems() { return (S.stocks && S.stocks.items) ? S.stocks.items : []; }
  function stockInFilter(st) {
    if (!st) return false;
    if (S.stockFilter === 'kr') return st.cc === 'KR';
    if (S.stockFilter === 'us') return st.cc === 'US';
    return true;
  }
  function filteredStockItems() { return stockItems().filter(stockInFilter); }

  // 상단 바·topbar 실제 높이를 CSS 변수로 반영 → sticky top/스크롤 여백이 기기·언어·desktop마다 정확
  function measureChrome() {
    var de = document.documentElement;
    var tb = document.querySelector('.topbar');
    if (tb) {
      var th = Math.round(tb.getBoundingClientRect().height);
      if (th > 0) de.style.setProperty('--topbar-h', th + 'px');
    }
    var bar = $('#stockBar');
    if (bar) {
      var bh = Math.round(bar.getBoundingClientRect().height);
      if (bh > 0) de.style.setProperty('--stkbar-h', bh + 'px');
    }
  }

  function tickerChipHtml(st) {
    var nmv = stockName(st);
    var q = quoteFor(st);
    var dir = q.pct > 0.0001 ? 1 : (q.pct < -0.0001 ? -1 : 0);
    var cls = dir > 0 ? 'up' : (dir < 0 ? 'down' : 'flat');
    var arrow = dir > 0 ? '▲' : (dir < 0 ? '▼' : '–');
    var sign = dir > 0 ? '+' : '';
    var pctTxt = arrow + ' ' + sign + Math.abs(q.pct).toFixed(2) + '%';
    var priceTxt = fmtStockPrice(st, q.price);
    var inWatch = S.watch.indexOf(st.id) >= 0;
    return '<button class="tick-chip ' + cls + (inWatch ? ' watched' : '') + '" type="button" data-tick-id="' + esc(st.id) + '" aria-label="' + esc(nmv + ' ' + st.ticker + ' ' + priceTxt + ' ' + pctTxt) + '">' +
      '<span class="tc-top">' + (inWatch ? '<span class="tc-star" aria-hidden="true">★</span>' : '') +
        '<span class="tc-name">' + esc(nmv) + '</span><span class="tc-tk">' + esc(st.ticker) + '</span></span>' +
      '<span class="tc-bot"><span class="tc-price">' + esc(priceTxt) + '</span><span class="tc-pct">' + pctTxt + '</span></span>' +
    '</button>';
  }

  function renderStockBar() {
    var items = stockItems();
    var filters = $('#stockFilters');
    if (filters) {
      var nAll = items.length, nKR = 0, nUS = 0;
      items.forEach(function (st) { if (st.cc === 'KR') nKR++; else if (st.cc === 'US') nUS++; });
      var defs = [
        { k: 'all', label: t('stkFilterAll', { n: nAll }) },
        { k: 'kr', label: t('stkFilterKR', { n: nKR }) },
        { k: 'us', label: t('stkFilterUS', { n: nUS }) }
      ];
      filters.innerHTML = defs.map(function (d) {
        var on = S.stockFilter === d.k;
        return '<button class="stk-filter' + (on ? ' active' : '') + '" type="button" data-stk-filter="' + d.k + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(d.label) + '</button>';
      }).join('');
    }
    var ticker = $('#stockTicker');
    if (ticker) {
      var list = filteredStockItems();
      if (!items.length) {
        ticker.innerHTML = '<span class="tick-empty">' + esc(S.stocksErr ? t('stockLoadFail') : t('loading')) + '</span>';
      } else if (!list.length) {
        ticker.innerHTML = '<span class="tick-empty">' + esc(t('stockNoMatch')) + '</span>';
      } else {
        ticker.innerHTML = list.map(tickerChipHtml).join('');
      }
    }
    requestAnimationFrame(measureChrome);
  }

  function stockAllRowHtml(st) {
    var nmv = stockName(st);
    var q = quoteFor(st);
    var inWatch = S.watch.indexOf(st.id) >= 0;
    var tag = q.live
      ? '<span class="stk-tag live">' + esc(t('liveBadge')) + '</span>'
      : '<span class="stk-tag ref">' + esc(t('refTag')) + '</span>';
    var sub = esc(st.ticker) + ' · ' + esc(st.exch) + ' ' + tag + (q.time ? ' <span class="stk-time">' + esc(q.time) + '</span>' : '');
    var act = inWatch
      ? '<button class="stk-act del" type="button" data-stock-act="remove" data-id="' + esc(st.id) + '" aria-label="' + esc(t('stockRemove') + ' — ' + nmv) + '">' + esc(t('stockRemove')) + '</button>'
      : '<button class="stk-act add" type="button" data-stock-act="add" data-id="' + esc(st.id) + '" aria-label="' + esc(t('stockAdd') + ' — ' + nmv) + '">' + esc(t('stockAdd')) + '</button>';
    var chart = '<a class="stk-chart" href="https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(st.tv || st.symbol || st.ticker) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(t('stockChartAria', { name: nmv })) + '" title="' + esc(t('stockChartTitle')) + '">📈</a>';
    return '<div class="stk-row all" data-id="' + esc(st.id) + '" id="allstk-' + esc(st.id) + '">' +
      '<span class="stk-cc stk-flag" title="' + esc(st.cc || '') + '"><span aria-hidden="true">' + flagEmoji(st.cc) + '</span><span class="sr-only">' + esc(st.cc || '') + '</span></span>' +
      '<span class="stk-id">' +
        '<span class="stk-name">' + esc(nmv) + '</span>' +
        '<span class="stk-sub">' + sub + '</span>' +
      '</span>' +
      '<span class="stk-num">' +
        '<span class="stk-price">' + esc(fmtStockPrice(st, q.price)) + '</span>' +
        chgPill(q.pct) +
      '</span>' +
      '<span class="stk-ops">' + act + chart + '</span>' +
    '</div>';
  }

  function renderAllStocks() {
    var list = $('#allStocksList'); if (!list) return;
    var items = stockItems();
    var shown = filteredStockItems();
    var titleTx = $('#allStocksTitleTx');
    if (titleTx) titleTx.textContent = S.stockFilter === 'kr' ? t('stkTitleKR') : (S.stockFilter === 'us' ? t('stkTitleUS') : t('allStocksTitle'));
    var cnt = $('#allStocksCount'); if (cnt) cnt.textContent = t('allStocksCount', { n: shown.length });
    var asof = $('#allStocksAsOf'); if (asof) asof.textContent = (S.stocks && S.stocks.asOf) ? t('stockSnapNote', { date: S.stocks.asOf }) : '';
    if (!items.length) {
      list.innerHTML = '<p class="stk-nomatch">' + esc(S.stocksErr ? t('stockLoadFail') : t('loading')) + '</p>';
    } else {
      list.innerHTML = shown.map(stockAllRowHtml).join('');
    }
    requestAnimationFrame(measureChrome);
  }

  function setStockFilter(k) {
    if (STOCK_FILTERS.indexOf(k) < 0 || k === S.stockFilter) return;
    S.stockFilter = k;
    var ticker = $('#stockTicker'); if (ticker) ticker.scrollLeft = 0;
    renderStockBar();
    renderAllStocks();
  }

  function scrollTickChipIntoView(id) {
    var ticker = $('#stockTicker'); if (!ticker) return;
    var chip = ticker.querySelector('.tick-chip[data-tick-id="' + id + '"]');
    if (!chip) return;
    var target = chip.offsetLeft - (ticker.clientWidth - chip.offsetWidth) / 2;
    try { ticker.scrollTo({ left: Math.max(0, target), behavior: 'smooth' }); } catch (e) { ticker.scrollLeft = Math.max(0, target); }
  }

  // 상단 티커 칩 탭 → 아래 전체 종목 목록의 해당 카드로 스크롤 + 하이라이트
  function focusStockCard(id) {
    var st = findStock(id); if (!st) return;
    if (!stockInFilter(st)) { S.stockFilter = 'all'; renderStockBar(); renderAllStocks(); }
    scrollTickChipIntoView(id);
    var card = document.querySelector('#allStocksList .stk-row[data-id="' + id + '"]');
    if (!card) return;
    if (card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $$('#allStocksList .stk-row.flash').forEach(function (x) { x.classList.remove('flash'); });
    void card.offsetWidth;
    card.classList.add('flash');
    clearTimeout(flashT);
    flashT = setTimeout(function () { card.classList.remove('flash'); }, 1800);
  }

  // ───────────────────────── overview cards (한눈에) ─────────────────────────
  // v3: 카드 순서(▲/▼), 동일 높이 맞춤, 큰 글씨
  function applyCardOrder() {
    var box = $('#ovCards'); if (!box) return;
    S.order.forEach(function (k) {
      var el = document.getElementById(CARD_IDS[k]);
      if (el) box.appendChild(el);
    });
  }

  function refreshMoveButtons() {
    S.order.forEach(function (k, i) {
      var title = t(CARD_TITLE_KEYS[k]);
      $$('.ov-move[data-card="' + k + '"]').forEach(function (b) {
        var up = b.getAttribute('data-move') === 'up';
        var dis = up ? (i === 0) : (i === S.order.length - 1);
        b.disabled = dis;
        b.setAttribute('aria-disabled', dis ? 'true' : 'false');
        var dirLabel = t(up ? 'moveUp' : 'moveDown');
        b.setAttribute('title', dirLabel);
        b.setAttribute('aria-label', title + ' — ' + dirLabel);
      });
    });
  }

  function moveCard(key, dir) {
    var order = S.order.slice();
    var i = order.indexOf(key), j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    order[i] = order[j]; order[j] = key;
    S.order = order;
    LS.set(CARD_ORDER_KEY, order);
    applyCardOrder();
    refreshMoveButtons();
    fitOvCards();
  }

  // 세 카드가 내용상 필요한 높이 중 가장 큰 값 × 3으로 .ov-cards 의 min-height 를 잡아
  // 좁은 화면·긴 문구에서도 카드 높이가 1:1:1 로 같고 내용이 잘리지 않게 한다.
  // (넓은 화면은 첫 화면 높이를 flex 로 채우므로 내용이 작으면 그대로 균등 분할된다.)
  var fitRaf = 0;
  function fitOvCards() {
    if (fitRaf) cancelAnimationFrame(fitRaf);
    fitRaf = requestAnimationFrame(function () {
      fitRaf = 0;
      var box = $('#ovCards'); if (!box) return;
      if (typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 1024px)').matches) return; // desktop: grid stretch
      if (S.route !== 'overview' || document.visibilityState === 'hidden') return;
      box.style.minHeight = '';
      var cs = getComputedStyle(box);
      var gap = parseFloat(cs.rowGap) || parseFloat(cs.gap) || 0;
      var maxH = 0;
      CARD_KEYS.forEach(function (k) {
        var el = document.getElementById(CARD_CONTENT_IDS[k]);
        if (el) maxH = Math.max(maxH, el.getBoundingClientRect().height + 2); // + 2px card border
      });
      if (maxH > 0) box.style.minHeight = Math.ceil(maxH * CARD_KEYS.length + gap * (CARD_KEYS.length - 1)) + 'px';
    });
  }

  // v3: 깔끔한 원형 점수 배지 — 큰 숫자(94점) + 작은 라벨(오늘 운세 / 올해 운세)
  function scoreBadge(score, cls, gradId, labelText) {
    var label = labelText || t('scoreLabel');
    var R = 26, C = 2 * Math.PI * R;
    var off = C * (1 - score / 100);
    var svg = '<svg viewBox="0 0 64 64" aria-hidden="true">' +
      '<defs><linearGradient id="' + gradId + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22c58b"/><stop offset="1" stop-color="#f2c14e"/></linearGradient></defs>' +
      '<circle cx="32" cy="32" r="' + R + '" fill="none" stroke="rgba(255,255,255,.11)" stroke-width="6"/>' +
      '<circle cx="32" cy="32" r="' + R + '" fill="none" stroke="url(#' + gradId + ')" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/>' +
      '</svg>';
    return '<span class="score-badge ' + cls + '" role="img" aria-label="' + esc(label + ' ' + score + t('scoreUnit').trim()) + '">' + svg +
      '<span class="score-in"><span class="score-k">' + esc(label) + '</span>' +
      '<span class="score-n">' + score + '<span class="score-u">' + esc(t('scoreUnit')) + '</span></span></span></span>';
  }

  function ovHead(icon, label, iconCls) {
    return '<span class="ovc-head"><span class="ovc-ico' + (iconCls ? ' ' + iconCls : '') + '" aria-hidden="true">' + icon + '</span>' +
      '<span class="ovc-label">' + esc(label) + '</span>' +
      '<span class="ovc-chev" aria-hidden="true">›</span></span>';
  }

  function renderOvWeather() {
    var el = $('#ovWeather'); if (!el) return;
    var btn = document.getElementById(CARD_OPEN_IDS.weather);
    var head = ovHead('☀', t('ovWeatherLabel'));
    if (!S.weather) {
      var msg = S.weatherErr ? t('weatherFailShort') : t('loading');
      el.innerHTML = head + '<span class="ovc-empty">' + esc(msg) + '</span>';
      if (btn) btn.setAttribute('aria-label', t('ovWeatherLabel') + ' — ' + t('detailSee'));
      fitOvCards();
      return;
    }
    var d = S.weather, cur = d.current;
    var code = cur.weather_code, isDay = cur.is_day !== 0;
    var place = nm(currentCity().names);
    var hi = d.daily && d.daily.temperature_2m_max ? Math.round(d.daily.temperature_2m_max[0]) : null;
    var lo = d.daily && d.daily.temperature_2m_min ? Math.round(d.daily.temperature_2m_min[0]) : null;
    var temp = Math.round(cur.temperature_2m);
    var feels = Math.round(cur.apparent_temperature);
    var desc = wmoText(code);
    el.innerHTML = head +
      '<span class="ov-body"><span class="ovc-wx">' +
        '<span class="ovc-wx-main">' +
          '<span class="ovc-wx-place">' + esc(place) + '</span>' +
          '<span class="ovc-wx-temp">' + temp + '<span class="deg">°</span></span>' +
          '<span class="ovc-wx-desc">' + esc(desc) + ' · ' + esc(t('feels')) + ' ' + feels + '°</span>' +
        '</span>' +
        '<span class="ovc-wx-side">' +
          '<span class="ovc-wx-emoji" aria-hidden="true">' + wmoEmoji(code, isDay) + '</span>' +
          '<span class="ovc-wx-hl">' +
            (hi !== null ? '<span class="hi">' + esc(t('high')) + ' ' + hi + '°</span>' : '') +
            (lo !== null ? '<span class="lo">' + esc(t('low')) + ' ' + lo + '°</span>' : '') +
          '</span>' +
        '</span>' +
      '</span></span>';
    if (btn) btn.setAttribute('aria-label', t('ovWeatherLabel') + ': ' + place + ' ' + temp + '°, ' + desc + ' — ' + t('detailSee'));
    fitOvCards();
  }

  function renderOvFortune() {
    var el = $('#ovFortune'); if (!el) return;
    var btn = document.getElementById(CARD_OPEN_IDS.fortune);
    var item = currentFortuneItem();
    var r = dailyResult(item);
    var g = F.grade(r.total);
    // v5: 생년월일이 저장돼 있으면 별자리·띠 배지에 개인화 표시 (예: ♑ 염소자리 · 🐶 개띠)
    var signHtml, signText;
    if (S.profile) {
      var z = zodiacObj(S.profile.zodiac), a = animalObj(S.profile.animal);
      signText = nm(z.name) + ' · ' + animalLabel(S.profile.animal);
      signHtml = '<span class="ovc-sign-pair">' + z.emoji + ' ' + esc(nm(z.name)) + ' · ' + a.emoji + ' ' + esc(animalLabel(S.profile.animal)) + '</span>';
    } else {
      signText = nm(item.name);
      signHtml = item.emoji + ' ' + esc(nm(item.name));
    }
    // v3: 총운 + 금전운 + (애정운 또는 건강운, 날짜 시드에 따라 교대) — 콕 짚는 세 줄
    var thirdKey = r.third === 'health' ? 'health' : 'love';
    var bullets = [
      { k: 'total', label: t('total'), text: nm(r.lines.total) },
      { k: 'money', label: t('money'), text: nm(r.lines.money) },
      { k: thirdKey, label: t(thirdKey), text: nm(r.lines[thirdKey]) }
    ].map(function (b) {
      return '<span class="ovc-fx-item ' + b.k + '"><span class="k">' + esc(b.label) + '</span><span class="v">' + esc(b.text) + '</span></span>';
    }).join('');
    el.innerHTML = ovHead('✦', t('fortuneTitle'), 'gold') +
      '<span class="ov-body"><span class="ovc-fx">' +
        scoreBadge(r.total, 'ov-score', 'ovFxGrad') +
        '<span class="ovc-fx-sign' + (S.profile ? ' has-bd' : '') + '">' + signHtml + '<span class="ovc-grade">' + esc(nm(g.label)) + '</span></span>' +
        '<span class="ovc-fx-list">' + bullets + '</span>' +
      '</span></span>';
    if (btn) btn.setAttribute('aria-label', t('fortuneTitle') + ': ' + signText + ' ' + r.total + t('scoreUnit').trim() + ' — ' + t('detailSee'));
    fitOvCards();
  }

  function renderOvIndices() {
    var el = $('#ovIndices'); if (!el) return;
    var btn = document.getElementById(CARD_OPEN_IDS.indices);
    var head = ovHead('📈', t('ovIndicesLabel'));
    var items = mergedIndices();
    if (!items.length) {
      var msg = S.snapshotErr ? t('indicesFailShort') : t('loading');
      el.innerHTML = head + '<span class="ovc-empty">' + esc(msg) + '</span>';
      if (btn) btn.setAttribute('aria-label', t('ovIndicesLabel') + ' — ' + t('detailSee'));
      fitOvCards();
      return;
    }
    var st = indicesStatus(items);
    var picked = [];
    OV_INDEX_KEYS.forEach(function (k) {
      for (var i = 0; i < items.length; i++) if (items[i].key === k) { picked.push(items[i]); break; }
    });
    items.forEach(function (it) { if (picked.length < 4 && picked.indexOf(it) < 0) picked.push(it); });
    picked = picked.slice(0, 4);
    var cells = picked.map(function (it) {
      var pct = it.changePct;
      var dir = pct > 0.0001 ? 1 : (pct < -0.0001 ? -1 : 0);
      var cls = dir > 0 ? 'up' : (dir < 0 ? 'down' : 'flat');
      var arrow = dir > 0 ? '▲' : (dir < 0 ? '▼' : '–');
      var sign = dir > 0 ? '+' : '';
      var nameObj = INDEX_NAME[it.key] || { ko: it.name, en: it.name };
      return '<span class="ovc-idx">' +
        '<span class="ovc-idx-name"><span class="cc">' + esc(it.cc || '') + '</span><span class="nm">' + esc(nm(nameObj)) + '</span></span>' +
        '<span class="chg ' + cls + '">' + arrow + ' ' + sign + Math.abs(pct).toFixed(2) + '%</span>' +
        '<span class="ovc-idx-val">' + fmtNum(it.price) + '</span>' +
      '</span>';
    }).join('');
    el.innerHTML = head +
      '<span class="ov-body"><span class="ovc-idx-grid">' + cells + '</span>' +
      '<span class="ovc-foot"><span class="' + st.cls + '">' + esc(st.text) + '</span>' +
        '<span class="ovc-seeall">' + esc(t('seeAll', { n: items.length })) + ' <span aria-hidden="true">›</span></span></span></span>';
    if (btn) btn.setAttribute('aria-label', t('ovIndicesLabel') + ' — ' + t('seeAll', { n: items.length }));
    fitOvCards();
  }

  // ───────────────────────── language menu ─────────────────────────
  function closeLangMenu() {
    var m = $('#langMenu'); var b = $('#langBtn');
    if (!m) return;
    m.hidden = true; b.setAttribute('aria-expanded', 'false');
  }
  function setLang(lang) {
    if (LANGS.indexOf(lang) < 0 || lang === S.lang) { closeLangMenu(); return; }
    S.lang = lang;
    LS.set('mp_lang', lang);
    applyI18n();
    renderFortuneChips(); renderFortune();
    if (S.weather) renderWeather();
    else if (S.weatherErr) renderWeatherError();
    else renderOvWeather();
    renderIndices();
    renderStockResults(); renderWatch();
    renderStockBar(); renderAllStocks();
    measureChrome();
    closeLangMenu();
    requestAnimationFrame(centerActiveChip);
  }

  // ───────────────────────── events ─────────────────────────
  function bindEvents() {
    document.addEventListener('click', function (e) {
      // v6: 검색 결과 / 관심종목의 [+ 관심종목] · [삭제] 버튼
      var stockAct = e.target.closest('[data-stock-act]');
      if (stockAct) {
        var sa = stockAct.getAttribute('data-stock-act');
        var sid = stockAct.getAttribute('data-id');
        if (sa === 'add') addWatch(sid); else if (sa === 'remove') removeWatch(sid);
        return;
      }

      // v7: 시장 필터 칩 · 상단 티커 칩(→ 전체 목록 카드로 스크롤) · 전체 목록 행(→ 상단 바 칩으로 이동)
      var filterBtn = e.target.closest('[data-stk-filter]');
      if (filterBtn) { setStockFilter(filterBtn.getAttribute('data-stk-filter')); return; }
      var tickChip = e.target.closest('.tick-chip');
      if (tickChip) { focusStockCard(tickChip.getAttribute('data-tick-id')); return; }
      var allRow = e.target.closest('#allStocksList .stk-row');
      if (allRow && !e.target.closest('a')) { scrollTickChipIntoView(allRow.getAttribute('data-id')); return; }

      var tabBtn = e.target.closest('.tab-btn');
      if (tabBtn) { go(tabBtn.getAttribute('data-tab')); return; }

      // v5: 운세 3단 서브탭 (오늘 · 올해 · 평생)
      var spanTab = e.target.closest('.span-tab');
      if (spanTab) {
        var sp = spanTab.getAttribute('data-span');
        if (sp && sp !== S.span) { S.span = sp; renderFortune(); }
        return;
      }

      // v5: 생년월일 [운세 보기] / [초기화]
      var bdViewBtn = e.target.closest('#bdView');
      if (bdViewBtn) {
        var bv = ($('#bdInput') && $('#bdInput').value) || '';
        if (bv) applyBirthdate(bv);
        var fb = $('#fortuneBody');
        if (fb && fb.scrollIntoView) fb.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      var bdClearBtn = e.target.closest('#bdClear');
      if (bdClearBtn) { clearBirthdate(); return; }

      // v3: 카드 순서 변경 버튼은 상세 화면으로 이동하지 않는다 (stopPropagation)
      var moveBtn = e.target.closest('.ov-move');
      if (moveBtn) {
        e.stopPropagation();
        if (!moveBtn.disabled) moveCard(moveBtn.getAttribute('data-card'), moveBtn.getAttribute('data-move') === 'up' ? -1 : 1);
        return;
      }

      var openCard = e.target.closest('[data-open]');
      if (openCard) { go(openCard.getAttribute('data-open')); return; }

      var homeBtn = e.target.closest('[data-action="home"]');
      if (homeBtn) { go('overview'); return; }

      var langOpt = e.target.closest('#langMenu [data-lang]');
      if (langOpt) { setLang(langOpt.getAttribute('data-lang')); return; }

      var langBtn = e.target.closest('#langBtn');
      if (langBtn) {
        var m = $('#langMenu');
        var open = m.hidden;
        m.hidden = !open;
        langBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        return;
      }
      if (!e.target.closest('.lang-wrap')) closeLangMenu();

      var act = e.target.closest('[data-action]');
      if (act && act.getAttribute('data-action') === 'retry-weather') { S.weather = null; S.weatherErr = false; loadWeather(); return; }

      var chip = e.target.closest('.chip');
      if (chip) {
        S.fid[S.kind] = chip.getAttribute('data-id');
        LS.set('mp_fid', S.fid);
        renderFortuneChips(); renderFortune();
        return;
      }

      var seg = e.target.closest('.seg-btn');
      if (seg) {
        var k = seg.getAttribute('data-kind');
        if (k !== S.kind) {
          S.kind = k; LS.set('mp_fkind', k);
          $$('.seg-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-kind') === k); });
          renderFortuneChips(); renderFortune();
        }
        return;
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      var m = $('#langMenu');
      if (m && !m.hidden) { closeLangMenu(); return; }
      if (S.route !== 'overview') go('overview');
    });

    // v6: 종목 검색 입력 (타이핑 즉시 자동완성)
    var ss = $('#stockSearch');
    if (ss) {
      ss.addEventListener('input', function () { S.stockQuery = ss.value; renderStockResults(); });
      ss.addEventListener('search', function () { S.stockQuery = ss.value; renderStockResults(); });
      ss.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          var res = searchStocks(S.stockQuery);
          if (res.length === 1 && S.watch.indexOf(res[0].st.id) < 0) addWatch(res[0].st.id);
        } else if (e.key === 'Escape' && ss.value) {
          e.preventDefault();
          ss.value = ''; S.stockQuery = ''; renderStockResults();
        }
      });
    }
    var scBtn = $('#stockClear');
    if (scBtn) scBtn.addEventListener('click', function () {
      if (ss) { ss.value = ''; S.stockQuery = ''; renderStockResults(); ss.focus(); }
    });

    window.addEventListener('popstate', function () { applyRoute(cleanRoute(location.hash), false); });
    window.addEventListener('hashchange', function () { applyRoute(cleanRoute(location.hash), false); });

    $('#citySelect').addEventListener('change', function (e) {
      var v = e.target.value;
      if (v === 'geo') { if (S.customLoc) { S.weather = null; S.weatherErr = false; loadWeather(); syncNativeCity(); } return; }
      S.customLoc = null; LS.set('mp_geo', null);
      S.cityId = v; LS.set('mp_city', v);
      S.weather = null; S.weatherErr = false; loadWeather(); syncNativeCity();
    });

    $('#geoBtn').addEventListener('click', function () {
      if (!navigator.geolocation) return;
      var pill = $('#weatherUpdated'); pill.textContent = t('loading');
      navigator.geolocation.getCurrentPosition(function (p) {
        S.customLoc = { lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4) };
        LS.set('mp_geo', S.customLoc);
        buildCitySelect();
        S.weather = null; S.weatherErr = false; loadWeather(); syncNativeCity();
      }, function () {
        pill.textContent = t('locDenied');
      }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 });
    });

    $('#refreshWeather').addEventListener('click', function () { loadWeather(); });

    // v5: 생년월일 날짜 선택 즉시 기기에 저장(localStorage) + 운세 갱신
    var bdInputEl = $('#bdInput');
    if (bdInputEl) {
      bdInputEl.addEventListener('change', function () {
        var v = bdInputEl.value;
        if (v && F5.parseBirth(v)) applyBirthdate(v);
      });
    }

    $('#liveSave').addEventListener('click', function () {
      S.liveCfg = { provider: $('#liveProvider').value, key: ($('#liveKey').value || '').trim() };
      LS.set('mp_live', S.liveCfg);
      S.stockLive = {}; S.stockLiveDone = {}; S.stockLiveMsg = ''; S.stockLiveErr = false;
      fetchLive();
      if (!S.watch.length) { renderStockResults(); renderWatch(); }
    });
    $('#liveClear').addEventListener('click', function () {
      S.liveCfg = { provider: $('#liveProvider').value, key: '' };
      LS.set('mp_live', S.liveCfg);
      $('#liveKey').value = '';
      S.live = []; S.liveMode = 'snapshot'; S.liveStatus = ''; S.liveStatusErr = false;
      S.stockLive = {}; S.stockLiveDone = {}; S.stockLiveMsg = ''; S.stockLiveErr = false;
      renderIndices();
      renderStockResults(); renderWatch();
      renderStockBar(); renderAllStocks();
    });

    // v3: ▲ / ▼ 카드 이동 버튼 — 직접 리스너에서 stopPropagation 해서 카드 열기 클릭과 절대 섞이지 않게 한다
    $$('.ov-move').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (b.disabled) return;
        moveCard(b.getAttribute('data-card'), b.getAttribute('data-move') === 'up' ? -1 : 1);
      });
    });

    var resizeT = 0;
    window.addEventListener('resize', function () {
      clearTimeout(resizeT);
      resizeT = setTimeout(function () { fitOvCards(); measureChrome(); }, 80);
    });
  }

  function registerSW() {
    var okProto = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if ('serviceWorker' in navigator && okProto) {
      var doReg = function () { navigator.serviceWorker.register('sw.js').catch(function () {}); };
      // init() awaits network fetches, so the window 'load' event may already have fired by now.
      if (document.readyState === 'complete') doReg();
      else window.addEventListener('load', doReg);
    }
  }

  async function init() {
    applyI18n();
    syncKindSeg();
    bindEvents();
    applyCardOrder();
    refreshMoveButtons();
    renderFortuneChips();
    renderFortune();
    renderOvWeather();
    renderOvIndices();
    syncNativeCity();
    measureChrome();
    if (typeof ResizeObserver === 'function') {
      try {
        var chromeRO = new ResizeObserver(function () { measureChrome(); });
        var tbEl = document.querySelector('.topbar'); if (tbEl) chromeRO.observe(tbEl);
        var barEl = $('#stockBar'); if (barEl) chromeRO.observe(barEl);
      } catch (e) {}
    }

    var startRoute = initialRoute();
    // Normalize legacy ./?tab=weather links (old shortcuts) to ./#weather
    var hasTabParam = false;
    try { hasTabParam = new URLSearchParams(location.search).has('tab'); } catch (e) {}
    if (hasTabParam || (location.hash && location.hash !== hashFor(startRoute))) {
      try { history.replaceState({ route: startRoute }, '', location.pathname + hashFor(startRoute)); } catch (e) {}
    }
    applyRoute(startRoute, true);

    await loadWeather();
    await loadSnapshot();
    await loadStocks();
    if (S.liveCfg && S.liveCfg.key) {
      // 관심종목(적은 수)을 먼저 시도해 무료 키의 분당 호출 한도를 아끼고, 그 다음 지수 7개를 부른다.
      if (S.watch.length && stockIndex) await fetchStockLive();
      fetchLive();
    }
    setInterval(function () { if (document.visibilityState === 'visible') loadWeather(); }, 10 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && Date.now() - S.weatherAt > 10 * 60 * 1000) loadWeather();
    });
    registerSW();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
