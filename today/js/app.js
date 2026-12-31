/* 오늘한눈 / DaySnap / HoyEnUno / 今日ひとめ / 今日一览 — app logic (vanilla JS, no external deps) */
(function () {
  'use strict';

  var F = window.MPFortune, T = window.MPI18N;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var LANGS = ['ko', 'en', 'es', 'ja', 'zh'];
  var LOCALE = { ko: 'ko-KR', en: 'en-US', es: 'es-ES', ja: 'ja-JP', zh: 'zh-CN' };
  var HTML_LANG = { ko: 'ko', en: 'en', es: 'es', ja: 'ja', zh: 'zh-CN' };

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

  var storedLang = LS.get('mp_lang', 'ko');
  var S = {
    lang: LANGS.indexOf(storedLang) >= 0 ? storedLang : 'ko',
    tab: 'weather',
    cityId: LS.get('mp_city', 'goyang'),
    customLoc: LS.get('mp_geo', null),
    kind: LS.get('mp_fkind', 'zodiac') === 'animal' ? 'animal' : 'zodiac',
    fid: LS.get('mp_fid', { zodiac: 'capricorn', animal: 'dog' }),
    weather: null, weatherAt: 0, fromCache: false, weatherKey: '',
    snapshot: null,
    live: [], liveMode: 'snapshot', liveCfg: LS.get('mp_live', { provider: 'twelvedata', key: '' }) || { provider: 'twelvedata', key: '' },
    liveStatus: '', liveStatusErr: false, liveAt: 0
  };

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
    $('#appName').textContent = t('appName');
    $('#tagline').textContent = t('tagline');
    $('#adSlotText').textContent = t('adSlot');
    $('#langBtn').textContent = S.lang.toUpperCase() + ' ▾';
    $$('#langMenu [data-lang]').forEach(function (b) {
      var on = b.getAttribute('data-lang') === S.lang;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    renderHeaderDate();
    buildCitySelect();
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

  // ───────────────────────── tabs ─────────────────────────
  function setTab(tab) {
    S.tab = tab;
    $$('.tab-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === tab); });
    $$('.panel').forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-panel') === tab); });
    if (tab === 'fortune') requestAnimationFrame(centerActiveChip);
    try { if (window.AndroidBridge && AndroidBridge.onTabChanged) AndroidBridge.onTabChanged(tab); } catch (e) {}
    if (window.matchMedia && window.matchMedia('(max-width: 1023px)').matches) window.scrollTo({ top: 0, behavior: 'smooth' });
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
    if (!S.weather) $('#weatherBody').innerHTML = '<div class="skeleton">' + esc(t('loading')) + '</div>';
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
      S.weather = data; S.weatherAt = Date.now(); S.fromCache = false;
      LS.set('mp_wx_cache', { key: S.weatherKey, at: S.weatherAt, data: data });
      renderWeather();
    } catch (e) {
      var cache = LS.get('mp_wx_cache', null);
      if (cache && cache.key === S.weatherKey && cache.data) {
        S.weather = cache.data; S.weatherAt = cache.at; S.fromCache = true; renderWeather();
      } else {
        S.weather = null; S.weatherAt = 0; renderWeatherError();
      }
    }
    $('#refreshWeather').disabled = false;
  }

  function renderWeatherError() {
    $('#weatherUpdated').textContent = '';
    $('#weatherBody').innerHTML = '<div class="error-box">' + esc(t('weatherError')) +
      '<br><button class="btn small" type="button" data-action="retry-weather">' + esc(t('retry')) + '</button></div>';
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
    var html =
      '<div class="wx-hero">' +
        '<div>' +
          '<div class="wx-place">' + esc(place) + '</div>' +
          '<div class="wx-temp-row"><span class="wx-temp">' + Math.round(cur.temperature_2m) + '°</span><span class="wx-unit">C</span></div>' +
          '<div class="wx-desc">' + esc(wmoText(code)) + '</div>' +
          '<div class="wx-feels">' + esc(t('feels')) + ' ' + Math.round(cur.apparent_temperature) + '°</div>' +
        '</div>' +
        '<div class="wx-emoji" aria-hidden="true">' + wmoEmoji(code, isDay) + '</div>' +
      '</div>' +
      '<div class="stats">' +
        '<div class="stat"><div class="k">' + esc(t('rainNow')) + '</div><div class="v">' + (popNow === null ? '—' : popNow + '%') + '</div></div>' +
        '<div class="stat"><div class="k">' + esc(t('humidity')) + '</div><div class="v">' + Math.round(cur.relative_humidity_2m) + '%</div></div>' +
        '<div class="stat"><div class="k">' + esc(t('wind')) + '</div><div class="v">' + (Math.round(cur.wind_speed_10m * 10) / 10) + ' m/s</div></div>' +
      '</div>' +
      '<div class="sub-title">' + esc(t('hourly')) + '</div>' +
      '<div class="hourly">' + hourlyHtml + '</div>' +
      '<div class="sub-title">' + esc(t('daily')) + '</div>' +
      '<div class="daily">' + dailyHtml + '</div>' +
      (S.fromCache ? '<p class="cached-note">' + esc(t('cachedNote', { time: hhmm(S.weatherAt) })) + '</p>' : '');

    $('#weatherBody').innerHTML = html;
    $('#weatherUpdated').textContent = t('updated') + ' ' + hhmm(S.weatherAt);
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

  function renderFortune() {
    var item = fortuneItem();
    var dateKey = F.dateKeyOf(new Date());
    var r = F.compute(dateKey, S.kind, item.id);
    var g = F.grade(r.total);
    var info = S.kind === 'zodiac' ? F.ZODIAC_INFO[item.id] : F.ANIMAL_INFO[item.id];
    var trait = S.kind === 'zodiac' ? F.ZODIAC_TRAIT[item.id] : null;

    var R = 42, C = 2 * Math.PI * R;
    var off = C * (1 - r.total / 100);

    var rows = [
      { k: t('money'), v: r.money },
      { k: t('love'), v: r.love },
      { k: t('health'), v: r.health }
    ].map(function (x) {
      return '<div class="score-row"><span class="k">' + esc(x.k) + '</span><span class="bar"><i style="width:' + x.v + '%"></i></span><span class="v">' + x.v + '</span></div>';
    }).join('');

    var sub = nm(item.name) + (trait ? ' · ' + t('keyword') + ' ' + nm(trait) : '') + ' · ' + dateKey;

    var html =
      '<div class="fx-card">' +
        '<div class="ring-wrap">' +
          '<svg width="100" height="100" viewBox="0 0 100 100" aria-hidden="true">' +
            '<defs><linearGradient id="fxGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22c58b"/><stop offset="1" stop-color="#f2c14e"/></linearGradient></defs>' +
            '<circle cx="50" cy="50" r="' + R + '" fill="none" stroke="rgba(255,255,255,.09)" stroke-width="8"/>' +
            '<circle cx="50" cy="50" r="' + R + '" fill="none" stroke="url(#fxGrad)" stroke-width="8" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/>' +
          '</svg>' +
          '<div class="ring-center"><span class="ring-score">' + r.total + '</span><span class="ring-label">' + esc(t('total')) + ' · ' + esc(nm(g.label)) + '</span></div>' +
        '</div>' +
        '<div class="fx-main">' +
          '<div class="fx-sign">' + item.emoji + ' ' + esc(nm(item.name)) + '</div>' +
          '<div class="fx-headline">' + esc(nm(info)) + '</div>' +
          '<div class="fx-sub">' + esc(sub) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="scores">' + rows + '</div>' +
      '<div class="lucky">' +
        '<div class="lucky-item"><span class="lucky-swatch" style="background:' + r.luckyColor.hex + '"></span><div><div class="lk">' + esc(t('luckyColor')) + '</div><div class="lv">' + esc(nm(r.luckyColor.name)) + '</div></div></div>' +
        '<div class="lucky-item"><span class="lucky-num">' + r.luckyNumber + '</span><div><div class="lk">' + esc(t('luckyNumber')) + '</div><div class="lv">' + r.luckyNumber + '</div></div></div>' +
      '</div>' +
      '<div class="advice"><div class="ak">' + esc(t('advice')) + '</div><div class="av">' + esc(nm(r.advice)) + '</div></div>';

    $('#fortuneBody').innerHTML = html;
    var pillFmt = new Intl.DateTimeFormat(LOCALE[S.lang], { month: 'short', day: 'numeric' });
    $('#fortuneDatePill').textContent = pillFmt.format(new Date());
    syncNativeFortune();
  }

  function syncNativeFortune() {
    try {
      if (window.AndroidBridge && AndroidBridge.setFortuneSign) AndroidBridge.setFortuneSign(S.kind, S.fid[S.kind]);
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
    } catch (e) {
      S.snapshot = S.snapshot || null;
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

  function renderIndices() {
    var items = mergedIndices();
    var badge = $('#indicesBadge');
    var note = $('#indicesNote');
    var body = $('#indicesBody');
    if (!items.length) {
      body.innerHTML = '<div class="error-box">' + esc(S.lang === 'ko' ? '지수 데이터를 불러오지 못했어요.' : (S.lang === 'ja' ? '指数データを読み込めませんでした。' : (S.lang === 'zh' ? '无法加载指数数据。' : (S.lang === 'es' ? 'No se pudieron cargar los índices.' : 'Could not load index data.')))) + '</div>';
      return;
    }
    var liveCount = items.filter(function (x) { return x.live; }).length;
    if (liveCount === 0) { badge.textContent = t('delayedBadge'); badge.className = 'pill muted'; note.textContent = t('snapshotNote'); }
    else if (liveCount === items.length) { badge.textContent = t('liveBadge'); badge.className = 'pill'; note.textContent = t('liveNote', { provider: S.liveCfg.provider === 'finnhub' ? 'Finnhub' : 'Twelve Data', time: hhmm(S.liveAt) }); }
    else { badge.textContent = t('partialBadge'); badge.className = 'pill gold'; note.textContent = t('liveNote', { provider: S.liveCfg.provider === 'finnhub' ? 'Finnhub' : 'Twelve Data', time: hhmm(S.liveAt) }); }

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
      html += '<div class="idx-card">' +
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

    var st = $('#liveStatus');
    if (st) { st.textContent = S.liveStatus || ''; st.className = 'live-status' + (S.liveStatusErr ? ' err' : ''); }
    var prov = $('#liveProvider'); if (prov) prov.value = S.liveCfg.provider || 'twelvedata';
    var keyEl = $('#liveKey'); if (keyEl && document.activeElement !== keyEl) keyEl.value = S.liveCfg.key || '';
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
    if (S.weather) renderWeather(); else if (S.weatherAt === 0 && $('#weatherBody').querySelector('.error-box')) renderWeatherError();
    renderIndices();
    closeLangMenu();
  }

  // ───────────────────────── events ─────────────────────────
  function bindEvents() {
    document.addEventListener('click', function (e) {
      var tabBtn = e.target.closest('.tab-btn');
      if (tabBtn) { setTab(tabBtn.getAttribute('data-tab')); return; }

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
      if (act && act.getAttribute('data-action') === 'retry-weather') { S.weather = null; loadWeather(); return; }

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

    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLangMenu(); });

    $('#citySelect').addEventListener('change', function (e) {
      var v = e.target.value;
      if (v === 'geo') { if (S.customLoc) { S.weather = null; loadWeather(); syncNativeCity(); } return; }
      S.customLoc = null; LS.set('mp_geo', null);
      S.cityId = v; LS.set('mp_city', v);
      S.weather = null; loadWeather(); syncNativeCity();
    });

    $('#geoBtn').addEventListener('click', function () {
      if (!navigator.geolocation) return;
      var pill = $('#weatherUpdated'); pill.textContent = t('loading');
      navigator.geolocation.getCurrentPosition(function (p) {
        S.customLoc = { lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4) };
        LS.set('mp_geo', S.customLoc);
        buildCitySelect();
        S.weather = null; loadWeather(); syncNativeCity();
      }, function () {
        pill.textContent = t('locDenied');
      }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 });
    });

    $('#refreshWeather').addEventListener('click', function () { loadWeather(); });

    $('#liveSave').addEventListener('click', function () {
      S.liveCfg = { provider: $('#liveProvider').value, key: ($('#liveKey').value || '').trim() };
      LS.set('mp_live', S.liveCfg);
      fetchLive();
    });
    $('#liveClear').addEventListener('click', function () {
      S.liveCfg = { provider: $('#liveProvider').value, key: '' };
      LS.set('mp_live', S.liveCfg);
      $('#liveKey').value = '';
      S.live = []; S.liveMode = 'snapshot'; S.liveStatus = ''; S.liveStatusErr = false;
      renderIndices();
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
    $$('.seg-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-kind') === S.kind); });
    bindEvents();
    renderFortuneChips();
    renderFortune();
    syncNativeCity();
    var qt = '';
    try { qt = new URLSearchParams(location.search).get('tab') || ''; } catch (e) {}
    setTabInitial(qt === 'fortune' || qt === 'indices' ? qt : 'weather');
    await loadWeather();
    await loadSnapshot();
    if (S.liveCfg && S.liveCfg.key) fetchLive();
    setInterval(function () { if (document.visibilityState === 'visible') loadWeather(); }, 10 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && Date.now() - S.weatherAt > 10 * 60 * 1000) loadWeather();
    });
    registerSW();
  }

  function setTabInitial(tab) {
    S.tab = tab;
    $$('.tab-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === tab); });
    $$('.panel').forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-panel') === tab); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
