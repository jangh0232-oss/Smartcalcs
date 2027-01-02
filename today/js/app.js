/* 데이스냅 / DaySnap / DaySnap / DaySnap / DaySnap / DaySnap / DaySnap / DaySnap / DaySnap / DaySnap — app logic (vanilla JS, no external deps)
 * v15: 15 languages (id ms th vi my fil added) + device-region auto detection (timezone · currency · headline indices · default city · country news edition).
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
 *     highlights that stock's card in the list.
 * v8: stock detail screen (#stock/<id>) — brokerage-style daily candlestick chart (candle/line toggle),
 *     MA5/20/60 overlay (legend toggle), right price axis + dashed grid + high/low markers, volume bars
 *     with max tick, touch/mouse crosshair readout (date · O · H · L · C · volume), 1M/3M/6M/1Y periods,
 *     6 key stats, honest daily-history source note + 3 live links. Entry from ticker chips, search results,
 *     watchlist rows and the all-stocks list. The 3rd home card gets a [Indices | My stocks] toggle that shows
 *     up to 4 watchlist stocks in the 2x2 grid (localStorage['morning_pulse_home_market_mode']).
 * v9: weather precipitation probability (%) on every hourly card and every daily (today ~ day 7) row from
 *     Open-Meteo hourly.precipitation_probability / daily.precipitation_probability_max — each badge shows an
 *     icon + % (❄️ snow when <= 0°C or a snow WMO code, 🌧️ >=50%, 🌦️ 20-49%, 💧 0-19%; '—' only when the API
 *     returns null). The weather hero also gets a chip with today's max precipitation probability.
 * v10: "오늘의 뉴스" card between weather and fortune on the overview (headline preview 1~2 single-line items
 *     + "see more ›"), opening the full-screen #view-news list (category chips · refresh · cached/stale badge ·
 *     headline links to the publisher in a new tab / system browser). Headlines come from today/data/news.json
 *     (Google News RSS, built by build_news_json.py — no API key, no CORS proxy, 0 cost). The card joins the
 *     ▲/▼ reorder keys, and the app now speaks 9 languages (ko en es ja zh fr de ru hi) with first-run device
 *     language auto-detection (saved manual choice in localStorage 'mp_lang' always wins). */
(function () {
  'use strict';

  var F = window.MPFortune, F5 = window.MPFortune5, T = window.MPI18N;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var LANGS = ['ko', 'en', 'es', 'ja', 'zh', 'fr', 'de', 'ru', 'hi', 'id', 'ms', 'th', 'vi', 'my', 'fil', 'pt', 'ar', 'sw', 'am', 'nl', 'it', 'pl', 'uk', 'ro', 'cs', 'el', 'sv'];
  var DEFAULT_LANG = 'en'; // 기기 언어가 15개 중 어디에도 없을 때 (외국 사용자 기준)
  var LOCALE = { ko: 'ko-KR', en: 'en-US', es: 'es-ES', ja: 'ja-JP', zh: 'zh-CN', fr: 'fr-FR', de: 'de-DE', ru: 'ru-RU', hi: 'hi-IN', id: 'id-ID', ms: 'ms-MY', th: 'th-TH', vi: 'vi-VN', my: 'my-MM', fil: 'fil-PH', pt: 'pt-BR', ar: 'ar-EG', sw: 'sw-KE', am: 'am-ET', nl: 'nl-NL', it: 'it-IT', pl: 'pl-PL', uk: 'uk-UA', ro: 'ro-RO', cs: 'cs-CZ', el: 'el-GR', sv: 'sv-SE' };
  var HTML_LANG = { ko: 'ko', en: 'en', es: 'es', ja: 'ja', zh: 'zh-CN', fr: 'fr', de: 'de', ru: 'ru', hi: 'hi', id: 'id', ms: 'ms', th: 'th', vi: 'vi', my: 'my', fil: 'fil', pt: 'pt', ar: 'ar', sw: 'sw', am: 'am', nl: 'nl', it: 'it', pl: 'pl', uk: 'uk', ro: 'ro', cs: 'cs', el: 'el', sv: 'sv' };
  var LEGACY_LANG = { 'in': 'id', tl: 'fil', bur: 'my' }; // 옛 코드(in=인도네시아어, tl=필리핀어)
  var DETAIL_ROUTES = ['weather', 'fortune', 'news', 'indices'];

  // v10: 첫 실행(저장된 선택 없음) 때만 기기/브라우저 언어(navigator.languages → navigator.language)를 본다.
  // 한 번이라도 KO▾ 메뉴에서 직접 고르면 setLang()이 localStorage 'mp_lang'에 저장하고, 그 선택이 계속 우선한다.
  function detectDeviceLang() {
    var list = [];
    try { if (navigator.languages && navigator.languages.length) list = Array.prototype.slice.call(navigator.languages); } catch (e) {}
    try { if (!list.length && navigator.language) list = [navigator.language]; } catch (e) {}
    for (var i = 0; i < list.length; i++) {
      var code = String(list[i] || '').toLowerCase().replace('_', '-').split('-')[0];
      code = LEGACY_LANG[code] || code;
      if (LANGS.indexOf(code) >= 0) return code;
    }
    return DEFAULT_LANG;
  }

  // v15: 기기 지역(국가) 자동 감지 → 나라별 시간대·통화·대표 지수·기본 도시·뉴스 에디션.
  //   navigator.languages 의 지역 코드(en-PH, id-ID, th-TH …)를 먼저 보고, 없으면 기기 시간대(Intl)로 찾는다.
  //   둘 다 없으면 언어의 대표 국가(LANG_HOME)를 쓴다.
  var REGIONS = {
    KR: { tz: 'Asia/Seoul', cur: 'KRW', city: 'goyang', top: ['KOSPI', 'SP500', 'NASDAQ', 'NIKKEI'] },
    US: { tz: 'America/New_York', cur: 'USD', city: 'newyork', top: ['SP500', 'NASDAQ', 'DOW', 'NIKKEI'] },
    JP: { tz: 'Asia/Tokyo', cur: 'JPY', city: 'tokyo', top: ['NIKKEI', 'SP500', 'NASDAQ', 'HANGSENG'] },
    CN: { tz: 'Asia/Shanghai', cur: 'CNY', city: 'beijing', top: ['HANGSENG', 'SHANGHAI', 'SP500', 'NIKKEI'] },
    IN: { tz: 'Asia/Kolkata', cur: 'INR', city: 'newdelhi', top: ['SENSEX', 'NIFTY', 'SP500', 'NIKKEI'] },
    GB: { tz: 'Europe/London', cur: 'GBP', city: 'london', top: ['FTSE', 'SP500', 'DAX', 'NIKKEI'] },
    DE: { tz: 'Europe/Berlin', cur: 'EUR', city: 'berlin', top: ['DAX', 'STOXX50E', 'SP500', 'NIKKEI'] },
    FR: { tz: 'Europe/Paris', cur: 'EUR', city: 'paris', top: ['CAC', 'DAX', 'STOXX50E', 'SP500'] },
    ES: { tz: 'Europe/Madrid', cur: 'EUR', city: 'madrid', top: ['IBEX', 'STOXX50E', 'DAX', 'SP500'] },
    RU: { tz: 'Europe/Moscow', cur: 'RUB', city: 'moscow', top: ['STOXX50E', 'DAX', 'SP500', 'NIKKEI'] },
    ID: { tz: 'Asia/Jakarta', cur: 'IDR', city: 'jakarta', top: ['IDX', 'SP500', 'NIKKEI', 'HANGSENG'] },
    MY: { tz: 'Asia/Kuala_Lumpur', cur: 'MYR', city: 'kualalumpur', top: ['KLCI', 'SP500', 'NIKKEI', 'HANGSENG'] },
    TH: { tz: 'Asia/Bangkok', cur: 'THB', city: 'bangkok', top: ['SET', 'SP500', 'NIKKEI', 'HANGSENG'] },
    VN: { tz: 'Asia/Ho_Chi_Minh', cur: 'VND', city: 'hanoi', top: ['VNINDEX', 'SP500', 'NIKKEI', 'HANGSENG'] },
    MM: { tz: 'Asia/Yangon', cur: 'MMK', city: 'yangon', top: ['NIKKEI', 'SET', 'SP500', 'HANGSENG'] },
    PH: { tz: 'Asia/Manila', cur: 'PHP', city: 'manila', top: ['PSEI', 'SP500', 'NIKKEI', 'HANGSENG'], news: { en: 'en-ph' } },
    // ── v16: 아프리카 32 · 남미+멕시코 14 · 유럽 10 ──
    NG: { tz: "Africa/Lagos", cur: "NGN", city: "lagos", top: ['JSE', 'FTSE', 'SP500', 'DAX'], news: { en: "en-ng" } },
    ET: { tz: "Africa/Addis_Ababa", cur: "ETB", city: "addisababa", top: ['JSE', 'SP500', 'FTSE', 'DAX'], news: { am: "am-et" } },
    EG: { tz: "Africa/Cairo", cur: "EGP", city: "cairo", top: ['EGX30', 'SP500', 'FTSE', 'DAX'], news: { ar: "ar-eg" } },
    CD: { tz: "Africa/Kinshasa", cur: "CDF", city: "kinshasa", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { fr: "fr-cd" } },
    TZ: { tz: "Africa/Dar_es_Salaam", cur: "TZS", city: "daressalaam", top: ['JSE', 'SP500', 'FTSE', 'DAX'], news: { sw: "sw-tz" } },
    ZA: { tz: "Africa/Johannesburg", cur: "ZAR", city: "johannesburg", top: ['JSE', 'FTSE', 'SP500', 'DAX'], news: { en: "en-za" } },
    KE: { tz: "Africa/Nairobi", cur: "KES", city: "nairobi", top: ['JSE', 'SP500', 'FTSE', 'DAX'], news: { sw: "sw-ke" } },
    SD: { tz: "Africa/Khartoum", cur: "SDG", city: "khartoum", top: ['EGX30', 'SP500', 'FTSE', 'DAX'], news: { ar: "ar-sd" } },
    UG: { tz: "Africa/Kampala", cur: "UGX", city: "kampala", top: ['JSE', 'SP500', 'FTSE', 'DAX'], news: { en: "en-ug" } },
    DZ: { tz: "Africa/Algiers", cur: "DZD", city: "algiers", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { ar: "ar-dz" } },
    AO: { tz: "Africa/Luanda", cur: "AOA", city: "luanda", top: ['BVSP', 'SP500', 'FTSE', 'DAX'], news: { pt: "pt-ao" } },
    MA: { tz: "Africa/Casablanca", cur: "MAD", city: "casablanca", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { ar: "ar-ma" } },
    MZ: { tz: "Africa/Maputo", cur: "MZN", city: "maputo", top: ['JSE', 'SP500', 'FTSE', 'DAX'], news: { pt: "pt-mz" } },
    GH: { tz: "Africa/Accra", cur: "GHS", city: "accra", top: ['JSE', 'FTSE', 'SP500', 'DAX'], news: { en: "en-gh" } },
    MG: { tz: "Indian/Antananarivo", cur: "MGA", city: "antananarivo", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { fr: "fr-mg" } },
    CI: { tz: "Africa/Abidjan", cur: "XOF", city: "abidjan", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { fr: "fr-ci" } },
    CM: { tz: "Africa/Douala", cur: "XAF", city: "douala", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { fr: "fr-cm" } },
    NE: { tz: "Africa/Niamey", cur: "XOF", city: "niamey", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { fr: "fr-ne" } },
    ML: { tz: "Africa/Bamako", cur: "XOF", city: "bamako", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { fr: "fr-ml" } },
    BF: { tz: "Africa/Ouagadougou", cur: "XOF", city: "ouagadougou", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { fr: "fr-bf" } },
    MW: { tz: "Africa/Blantyre", cur: "MWK", city: "lilongwe", top: ['JSE', 'SP500', 'FTSE', 'DAX'], news: { en: "en-mw" } },
    ZM: { tz: "Africa/Lusaka", cur: "ZMW", city: "lusaka", top: ['JSE', 'SP500', 'FTSE', 'DAX'], news: { en: "en-zm" } },
    TD: { tz: "Africa/Ndjamena", cur: "XAF", city: "ndjamena", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { fr: "fr-td" } },
    SO: { tz: "Africa/Mogadishu", cur: "SOS", city: "mogadishu", top: ['EGX30', 'SP500', 'FTSE', 'DAX'], news: { ar: "ar-so", en: "en-so" } },
    SN: { tz: "Africa/Dakar", cur: "XOF", city: "dakar", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { fr: "fr-sn" } },
    ZW: { tz: "Africa/Harare", cur: "USD", city: "harare", top: ['JSE', 'SP500', 'FTSE', 'DAX'], news: { en: "en-zw" } },
    GN: { tz: "Africa/Conakry", cur: "GNF", city: "conakry", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { fr: "fr-gn" } },
    BJ: { tz: "Africa/Porto-Novo", cur: "XOF", city: "cotonou", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { fr: "fr-bj" } },
    RW: { tz: "Africa/Kigali", cur: "RWF", city: "kigali", top: ['JSE', 'SP500', 'FTSE', 'DAX'], news: { en: "en-rw" } },
    BI: { tz: "Africa/Bujumbura", cur: "BIF", city: "bujumbura", top: ['JSE', 'SP500', 'FTSE', 'DAX'], news: { fr: "fr-bi" } },
    SS: { tz: "Africa/Juba", cur: "SSP", city: "juba", top: ['JSE', 'SP500', 'FTSE', 'DAX'], news: { en: "en-ss" } },
    TN: { tz: "Africa/Tunis", cur: "TND", city: "tunis", top: ['CAC', 'SP500', 'FTSE', 'DAX'], news: { ar: "ar-tn" } },
    BR: { tz: "America/Sao_Paulo", cur: "BRL", city: "saopaulo", top: ['BVSP', 'SP500', 'NASDAQ', 'DOW'], news: { pt: "pt-br" } },
    MX: { tz: "America/Mexico_City", cur: "MXN", city: "mexicocity", top: ['MXX', 'SP500', 'NASDAQ', 'DOW'], news: { es: "es-mx" } },
    AR: { tz: "America/Argentina/Buenos_Aires", cur: "ARS", city: "buenosaires", top: ['MERV', 'SP500', 'DOW', 'BVSP'], news: { es: "es-ar" } },
    CL: { tz: "America/Santiago", cur: "CLP", city: "santiago", top: ['SP500', 'DOW', 'BVSP', 'MXX'], news: { es: "es-cl" } },
    CO: { tz: "America/Bogota", cur: "COP", city: "bogota", top: ['SP500', 'DOW', 'BVSP', 'MXX'], news: { es: "es-co" } },
    PE: { tz: "America/Lima", cur: "PEN", city: "lima", top: ['SP500', 'DOW', 'BVSP', 'MXX'], news: { es: "es-pe" } },
    VE: { tz: "America/Caracas", cur: "USD", city: "caracas", top: ['SP500', 'DOW', 'BVSP', 'MXX'], news: { es: "es-ve" } },
    EC: { tz: "America/Guayaquil", cur: "USD", city: "quito", top: ['SP500', 'DOW', 'BVSP', 'MXX'], news: { es: "es-ec" } },
    BO: { tz: "America/La_Paz", cur: "BOB", city: "lapaz", top: ['SP500', 'DOW', 'BVSP', 'MXX'], news: { es: "es-bo" } },
    PY: { tz: "America/Asuncion", cur: "PYG", city: "asuncion", top: ['SP500', 'DOW', 'BVSP', 'MXX'], news: { es: "es-py" } },
    UY: { tz: "America/Montevideo", cur: "UYU", city: "montevideo", top: ['SP500', 'DOW', 'BVSP', 'MXX'], news: { es: "es-uy" } },
    SR: { tz: "America/Paramaribo", cur: "SRD", city: "paramaribo", top: ['SP500', 'DOW', 'BVSP', 'MXX'], news: { nl: "nl-sr" } },
    GY: { tz: "America/Guyana", cur: "GYD", city: "georgetown", top: ['SP500', 'DOW', 'BVSP', 'MXX'], news: { en: "en-gy" } },
    GF: { tz: "America/Cayenne", cur: "EUR", city: "cayenne", top: ['SP500', 'DOW', 'BVSP', 'CAC'], news: { fr: "fr-gf" } },
    IT: { tz: "Europe/Rome", cur: "EUR", city: "rome", top: ['FTSEMIB', 'STOXX50E', 'DAX', 'SP500'], news: { it: "it-it" } },
    UA: { tz: "Europe/Kyiv", cur: "UAH", city: "kyiv", top: ['STOXX50E', 'DAX', 'SP500', 'FTSE'], news: { uk: "uk-ua" } },
    PL: { tz: "Europe/Warsaw", cur: "PLN", city: "warsaw", top: ['STOXX50E', 'DAX', 'SP500', 'FTSE'], news: { pl: "pl-pl" } },
    RO: { tz: "Europe/Bucharest", cur: "RON", city: "bucharest", top: ['STOXX50E', 'DAX', 'SP500', 'FTSE'], news: { ro: "ro-ro" } },
    NL: { tz: "Europe/Amsterdam", cur: "EUR", city: "amsterdam", top: ['AEX', 'STOXX50E', 'DAX', 'SP500'], news: { nl: "nl-nl" } },
    BE: { tz: "Europe/Brussels", cur: "EUR", city: "brussels", top: ['BEL20', 'STOXX50E', 'DAX', 'CAC'], news: { nl: "nl-be", fr: "fr-be" } },
    CZ: { tz: "Europe/Prague", cur: "CZK", city: "prague", top: ['STOXX50E', 'DAX', 'SP500', 'FTSE'], news: { cs: "cs-cz" } },
    GR: { tz: "Europe/Athens", cur: "EUR", city: "athens", top: ['STOXX50E', 'DAX', 'SP500', 'FTSE'], news: { el: "el-gr" } },
    PT: { tz: "Europe/Lisbon", cur: "EUR", city: "lisbon", top: ['STOXX50E', 'IBEX', 'DAX', 'SP500'], news: { pt: "pt-pt" } },
    SE: { tz: "Europe/Stockholm", cur: "SEK", city: "stockholm", top: ['OMXS30', 'STOXX50E', 'DAX', 'SP500'], news: { sv: "sv-se" } }
  };
  var LANG_HOME = { ko: 'KR', en: 'US', es: 'ES', ja: 'JP', zh: 'CN', fr: 'FR', de: 'DE', ru: 'RU', hi: 'IN', id: 'ID', ms: 'MY', th: 'TH', vi: 'VN', my: 'MM', fil: 'PH', pt: 'BR', ar: 'EG', sw: 'KE', am: 'ET', nl: 'NL', it: 'IT', pl: 'PL', uk: 'UA', ro: 'RO', cs: 'CZ', el: 'GR', sv: 'SE' };
  var TZ2REGION = {
    'Asia/Seoul': 'KR', 'Asia/Tokyo': 'JP', 'Asia/Shanghai': 'CN', 'Asia/Hong_Kong': 'CN', 'Asia/Taipei': 'CN',
    'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Jakarta': 'ID', 'Asia/Makassar': 'ID', 'Asia/Jayapura': 'ID',
    'Asia/Kuala_Lumpur': 'MY', 'Asia/Kuching': 'MY', 'Asia/Bangkok': 'TH', 'Asia/Ho_Chi_Minh': 'VN', 'Asia/Saigon': 'VN',
    'Asia/Yangon': 'MM', 'Asia/Rangoon': 'MM', 'Asia/Manila': 'PH', 'Europe/London': 'GB', 'Europe/Berlin': 'DE',
    'Europe/Paris': 'FR', 'Europe/Madrid': 'ES', 'Europe/Moscow': 'RU', 'America/New_York': 'US', 'America/Chicago': 'US',
    'America/Denver': 'US', 'America/Los_Angeles': 'US', 'America/Phoenix': 'US', 'America/Anchorage': 'US', 'Pacific/Honolulu': 'US',
    // v16 신규 지역 시간대
    "Africa/Lagos": "NG", "Africa/Addis_Ababa": "ET", "Africa/Asmara": "ET", "Africa/Cairo": "EG", "Africa/Kinshasa": "CD", "Africa/Lubumbashi": "CD", "Africa/Dar_es_Salaam": "TZ", "Africa/Johannesburg": "ZA", "Africa/Nairobi": "KE", "Africa/Khartoum": "SD", "Africa/Kampala": "UG", "Africa/Algiers": "DZ", "Africa/Luanda": "AO", "Africa/Casablanca": "MA", "Africa/El_Aaiun": "MA", "Africa/Maputo": "MZ", "Africa/Accra": "GH", "Indian/Antananarivo": "MG", "Africa/Abidjan": "CI", "Africa/Douala": "CM", "Africa/Niamey": "NE", "Africa/Bamako": "ML", "Africa/Ouagadougou": "BF", "Africa/Blantyre": "MW", "Africa/Lusaka": "ZM", "Africa/Ndjamena": "TD", "Africa/Mogadishu": "SO", "Africa/Dakar": "SN", "Africa/Harare": "ZW", "Africa/Conakry": "GN", "Africa/Porto-Novo": "BJ", "Africa/Kigali": "RW", "Africa/Bujumbura": "BI", "Africa/Juba": "SS", "Africa/Tunis": "TN", "America/Sao_Paulo": "BR", "America/Bahia": "BR", "America/Fortaleza": "BR", "America/Manaus": "BR", "America/Recife": "BR", "America/Mexico_City": "MX", "America/Monterrey": "MX", "America/Cancun": "MX", "America/Tijuana": "MX", "America/Argentina/Buenos_Aires": "AR", "America/Argentina/Cordoba": "AR", "America/Santiago": "CL", "America/Bogota": "CO", "America/Lima": "PE", "America/Caracas": "VE", "America/Guayaquil": "EC", "America/La_Paz": "BO", "America/Asuncion": "PY", "America/Montevideo": "UY", "America/Paramaribo": "SR", "America/Guyana": "GY", "America/Cayenne": "GF", "Europe/Rome": "IT", "Europe/Kyiv": "UA", "Europe/Kiev": "UA", "Europe/Warsaw": "PL", "Europe/Bucharest": "RO", "Europe/Amsterdam": "NL", "Europe/Brussels": "BE", "Europe/Prague": "CZ", "Europe/Athens": "GR", "Europe/Lisbon": "PT", "Europe/Stockholm": "SE"
  };
  function detectDeviceRegion() {
    var list = [];
    try { if (navigator.languages && navigator.languages.length) list = Array.prototype.slice.call(navigator.languages); } catch (e) {}
    try { if (!list.length && navigator.language) list = [navigator.language]; } catch (e) {}
    for (var i = 0; i < list.length; i++) {
      var parts = String(list[i] || '').toLowerCase().replace('_', '-').split('-');
      for (var j = 1; j < parts.length; j++) {
        if (parts[j].length === 2) {
          var reg = parts[j].toUpperCase();
          if (REGIONS[reg]) return reg;
          break;
        }
      }
    }
    try {
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && TZ2REGION[tz] && REGIONS[TZ2REGION[tz]]) return TZ2REGION[tz];
    } catch (e) {}
    return null;
  }
  var deviceRegion = detectDeviceRegion();
  function resolveRegion(lang) {
    if (deviceRegion && REGIONS[deviceRegion]) return deviceRegion;
    return LANG_HOME[lang] || 'US';
  }
  var SD_PERIODS = ['1M', '3M', '6M', '1Y'];
  // v19: 종목 상세는 흰 바탕 상세 화면이라 차트 색도 흰 바탕에서 읽히는 진한 색으로
  var SD_MA_DEFS = [{ k: 5, cls: 'ma5', color: '#b45309', label: 'MA5' }, { k: 20, cls: 'ma20', color: '#047857', label: 'MA20' }, { k: 60, cls: 'ma60', color: '#6d28d9', label: 'MA60' }];
  var SD_UP = '#dc2626', SD_DOWN = '#1d4ed8', SD_FLAT = '#475569';
  var HOME_MODE_KEY = 'morning_pulse_home_market_mode';

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  var CITIES = [
    { id: "goyang", names: { ko: "고양 일산", en: "Goyang Ilsan", es: "Goyang Ilsan", ja: "高陽イルサン", zh: "高阳一山", fr: "Goyang Ilsan", de: "Goyang Ilsan", ru: "Коян Ильсан", hi: "गोयांग इल्सान", id: "Goyang Ilsan", ms: "Goyang Ilsan", th: "โกยาง อิลซาน", vi: "Goyang Ilsan", my: "ဂိုယန်း အီလ်ဆန်", fil: "Goyang Ilsan" }, lat: 37.6584, lon: 126.7700 },
    { id: "seoul", names: { ko: "서울", en: "Seoul", es: "Seúl", ja: "ソウル", zh: "首尔", fr: "Séoul", de: "Seoul", ru: "Сеул", hi: "सियोल", id: "Seoul", ms: "Seoul", th: "โซล", vi: "Seoul", my: "ဆိုးလ်", fil: "Seoul" }, lat: 37.5665, lon: 126.9780 },
    { id: "busan", names: { ko: "부산", en: "Busan", es: "Busán", ja: "釜山", zh: "釜山", fr: "Pusan", de: "Busan", ru: "Пусан", hi: "बुसान", id: "Busan", ms: "Busan", th: "ปูซาน", vi: "Busan", my: "ဘူဆန်း", fil: "Busan" }, lat: 35.1796, lon: 129.0756 },
    { id: "incheon", names: { ko: "인천", en: "Incheon", es: "Incheon", ja: "仁川", zh: "仁川", fr: "Incheon", de: "Incheon", ru: "Инчхон", hi: "इंचियोन", id: "Incheon", ms: "Incheon", th: "อินชอน", vi: "Incheon", my: "အင်ချွန်း", fil: "Incheon" }, lat: 37.4563, lon: 126.7052 },
    { id: "daegu", names: { ko: "대구", en: "Daegu", es: "Daegu", ja: "大邱", zh: "大邱", fr: "Daegu", de: "Daegu", ru: "Тэгу", hi: "देगू", id: "Daegu", ms: "Daegu", th: "แทกู", vi: "Daegu", my: "တယ်ဂူ", fil: "Daegu" }, lat: 35.8714, lon: 128.6014 },
    { id: "daejeon", names: { ko: "대전", en: "Daejeon", es: "Daejeon", ja: "大田", zh: "大田", fr: "Daejeon", de: "Daejeon", ru: "Тэджон", hi: "देजॉन", id: "Daejeon", ms: "Daejeon", th: "แทจอน", vi: "Daejeon", my: "တယ်ဂျွန်း", fil: "Daejeon" }, lat: 36.3504, lon: 127.3845 },
    { id: "gwangju", names: { ko: "광주", en: "Gwangju", es: "Gwangju", ja: "光州", zh: "光州", fr: "Gwangju", de: "Gwangju", ru: "Кванджу", hi: "ग्वांगजू", id: "Gwangju", ms: "Gwangju", th: "กวางจู", vi: "Gwangju", my: "ဂွမ်းဂျူး", fil: "Gwangju" }, lat: 35.1595, lon: 126.8526 },
    { id: "tokyo", names: { ko: "도쿄", en: "Tokyo", es: "Tokio", ja: "東京", zh: "东京", fr: "Tokyo", de: "Tokio", ru: "Токио", hi: "टोक्यो", id: "Tokyo", ms: "Tokyo", th: "โตเกียว", vi: "Tokyo", my: "တိုကျို", fil: "Tokyo" }, lat: 35.6762, lon: 139.6503 },
    { id: "newyork", names: { ko: "뉴욕", en: "New York", es: "Nueva York", ja: "ニューヨーク", zh: "纽约", fr: "New York", de: "New York", ru: "Нью-Йорк", hi: "न्यूयॉर्क", id: "New York", ms: "New York", th: "นิวยอร์ก", vi: "New York", my: "နယူးယောက်", fil: "New York" }, lat: 40.7128, lon: -74.0060 },
    { id: "losangeles", names: { ko: "로스앤젤레스", en: "Los Angeles", es: "Los Ángeles", ja: "ロサンゼルス", zh: "洛杉矶", fr: "Los Angeles", de: "Los Angeles", ru: "Лос-Анджелес", hi: "लॉस एंजिल्स", id: "Los Angeles", ms: "Los Angeles", th: "ลอสแอนเจลิส", vi: "Los Angeles", my: "လော့စ်အိန်ဂျလိစ်", fil: "Los Angeles" }, lat: 34.0522, lon: -118.2437 },
    { id: "london", names: { ko: "런던", en: "London", es: "Londres", ja: "ロンドン", zh: "伦敦", fr: "Londres", de: "London", ru: "Лондон", hi: "लंदन", id: "London", ms: "London", th: "ลอนดอน", vi: "London", my: "လန်ဒန်", fil: "London" }, lat: 51.5072, lon: -0.1276 },
    { id: "paris", names: { ko: "파리", en: "Paris", es: "París", ja: "パリ", zh: "巴黎", fr: "Paris", de: "Paris", ru: "Париж", hi: "पेरिस", id: "Paris", ms: "Paris", th: "ปารีส", vi: "Paris", my: "ပါရီ", fil: "Paris" }, lat: 48.8566, lon: 2.3522 },
    { id: "beijing", names: { ko: "베이징", en: "Beijing", es: "Pekín", ja: "北京", zh: "北京", fr: "Pékin", de: "Peking", ru: "Пекин", hi: "बीजिंग", id: "Beijing", ms: "Beijing", th: "ปักกิ่ง", vi: "Bắc Kinh", my: "ပေကျင်း", fil: "Beijing" }, lat: 39.9042, lon: 116.4074 },
    { id: "hongkong", names: { ko: "홍콩", en: "Hong Kong", es: "Hong Kong", ja: "香港", zh: "香港", fr: "Hong Kong", de: "Hongkong", ru: "Гонконг", hi: "हांगकांग", id: "Hong Kong", ms: "Hong Kong", th: "ฮ่องกง", vi: "Hồng Kông", my: "ဟောင်ကောင်", fil: "Hong Kong" }, lat: 22.3193, lon: 114.1694 },
    { id: "singapore", names: { ko: "싱가포르", en: "Singapore", es: "Singapur", ja: "シンガポール", zh: "新加坡", fr: "Singapour", de: "Singapur", ru: "Сингапур", hi: "सिंगापुर", id: "Singapura", ms: "Singapura", th: "สิงคโปร์", vi: "Singapore", my: "စင်္ကာပူ", fil: "Singapore" }, lat: 1.3521, lon: 103.8198 },
    { id: "sydney", names: { ko: "시드니", en: "Sydney", es: "Sídney", ja: "シドニー", zh: "悉尼", fr: "Sydney", de: "Sydney", ru: "Сидней", hi: "सिडनी", id: "Sydney", ms: "Sydney", th: "ซิดนีย์", vi: "Sydney", my: "ဆစ်ဒနီ", fil: "Sydney" }, lat: -33.8688, lon: 151.2093 },
    { id: "newdelhi", names: { ko: "뉴델리", en: "New Delhi", es: "Nueva Delhi", ja: "ニューデリー", zh: "新德里", fr: "New Delhi", de: "Neu-Delhi", ru: "Нью-Дели", hi: "नई दिल्ली", id: "New Delhi", ms: "New Delhi", th: "นิวเดลี", vi: "New Delhi", my: "နယူးဒေလီ", fil: "New Delhi" }, lat: 28.6139, lon: 77.209 },
    { id: "berlin", names: { ko: "베를린", en: "Berlin", es: "Berlín", ja: "ベルリン", zh: "柏林", fr: "Berlin", de: "Berlin", ru: "Берлин", hi: "बर्लिन", id: "Berlin", ms: "Berlin", th: "เบอร์ลิน", vi: "Berlin", my: "ဘာလင်", fil: "Berlin" }, lat: 52.52, lon: 13.405 },
    { id: "madrid", names: { ko: "마드리드", en: "Madrid", es: "Madrid", ja: "マドリード", zh: "马德里", fr: "Madrid", de: "Madrid", ru: "Мадрид", hi: "मैड्रिड", id: "Madrid", ms: "Madrid", th: "มาดริด", vi: "Madrid", my: "မက်ဒရစ်", fil: "Madrid" }, lat: 40.4168, lon: -3.7038 },
    { id: "moscow", names: { ko: "모스크바", en: "Moscow", es: "Moscú", ja: "モスクワ", zh: "莫斯科", fr: "Moscou", de: "Moskau", ru: "Москва", hi: "मॉस्को", id: "Moskow", ms: "Moscow", th: "มอสโก", vi: "Moskva", my: "မော်စကို", fil: "Moscow" }, lat: 55.7558, lon: 37.6173 },
    { id: "jakarta", names: { ko: "자카르타", en: "Jakarta", es: "Yakarta", ja: "ジャカルタ", zh: "雅加达", fr: "Jakarta", de: "Jakarta", ru: "Джакарта", hi: "जकार्ता", id: "Jakarta", ms: "Jakarta", th: "จาการ์ตา", vi: "Jakarta", my: "ဂျကာတာ", fil: "Jakarta" }, lat: -6.2088, lon: 106.8456 },
    { id: "kualalumpur", names: { ko: "쿠알라룸푸르", en: "Kuala Lumpur", es: "Kuala Lumpur", ja: "クアラルンプール", zh: "吉隆坡", fr: "Kuala Lumpur", de: "Kuala Lumpur", ru: "Куала-Лумпур", hi: "कुआलालंपुर", id: "Kuala Lumpur", ms: "Kuala Lumpur", th: "กัวลาลัมเปอร์", vi: "Kuala Lumpur", my: "ကွာလာလမ်ပူ", fil: "Kuala Lumpur" }, lat: 3.139, lon: 101.6869 },
    { id: "bangkok", names: { ko: "방콕", en: "Bangkok", es: "Bangkok", ja: "バンコク", zh: "曼谷", fr: "Bangkok", de: "Bangkok", ru: "Бангкок", hi: "बैंकॉक", id: "Bangkok", ms: "Bangkok", th: "กรุงเทพฯ", vi: "Bangkok", my: "ဘန်ကောက်", fil: "Bangkok" }, lat: 13.7563, lon: 100.5018 },
    { id: "hanoi", names: { ko: "하노이", en: "Hanoi", es: "Hanói", ja: "ハノイ", zh: "河内", fr: "Hanoï", de: "Hanoi", ru: "Ханой", hi: "हनोई", id: "Hanoi", ms: "Hanoi", th: "ฮานอย", vi: "Hà Nội", my: "ဟနွိုင်း", fil: "Hanoi" }, lat: 21.0278, lon: 105.8342 },
    { id: "yangon", names: { ko: "양곤", en: "Yangon", es: "Yangón", ja: "ヤンゴン", zh: "仰光", fr: "Rangoun", de: "Yangon", ru: "Янгон", hi: "यांगून", id: "Yangon", ms: "Yangon", th: "ย่างกุ้ง", vi: "Yangon", my: "ရန်ကုန်", fil: "Yangon" }, lat: 16.8409, lon: 96.1735 },
    { id: "manila", names: { ko: "마닐라", en: "Manila", es: "Manila", ja: "マニラ", zh: "马尼拉", fr: "Manille", de: "Manila", ru: "Манила", hi: "मनीला", id: "Manila", ms: "Manila", th: "มะนิลา", vi: "Manila", my: "မနီလာ", fil: "Maynila" }, lat: 14.5995, lon: 120.9842 },
    // v16 신규 도시
    { id: "lagos", names: { ko: "라고스", en: "Lagos" }, lat: 6.5244, lon: 3.3792 },
    { id: "addisababa", names: { ko: "아디스아바바", en: "Addis Ababa", am: "አዲስ አበባ" }, lat: 9.025, lon: 38.7469 },
    { id: "cairo", names: { ko: "카이로", en: "Cairo", ar: "القاهرة" }, lat: 30.0444, lon: 31.2357 },
    { id: "kinshasa", names: { ko: "킨샤사", en: "Kinshasa", fr: "Kinshasa" }, lat: -4.4419, lon: 15.2663 },
    { id: "daressalaam", names: { ko: "다르에스살람", en: "Dar es Salaam", sw: "Dar es Salaam" }, lat: -6.7924, lon: 39.2083 },
    { id: "johannesburg", names: { ko: "요하네스버그", en: "Johannesburg" }, lat: -26.2041, lon: 28.0473 },
    { id: "nairobi", names: { ko: "나이로비", en: "Nairobi", sw: "Nairobi" }, lat: -1.2921, lon: 36.8219 },
    { id: "khartoum", names: { ko: "하르툼", en: "Khartoum", ar: "الخرطوم" }, lat: 15.5007, lon: 32.5599 },
    { id: "kampala", names: { ko: "캄팔라", en: "Kampala" }, lat: 0.3476, lon: 32.5825 },
    { id: "algiers", names: { ko: "알제", en: "Algiers", ar: "الجزائر" }, lat: 36.7538, lon: 3.0588 },
    { id: "luanda", names: { ko: "루안다", en: "Luanda", pt: "Luanda" }, lat: -8.839, lon: 13.2894 },
    { id: "casablanca", names: { ko: "카사블랑카", en: "Casablanca", ar: "الدار البيضاء" }, lat: 33.5731, lon: -7.5898 },
    { id: "maputo", names: { ko: "마푸투", en: "Maputo", pt: "Maputo" }, lat: -25.9692, lon: 32.5732 },
    { id: "accra", names: { ko: "아크라", en: "Accra" }, lat: 5.6037, lon: -0.187 },
    { id: "antananarivo", names: { ko: "안타나나리보", en: "Antananarivo", fr: "Antananarivo" }, lat: -18.8792, lon: 47.5079 },
    { id: "abidjan", names: { ko: "아비장", en: "Abidjan", fr: "Abidjan" }, lat: 5.3599, lon: -4.0083 },
    { id: "douala", names: { ko: "두알라", en: "Douala", fr: "Douala" }, lat: 4.0511, lon: 9.7679 },
    { id: "niamey", names: { ko: "니아메", en: "Niamey", fr: "Niamey" }, lat: 13.5116, lon: 2.1254 },
    { id: "bamako", names: { ko: "바마코", en: "Bamako", fr: "Bamako" }, lat: 12.6392, lon: -8.0029 },
    { id: "ouagadougou", names: { ko: "와가두구", en: "Ouagadougou", fr: "Ouagadougou" }, lat: 12.3714, lon: -1.5197 },
    { id: "lilongwe", names: { ko: "릴롱궤", en: "Lilongwe" }, lat: -13.9626, lon: 33.7741 },
    { id: "lusaka", names: { ko: "루사카", en: "Lusaka" }, lat: -15.3875, lon: 28.3228 },
    { id: "ndjamena", names: { ko: "은자메나", en: "N'Djamena", fr: "N'Djamena" }, lat: 12.1348, lon: 15.0557 },
    { id: "mogadishu", names: { ko: "모가디슈", en: "Mogadishu", ar: "مقديشو" }, lat: 2.0469, lon: 45.3182 },
    { id: "dakar", names: { ko: "다카르", en: "Dakar", fr: "Dakar" }, lat: 14.7167, lon: -17.4677 },
    { id: "harare", names: { ko: "하라레", en: "Harare" }, lat: -17.8252, lon: 31.0335 },
    { id: "conakry", names: { ko: "코나크리", en: "Conakry", fr: "Conakry" }, lat: 9.6412, lon: -13.5784 },
    { id: "cotonou", names: { ko: "코토누", en: "Cotonou", fr: "Cotonou" }, lat: 6.3703, lon: 2.3912 },
    { id: "kigali", names: { ko: "키갈리", en: "Kigali" }, lat: -1.9441, lon: 30.0619 },
    { id: "bujumbura", names: { ko: "부줌부라", en: "Bujumbura", fr: "Bujumbura" }, lat: -3.3614, lon: 29.3599 },
    { id: "juba", names: { ko: "주바", en: "Juba" }, lat: 4.8594, lon: 31.5713 },
    { id: "tunis", names: { ko: "튀니스", en: "Tunis", ar: "تونس" }, lat: 36.8065, lon: 10.1815 },
    { id: "saopaulo", names: { ko: "상파울루", en: "São Paulo", pt: "São Paulo" }, lat: -23.5505, lon: -46.6333 },
    { id: "mexicocity", names: { ko: "멕시코시티", en: "Mexico City", es: "Ciudad de México" }, lat: 19.4326, lon: -99.1332 },
    { id: "buenosaires", names: { ko: "부에노스아이레스", en: "Buenos Aires", es: "Buenos Aires" }, lat: -34.6037, lon: -58.3816 },
    { id: "santiago", names: { ko: "산티아고", en: "Santiago", es: "Santiago" }, lat: -33.4489, lon: -70.6693 },
    { id: "bogota", names: { ko: "보고타", en: "Bogotá", es: "Bogotá" }, lat: 4.711, lon: -74.0721 },
    { id: "lima", names: { ko: "리마", en: "Lima", es: "Lima" }, lat: -12.0464, lon: -77.0428 },
    { id: "caracas", names: { ko: "카라카스", en: "Caracas", es: "Caracas" }, lat: 10.4806, lon: -66.9036 },
    { id: "quito", names: { ko: "키토", en: "Quito", es: "Quito" }, lat: -0.1807, lon: -78.4678 },
    { id: "lapaz", names: { ko: "라파스", en: "La Paz", es: "La Paz" }, lat: -16.4897, lon: -68.1193 },
    { id: "asuncion", names: { ko: "아순시온", en: "Asunción", es: "Asunción" }, lat: -25.2637, lon: -57.5759 },
    { id: "montevideo", names: { ko: "몬테비데오", en: "Montevideo", es: "Montevideo" }, lat: -34.9011, lon: -56.1645 },
    { id: "paramaribo", names: { ko: "파라마리보", en: "Paramaribo", nl: "Paramaribo" }, lat: 5.852, lon: -55.2038 },
    { id: "georgetown", names: { ko: "조지타운", en: "Georgetown" }, lat: 6.8013, lon: -58.1551 },
    { id: "cayenne", names: { ko: "카옌", en: "Cayenne", fr: "Cayenne" }, lat: 4.9224, lon: -52.3135 },
    { id: "rome", names: { ko: "로마", en: "Rome", it: "Roma" }, lat: 41.9028, lon: 12.4964 },
    { id: "kyiv", names: { ko: "키이우", en: "Kyiv", uk: "Київ" }, lat: 50.4501, lon: 30.5234 },
    { id: "warsaw", names: { ko: "바르샤바", en: "Warsaw", pl: "Warszawa" }, lat: 52.2297, lon: 21.0122 },
    { id: "bucharest", names: { ko: "부쿠레슈티", en: "Bucharest", ro: "București" }, lat: 44.4268, lon: 26.1025 },
    { id: "amsterdam", names: { ko: "암스테르담", en: "Amsterdam", nl: "Amsterdam" }, lat: 52.3676, lon: 4.9041 },
    { id: "brussels", names: { ko: "브뤼셀", en: "Brussels", nl: "Brussel", fr: "Bruxelles" }, lat: 50.8503, lon: 4.3517 },
    { id: "prague", names: { ko: "프라하", en: "Prague", cs: "Praha" }, lat: 50.0755, lon: 14.4378 },
    { id: "athens", names: { ko: "아테네", en: "Athens", el: "Αθήνα" }, lat: 37.9838, lon: 23.7275 },
    { id: "lisbon", names: { ko: "리스본", en: "Lisbon", pt: "Lisboa" }, lat: 38.7223, lon: -9.1393 },
    { id: "stockholm", names: { ko: "스톡홀름", en: "Stockholm", sv: "Stockholm" }, lat: 59.3293, lon: 18.0686 }
  ];

  var CITY_LABEL = {
    KOSPI: { ko: '서울', en: 'Seoul', es: 'Seúl', ja: 'ソウル', zh: '首尔', fr: 'Séoul', de: 'Seoul', ru: 'Сеул', hi: 'सियोल', id: "Seoul", ms: "Seoul", th: "โซล", vi: "Seoul", my: "ဆိုးလ်", fil: "Seoul" },
    KOSDAQ: { ko: '서울', en: 'Seoul', es: 'Seúl', ja: 'ソウル', zh: '首尔', fr: 'Séoul', de: 'Seoul', ru: 'Сеул', hi: 'सियोल', id: "Seoul", ms: "Seoul", th: "โซล", vi: "Seoul", my: "ဆိုးလ်", fil: "Seoul" },
    SP500: { ko: '뉴욕', en: 'New York', es: 'Nueva York', ja: 'ニューヨーク', zh: '纽约', fr: 'New York', de: 'New York', ru: 'Нью-Йорк', hi: 'न्यूयॉर्क', id: "New York", ms: "New York", th: "นิวยอร์ก", vi: "New York", my: "နယူးယောက်", fil: "New York" },
    NASDAQ: { ko: '뉴욕', en: 'New York', es: 'Nueva York', ja: 'ニューヨーク', zh: '纽约', fr: 'New York', de: 'New York', ru: 'Нью-Йорк', hi: 'न्यूयॉर्क', id: "New York", ms: "New York", th: "นิวยอร์ก", vi: "New York", my: "နယူးယောက်", fil: "New York" },
    NIKKEI: { ko: '도쿄', en: 'Tokyo', es: 'Tokio', ja: '東京', zh: '东京', fr: 'Tokyo', de: 'Tokio', ru: 'Токио', hi: 'टोक्यो', id: "Tokyo", ms: "Tokyo", th: "โตเกียว", vi: "Tokyo", my: "တိုကျို", fil: "Tokyo" },
    HANGSENG: { ko: '홍콩', en: 'Hong Kong', es: 'Hong Kong', ja: '香港', zh: '香港', fr: 'Hong Kong', de: 'Hongkong', ru: 'Гонконг', hi: 'हांगकांग', id: "Hong Kong", ms: "Hong Kong", th: "ฮ่องกง", vi: "Hồng Kông", my: "ဟောင်ကောင်", fil: "Hong Kong" },
    DAX: { ko: '프랑크푸르트', en: 'Frankfurt', es: 'Fráncfort', ja: 'フランクフルト', zh: '法兰克福', fr: 'Francfort', de: 'Frankfurt', ru: 'Франкфурт', hi: 'फ़्रैंकफ़र्ट', id: "Frankfurt", ms: "Frankfurt", th: "แฟรงก์เฟิร์ต", vi: "Frankfurt", my: "ဖရန့်ဖါ့တ်", fil: "Frankfurt" },
    DOW: { ko: "뉴욕", en: "New York", es: "Nueva York", ja: "ニューヨーク", zh: "纽约", fr: "New York", de: "New York", ru: "Нью-Йорк", hi: "न्यूयॉर्क", id: "New York", ms: "New York", th: "นิวยอร์ก", vi: "New York", my: "နယူးယောက်", fil: "New York" },
    SENSEX: { ko: "뭄바이", en: "Mumbai", es: "Bombay", ja: "ムンバイ", zh: "孟买", fr: "Bombay", de: "Mumbai", ru: "Мумбаи", hi: "मुंबई", id: "Mumbai", ms: "Mumbai", th: "มุมไบ", vi: "Mumbai", my: "မမ်ဘိုင်း", fil: "Mumbai" },
    NIFTY: { ko: "뭄바이", en: "Mumbai", es: "Bombay", ja: "ムンバイ", zh: "孟买", fr: "Bombay", de: "Mumbai", ru: "Мумбаи", hi: "मुंबई", id: "Mumbai", ms: "Mumbai", th: "มุมไบ", vi: "Mumbai", my: "မမ်ဘိုင်း", fil: "Mumbai" },
    SHANGHAI: { ko: "상하이", en: "Shanghai", es: "Shanghái", ja: "上海", zh: "上海", fr: "Shanghai", de: "Shanghai", ru: "Шанхай", hi: "शंघाई", id: "Shanghai", ms: "Shanghai", th: "เซี่ยงไฮ้", vi: "Thượng Hải", my: "ရှန်ဟိုင်း", fil: "Shanghai" },
    FTSE: { ko: "런던", en: "London", es: "Londres", ja: "ロンドン", zh: "伦敦", fr: "Londres", de: "London", ru: "Лондон", hi: "लंदन", id: "London", ms: "London", th: "ลอนดอน", vi: "London", my: "လန်ဒန်", fil: "London" },
    CAC: { ko: "파리", en: "Paris", es: "París", ja: "パリ", zh: "巴黎", fr: "Paris", de: "Paris", ru: "Париж", hi: "पेरिस", id: "Paris", ms: "Paris", th: "ปารีส", vi: "Paris", my: "ပါရီ", fil: "Paris" },
    IBEX: { ko: "마드리드", en: "Madrid", es: "Madrid", ja: "マドリード", zh: "马德里", fr: "Madrid", de: "Madrid", ru: "Мадрид", hi: "मैड्रिड", id: "Madrid", ms: "Madrid", th: "มาดริด", vi: "Madrid", my: "မက်ဒရစ်", fil: "Madrid" },
    STOXX50E: { ko: "유럽", en: "Europe", es: "Europa", ja: "ヨーロッパ", zh: "欧洲", fr: "Europe", de: "Europa", ru: "Европа", hi: "यूरोप", id: "Eropa", ms: "Eropah", th: "ยุโรป", vi: "Châu Âu", my: "ဥရောပ", fil: "Europe" },
    IDX: { ko: "자카르타", en: "Jakarta", es: "Yakarta", ja: "ジャカルタ", zh: "雅加达", fr: "Jakarta", de: "Jakarta", ru: "Джакарта", hi: "जकार्ता", id: "Jakarta", ms: "Jakarta", th: "จาการ์ตา", vi: "Jakarta", my: "ဂျကာတာ", fil: "Jakarta" },
    KLCI: { ko: "쿠알라룸푸르", en: "Kuala Lumpur", es: "Kuala Lumpur", ja: "クアラルンプール", zh: "吉隆坡", fr: "Kuala Lumpur", de: "Kuala Lumpur", ru: "Куала-Лумпур", hi: "कुआलालंपुर", id: "Kuala Lumpur", ms: "Kuala Lumpur", th: "กัวลาลัมเปอร์", vi: "Kuala Lumpur", my: "ကွာလာလမ်ပူ", fil: "Kuala Lumpur" },
    SET: { ko: "방콕", en: "Bangkok", es: "Bangkok", ja: "バンコク", zh: "曼谷", fr: "Bangkok", de: "Bangkok", ru: "Бангкок", hi: "बैंकॉक", id: "Bangkok", ms: "Bangkok", th: "กรุงเทพฯ", vi: "Bangkok", my: "ဘန်ကောက်", fil: "Bangkok" },
    VNINDEX: { ko: "호찌민", en: "Ho Chi Minh City", es: "Ciudad Ho Chi Minh", ja: "ホーチミン", zh: "胡志明市", fr: "Hô Chi Minh-Ville", de: "Ho-Chi-Minh-Stadt", ru: "Хошимин", hi: "हो ची मिन्ह", id: "Ho Chi Minh", ms: "Ho Chi Minh", th: "โฮจิมินห์", vi: "TP. Hồ Chí Minh", my: "ဟိုချီမင်း", fil: "Ho Chi Minh" },
    PSEI: { ko: "마닐라", en: "Manila", es: "Manila", ja: "マニラ", zh: "马尼拉", fr: "Manille", de: "Manila", ru: "Манила", hi: "मनीला", id: "Manila", ms: "Manila", th: "มะนิลา", vi: "Manila", my: "မနီလာ", fil: "Maynila" },
    BVSP: { ko: "상파울루", en: "São Paulo", pt: "São Paulo" },
    MXX: { ko: "멕시코시티", en: "Mexico City", es: "Ciudad de México" },
    MERV: { ko: "부에노스아이레스", en: "Buenos Aires", es: "Buenos Aires" },
    EGX30: { ko: "카이로", en: "Cairo", ar: "القاهرة" },
    JSE: { ko: "요하네스버그", en: "Johannesburg" },
    FTSEMIB: { ko: "밀라노", en: "Milan", it: "Milano" },
    AEX: { ko: "암스테르담", en: "Amsterdam", nl: "Amsterdam" },
    BEL20: { ko: "브뤼셀", en: "Brussels", nl: "Brussel", fr: "Bruxelles" },
    OMXS30: { ko: "스톡홀름", en: "Stockholm", sv: "Stockholm" }
  };

  var INDEX_NAME = {
    KOSPI: { ko: '코스피', en: 'KOSPI', es: 'KOSPI', ja: 'KOSPI', zh: 'KOSPI', fr: 'KOSPI', de: 'KOSPI', ru: 'KOSPI', hi: 'KOSPI', id: "KOSPI", ms: "KOSPI", th: "KOSPI", vi: "KOSPI", my: "KOSPI", fil: "KOSPI" },
    KOSDAQ: { ko: '코스닥', en: 'KOSDAQ', es: 'KOSDAQ', ja: 'KOSDAQ', zh: 'KOSDAQ', fr: 'KOSDAQ', de: 'KOSDAQ', ru: 'KOSDAQ', hi: 'KOSDAQ', id: "KOSDAQ", ms: "KOSDAQ", th: "KOSDAQ", vi: "KOSDAQ", my: "KOSDAQ", fil: "KOSDAQ" },
    SP500: { ko: 'S&P 500', en: 'S&P 500', es: 'S&P 500', ja: 'S&P 500', zh: '标普500', fr: 'S&P 500', de: 'S&P 500', ru: 'S&P 500', hi: 'S&P 500', id: "S&P 500", ms: "S&P 500", th: "S&P 500", vi: "S&P 500", my: "S&P 500", fil: "S&P 500" },
    NASDAQ: { ko: '나스닥', en: 'NASDAQ', es: 'NASDAQ', ja: 'ナスダック', zh: '纳斯达克', fr: 'NASDAQ', de: 'NASDAQ', ru: 'NASDAQ', hi: 'NASDAQ', id: "NASDAQ", ms: "NASDAQ", th: "NASDAQ", vi: "NASDAQ", my: "NASDAQ", fil: "NASDAQ" },
    NIKKEI: { ko: '닛케이 225', en: 'Nikkei 225', es: 'Nikkei 225', ja: '日経225', zh: '日经225', fr: 'Nikkei 225', de: 'Nikkei 225', ru: 'Nikkei 225', hi: 'निक्केई 225', id: "Nikkei 225", ms: "Nikkei 225", th: "นิกเคอิ 225", vi: "Nikkei 225", my: "နစ်ခေအီ ၂၂၅", fil: "Nikkei 225" },
    HANGSENG: { ko: '항셍', en: 'Hang Seng', es: 'Hang Seng', ja: 'ハンセン', zh: '恒生指数', fr: 'Hang Seng', de: 'Hang Seng', ru: 'Hang Seng', hi: 'हैंग सेंग', id: "Hang Seng", ms: "Hang Seng", th: "ฮั่งเส็ง", vi: "Hang Seng", my: "ဟောင်ဆန့်", fil: "Hang Seng" },
    DAX: { ko: 'DAX', en: 'DAX', es: 'DAX', ja: 'DAX', zh: 'DAX', fr: 'DAX', de: 'DAX', ru: 'DAX', hi: 'DAX', id: "DAX", ms: "DAX", th: "DAX", vi: "DAX", my: "DAX", fil: "DAX" },
    DOW: { ko: "다우존스", en: "Dow Jones", es: "Dow Jones", ja: "ダウ平均", zh: "道琼斯", fr: "Dow Jones", de: "Dow Jones", ru: "Доу-Джонс", hi: "डाउ जोन्स", id: "Dow Jones", ms: "Dow Jones", th: "ดาวโจนส์", vi: "Dow Jones", my: "ဒေါင်းဂျုံးစ်", fil: "Dow Jones" },
    SENSEX: { ko: "센섹스", en: "Sensex", es: "Sensex", ja: "センセックス", zh: "印度SENSEX", fr: "Sensex", de: "Sensex", ru: "Sensex", hi: "सेंसेक्स", id: "Sensex", ms: "Sensex", th: "เซนเซ็กซ์", vi: "Sensex", my: "ဆန်းဆက်စ်", fil: "Sensex" },
    NIFTY: { ko: "니프티 50", en: "Nifty 50", es: "Nifty 50", ja: "ニフティ50", zh: "印度NIFTY 50", fr: "Nifty 50", de: "Nifty 50", ru: "Nifty 50", hi: "निफ़्टी 50", id: "Nifty 50", ms: "Nifty 50", th: "นิฟตี้ 50", vi: "Nifty 50", my: "နစ်ဖတီ ၅၀", fil: "Nifty 50" },
    SHANGHAI: { ko: "상하이종합", en: "Shanghai Composite", es: "Compuesto de Shanghái", ja: "上海総合", zh: "上证指数", fr: "Composite de Shanghai", de: "Shanghai Composite", ru: "Шанхайский композитный", hi: "शंघाई कंपोज़िट", id: "Shanghai Composite", ms: "Shanghai Composite", th: "เซี่ยงไฮ้คอมโพสิต", vi: "Shanghai Composite", my: "ရှန်ဟိုင်းစုစုပေါင်း", fil: "Shanghai Composite" },
    FTSE: { ko: "FTSE 100", en: "FTSE 100", es: "FTSE 100", ja: "FTSE 100", zh: "富时100", fr: "FTSE 100", de: "FTSE 100", ru: "FTSE 100", hi: "FTSE 100", id: "FTSE 100", ms: "FTSE 100", th: "ฟุตซี 100", vi: "FTSE 100", my: "FTSE 100", fil: "FTSE 100" },
    CAC: { ko: "CAC 40", en: "CAC 40", es: "CAC 40", ja: "CAC 40", zh: "法国CAC40", fr: "CAC 40", de: "CAC 40", ru: "CAC 40", hi: "CAC 40", id: "CAC 40", ms: "CAC 40", th: "CAC 40", vi: "CAC 40", my: "CAC 40", fil: "CAC 40" },
    IBEX: { ko: "IBEX 35", en: "IBEX 35", es: "IBEX 35", ja: "IBEX 35", zh: "IBEX 35", fr: "IBEX 35", de: "IBEX 35", ru: "IBEX 35", hi: "IBEX 35", id: "IBEX 35", ms: "IBEX 35", th: "IBEX 35", vi: "IBEX 35", my: "IBEX 35", fil: "IBEX 35" },
    STOXX50E: { ko: "유로스톡스 50", en: "Euro Stoxx 50", es: "Euro Stoxx 50", ja: "ユーロ・ストックス50", zh: "欧洲斯托克50", fr: "Euro Stoxx 50", de: "Euro Stoxx 50", ru: "Euro Stoxx 50", hi: "यूरो स्टॉक्स 50", id: "Euro Stoxx 50", ms: "Euro Stoxx 50", th: "ยูโร สตอกซ์ 50", vi: "Euro Stoxx 50", my: "ယူရိုစတော့စ် ၅၀", fil: "Euro Stoxx 50" },
    IDX: { ko: "인도네시아 IDX 종합", en: "IDX Composite", es: "IDX Composite", ja: "IDX総合", zh: "印尼IDX综合", fr: "IDX Composite", de: "IDX Composite", ru: "IDX Composite", hi: "IDX कंपोज़िट", id: "IHSG", ms: "IDX Composite", th: "IDX คอมโพสิต", vi: "IDX Composite", my: "IDX", fil: "IDX Composite" },
    KLCI: { ko: "말레이시아 KLCI", en: "FTSE Bursa Malaysia KLCI", es: "FTSE Bursa Malaysia KLCI", ja: "KLCI", zh: "马来西亚KLCI", fr: "FTSE Bursa Malaysia KLCI", de: "FTSE Bursa Malaysia KLCI", ru: "KLCI", hi: "KLCI", id: "KLCI", ms: "FTSE Bursa Malaysia KLCI", th: "KLCI", vi: "KLCI", my: "KLCI", fil: "KLCI" },
    SET: { ko: "태국 SET", en: "SET Index", es: "Índice SET", ja: "SET指数", zh: "泰国SET", fr: "SET Index", de: "SET-Index", ru: "Индекс SET", hi: "SET सूचकांक", id: "SET Index", ms: "Indeks SET", th: "ดัชนี SET", vi: "Chỉ số SET", my: "SET", fil: "SET Index" },
    VNINDEX: { ko: "베트남 VN-Index", en: "VN-Index", es: "VN-Index", ja: "VN指数", zh: "越南VN指数", fr: "VN-Index", de: "VN-Index", ru: "VN-Index", hi: "VN-Index", id: "VN-Index", ms: "VN-Index", th: "VN-Index", vi: "VN-Index", my: "VN-Index", fil: "VN-Index" },
    PSEI: { ko: "필리핀 PSEi", en: "PSEi", es: "PSEi", ja: "PSEi", zh: "菲律宾PSEi", fr: "PSEi", de: "PSEi", ru: "PSEi", hi: "PSEi", id: "PSEi", ms: "PSEi", th: "PSEi", vi: "PSEi", my: "PSEi", fil: "PSEi" },
    BVSP: { ko: "브라질 이보베스파", en: "Ibovespa", pt: "Ibovespa", es: "Ibovespa" },
    MXX: { ko: "멕시코 IPC", en: "IPC México", es: "IPC México" },
    MERV: { ko: "아르헨티나 MERVAL", en: "MERVAL", es: "MERVAL" },
    EGX30: { ko: "이집트 EGX 30", en: "EGX 30", ar: "EGX 30" },
    JSE: { ko: "남아프리카 JSE", en: "JSE All Share" },
    FTSEMIB: { ko: "이탈리아 FTSE MIB", en: "FTSE MIB", it: "FTSE MIB" },
    AEX: { ko: "네덜란드 AEX", en: "AEX", nl: "AEX" },
    BEL20: { ko: "벨기에 BEL 20", en: "BEL 20", nl: "BEL 20", fr: "BEL 20" },
    OMXS30: { ko: "스웨덴 OMXS30", en: "OMX Stockholm 30", sv: "OMXS30" }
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
  // v18: 생년월일은 숫자 8자리 'YYYYMMDD'(예: 19701223)로만 저장·표시한다. 예전 'YYYY-MM-DD'/'YYYY/MM/DD' 값은 자동 변환.
  function normBirth(v) { return (F5 && F5.normalizeBirth) ? F5.normalizeBirth(v) : null; }
  function birthKeyOf(v) { return (F5 && F5.birthKey) ? F5.birthKey(v) : (v || ''); }
  function readBirthdate() {
    try {
      var v = localStorage.getItem(BD_KEY);
      var nv = v ? normBirth(v) : null;
      if (nv) { if (nv !== v) localStorage.setItem(BD_KEY, nv); return nv; }
    } catch (e) {}
    return null;
  }
  function writeBirthdate(v) {
    try { if (v) localStorage.setItem(BD_KEY, v); else localStorage.removeItem(BD_KEY); } catch (e) {}
  }

  var storedLang = LS.get('mp_lang', null);
  var initLang = (typeof storedLang === 'string' && LANGS.indexOf(storedLang) >= 0) ? storedLang : detectDeviceLang();
  var initRegion = resolveRegion(initLang);
  var S = {
    lang: initLang,
    region: initRegion,
    route: 'overview',
    cityId: LS.get('mp_city', REGIONS[initRegion].city),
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
    stockFilter: 'all',
    // v8: 종목 상세(#stock/<id>) · 일봉 히스토리 lazy-load · 차트 설정 · 메인 3번째 카드 모드('indices'|'watch')
    stockId: null, sdDetailId: null, sdPeriod: '1M', sdChartMode: 'candle', sdShowMA: true, sdLayout: null, sdHover: 0,
    stockHist: {}, stockHistErr: {}, stockHistBusy: {},
    homeMode: LS.get(HOME_MODE_KEY, 'indices') === 'watch' ? 'watch' : 'indices',
    // v10: 오늘의 뉴스 — data/news.json(9개 언어) · 분야 필터 · 캐시/오래됨 표시
    news: null, newsAt: 0, newsErr: false, newsFromCache: false, newsBusy: false, newsCat: 'all'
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

  // ───────────────────────── overview card order (v3 · v10: news added · v13: 4 cards, default 날씨 → 운세 → 지수 → 뉴스) ─────────────────────────
  var CARD_KEYS = ['weather', 'fortune', 'indices', 'news'];
  var CARD_IDS = { weather: 'ovCardWeather', news: 'ovCardNews', fortune: 'ovCardFortune', indices: 'ovCardIndices' };
  var CARD_CONTENT_IDS = { weather: 'ovWeather', news: 'ovNews', fortune: 'ovFortune', indices: 'ovIndices' };
  var CARD_OPEN_IDS = { weather: 'ovOpenWeather', news: 'ovOpenNews', fortune: 'ovOpenFortune', indices: 'ovOpenIndices' };
  var CARD_TITLE_KEYS = { weather: 'ovWeatherLabel', news: 'ovNewsLabel', fortune: 'fortuneTitle', indices: 'ovIndicesLabel' };
  var CARD_ORDER_KEY = 'morning_pulse_card_order_v13';
  var CARD_ORDER_KEY_V12 = 'morning_pulse_card_order';
  var CARD_ORDER_V12_DEFAULT = ['weather', 'news', 'fortune', 'indices'];

  function isValidOrder(o) {
    if (!Array.isArray(o) || o.length !== CARD_KEYS.length) return false;
    var seen = {};
    for (var i = 0; i < o.length; i++) {
      if (CARD_KEYS.indexOf(o[i]) < 0 || seen[o[i]]) return false;
      seen[o[i]] = true;
    }
    return true;
  }
  function normalizeOrder(o) { return isValidOrder(o) ? o.slice() : CARD_KEYS.slice(); }

  // v13: 카드 순서를 새 키(morning_pulse_card_order_v13)에 저장한다. v12의 옛 키가 남아 있으면 한 번만 옮긴다.
  //  - 옛 값이 v12 기본값(날씨·뉴스·운세·지수)이면 → v13 새 기본 순서(날씨·운세·지수·뉴스)로 넘긴다.
  //  - 사용자가 ▲▼로 직접 바꾼 순서면 → 그 순서를 새 키로 옮겨 그대로 지킨다.
  function loadCardOrder() {
    var cur = LS.get(CARD_ORDER_KEY, null);
    if (isValidOrder(cur)) return cur.slice();
    var old = LS.get(CARD_ORDER_KEY_V12, null);
    if (isValidOrder(old)) {
      try { localStorage.removeItem(CARD_ORDER_KEY_V12); } catch (e) {}
      if (old.join('|') === CARD_ORDER_V12_DEFAULT.join('|')) {
        LS.set(CARD_ORDER_KEY, CARD_KEYS);
        return CARD_KEYS.slice();
      }
      LS.set(CARD_ORDER_KEY, old);
      return old.slice();
    }
    return CARD_KEYS.slice();
  }
  S.order = loadCardOrder();

  // ───────────────────────── v19: 사용자 순서 (뉴스 기사 · 세계 지수) — 기기의 localStorage에만 저장 ─────────────────────────
  //  · 뉴스: S.newsOrder = 기사 키(URL+제목 해시) 배열, 사용자가 ▲▼로 정한 전체 순서. 목록에 없는 새 기사는 뒤에 붙는다.
  //  · 지수: S.idxOrder = 지수 키(KOSPI…) 배열.
  //  · 내 종목(관심종목)은 S.watch 배열 순서 자체가 저장 순서다(morning_pulse_watchlist).
  var NEWS_ORDER_KEY = 'mp_news_order_v1';
  var IDX_ORDER_KEY = 'mp_idx_order_v1';
  function readOrderArr(key) {
    var a = LS.get(key, []);
    return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && x; }) : [];
  }
  S.newsOrder = readOrderArr(NEWS_ORDER_KEY);
  S.idxOrder = readOrderArr(IDX_ORDER_KEY);

  // ───────────────────────── i18n helpers ─────────────────────────
  function regionInfo() { return REGIONS[S.region] || REGIONS.US; }
  function tzName() { var r = regionInfo(); return r.tz || ''; }
  function t(k, vars) {
    var v = (T[S.lang] && T[S.lang][k] !== undefined) ? T[S.lang][k] : (T.ko[k] !== undefined ? T.ko[k] : k);
    if (typeof v !== 'string') return v;
    if (vars) { Object.keys(vars).forEach(function (a) { v = v.replace(new RegExp('\\{' + a + '\\}', 'g'), vars[a]); }); }
    return v;
  }
  function nm(obj) { return obj ? (obj[S.lang] || obj.en || obj.ko || '') : ''; } // v15: 미번역 키는 영어로 먼저 대체
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  function applyI18n() {
    document.documentElement.lang = HTML_LANG[S.lang];
    document.documentElement.dir = (S.lang === 'ar') ? 'rtl' : 'ltr';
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

  // v5: 탭 라벨의 연도({y})를 해마다 맞춤
  function applyFortuneStaticLabels() {
    var y = new Date().getFullYear();
    var sy = $('#spanYearBtn'); if (sy) sy.textContent = t('spanYear', { y: y });
  }

  function renderHeaderDate() {
    var d = new Date(), loc = LOCALE[S.lang], tz = tzName();
    var y = d.getFullYear(), mo = d.getMonth() + 1, day = d.getDate();
    try {
      if (tz) {
        var pp = {};
        new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(d).forEach(function (x) { pp[x.type] = x.value; });
        if (pp.year) { y = +pp.year; mo = +pp.month; day = +pp.day; }
      }
    } catch (e) {}
    var wdOpt = { weekday: 'short' }; if (tz) wdOpt.timeZone = tz;
    var wd = '';
    try { wd = new Intl.DateTimeFormat(loc, wdOpt).format(d); } catch (e) {}
    var text;
    var dOpt = { month: 'short', day: 'numeric', year: 'numeric' }; if (tz) dOpt.timeZone = tz;
    var mOpt = { month: 'short' }; if (tz) mOpt.timeZone = tz;
    if (S.lang === 'ko') text = y + '.' + mo + '.' + day + ' (' + wd + ')';
    else if (S.lang === 'en') text = new Intl.DateTimeFormat(loc, dOpt).format(d);
    else if (S.lang === 'es') text = day + ' ' + new Intl.DateTimeFormat(loc, mOpt).format(d).replace('.', '') + ' ' + y + ' (' + wd + ')';
    else text = y + '.' + mo + '.' + day + ' (' + wd + ')';
    $('#todayLabel').textContent = text;
  }

  // ───────────────────────── routing (hash: #weather / #fortune / #indices / #stock/<id>) ─────────────────────────
  function cleanRoute(r) {
    r = String(r || '').replace(/^#\/?/, '').split('?')[0].toLowerCase();
    return (DETAIL_ROUTES.indexOf(r) >= 0 || r === 'stock') ? r : 'overview';
  }
  function parseHash(h) {
    var s = String(h || '').replace(/^#\/?/, '').split('?')[0];
    var m = /^stock\/(.+)$/i.exec(s);
    if (m) {
      var id = m[1];
      try { id = decodeURIComponent(id); } catch (e) {}
      return { route: 'stock', id: String(id || '').trim().toUpperCase() };
    }
    return { route: cleanRoute(s), id: null };
  }
  function hashFor(route) { return route === 'overview' ? '' : '#' + route; }
  function hashForRoute(route, id) {
    if (route === 'stock') return '#stock/' + encodeURIComponent(String(id || '').toUpperCase());
    return hashFor(route);
  }

  function applyRoute(route, silent, stockId) {
    if (route === 'stock') {
      stockId = String(stockId || '').trim().toUpperCase();
      if (!stockId) route = 'indices';
    }
    route = cleanRoute(route);
    var prev = S.route;
    var changed = prev !== route || (route === 'stock' && S.stockId !== stockId);
    S.route = route;
    if (route === 'stock') S.stockId = stockId;
    $$('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + route); });
    var tabRoute = route === 'stock' ? 'indices' : (route === 'news' ? 'overview' : route);
    $$('.tab-btn').forEach(function (b) {
      var on = b.getAttribute('data-tab') === tabRoute;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    document.body.setAttribute('data-route', route);
    if (route === 'fortune') requestAnimationFrame(centerActiveChip);
    if (route === 'overview') fitOvCards();
    if (route === 'indices') {
      requestAnimationFrame(measureChrome);
      if (changed && S.stockId) {
        var backId = S.stockId;
        requestAnimationFrame(function () { scrollTickChipIntoView(backId); });
      }
    }
    if (route === 'stock') {
      renderStockDetail(stockId);
      var sdst = findStockLoose(stockId);
      if (sdst) loadStockHistory(sdst.id);
    }
    if (route === 'news') {
      renderNews();
      if (!S.news && !S.newsBusy && !S.newsErr) loadNews();
    }
    if (changed) {
      window.scrollTo(0, 0);
      if (!silent) {
        // Native ad hook (Android): a section (detail) was opened from the overview.
        if (route !== 'overview') {
          try { if (window.AndroidBridge && AndroidBridge.onTabChanged) AndroidBridge.onTabChanged(tabRoute); } catch (e) {}
        }
        if (route === 'weather' && S.weather && Date.now() - S.weatherAt > 10 * 60 * 1000) loadWeather();
      }
    }
  }

  function go(route) {
    route = cleanRoute(route);
    if (route === 'stock') route = 'indices';
    if (S.route === route) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    var url = location.pathname + location.search + hashFor(route);
    try { history.pushState({ route: route, id: null, from: S.route }, '', url); } catch (e) { location.hash = hashFor(route); return; }
    applyRoute(route, false, null);
  }

  // v8: 종목 상세 화면 열기 — 해시 #stock/<id> 로 딥링크 가능
  function goStock(id) {
    id = String(id || '').trim().toUpperCase();
    if (!id) return;
    var from = S.route === 'stock' ? 'indices' : S.route;
    var url = location.pathname + location.search + hashForRoute('stock', id);
    try { history.pushState({ route: 'stock', id: id, from: from }, '', url); } catch (e) { location.hash = hashForRoute('stock', id); }
    applyRoute('stock', false, id);
  }

  function stockBack() {
    if (history.state && history.state.route === 'stock' && history.state.from === 'indices') { history.back(); return; }
    go('indices');
  }

  function initialRoute() {
    var p = parseHash(location.hash);
    if (p.route !== 'overview') return p;
    var qt = '';
    try { qt = (new URLSearchParams(location.search).get('tab') || '').toLowerCase(); } catch (e) {}
    if (DETAIL_ROUTES.indexOf(qt) >= 0) return { route: qt, id: null }; // legacy ./?tab=weather links (old PWA shortcuts)
    return { route: 'overview', id: null };
  }

  // ───────────────────────── weather ─────────────────────────
  function currentCity() {
    if (S.customLoc && typeof S.customLoc.lat === 'number') {
      return { id: 'geo', names: { ko: t('myLocation'), en: t('myLocation'), es: t('myLocation'), ja: t('myLocation'), zh: t('myLocation'), fr: t('myLocation'), de: t('myLocation'), ru: t('myLocation'), hi: t('myLocation') }, lat: S.customLoc.lat, lon: S.customLoc.lon };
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

  // v9: 강수 확률(%) 배지 — 실제 Open-Meteo precipitation_probability 값만 표시하고, null 일 때만 '—'
  //   ❄️ 영하(<= 0°C) 또는 눈 WMO 코드(71~77·85~86) · 🌧️ 50%↑ · 🌦️ 20~49% · 💧 0~19%
  function snowWmo(code) { return (code >= 71 && code <= 77) || code === 85 || code === 86; }
  function precipIcon(pop, temp, code) {
    if (pop === null || pop === undefined) return '';
    if (snowWmo(code) || (typeof temp === 'number' && temp <= 0)) return '❄️';
    if (pop >= 50) return '🌧️';
    if (pop >= 20) return '🌦️';
    return '💧';
  }
  function precipLevel(pop, temp, code) {
    if (pop === null || pop === undefined) return 'none';
    if (snowWmo(code) || (typeof temp === 'number' && temp <= 0)) return 'snow';
    if (pop >= 50) return 'hi';
    if (pop >= 20) return 'mid';
    return 'lo';
  }
  function precipBadge(pop, temp, code, extra) {
    var cls = 'p' + (extra ? ' ' + extra : '');
    if (pop === null || pop === undefined) {
      return '<span class="' + cls + ' none" aria-label="' + esc(t('rain')) + ' —">—</span>';
    }
    var v = Math.round(pop);
    return '<span class="' + cls + ' ' + precipLevel(v, temp, code) + '" aria-label="' + esc(t('rain')) + ' ' + v + '%">' +
      '<span class="pi" aria-hidden="true">' + precipIcon(v, temp, code) + '</span><span class="pv">' + v + '%</span></span>';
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
    try {
      var tz = tzName();
      var o = { hour: '2-digit', minute: '2-digit', hour12: false }; if (tz) o.timeZone = tz;
      return new Intl.DateTimeFormat('en-GB', o).format(new Date(ms));
    } catch (e) {
      var d = new Date(ms);
      return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
    }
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
      var pv = (hPop[h] !== undefined && hPop[h] !== null) ? Math.round(hPop[h]) : null;
      hourlyHtml += '<div class="hour-item' + (h === startIdx ? ' now' : '') + '">' +
        '<div class="h">' + esc(lbl) + '</div>' +
        '<div class="e">' + wmoEmoji(hCodes[h], h !== startIdx ? true : isDay) + '</div>' +
        '<div class="t">' + Math.round(hTemps[h]) + '°</div>' +
        precipBadge(pv, hTemps[h], hCodes[h]) + '</div>';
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
        precipBadge(dp, dMax[k], dCodes[k], 'd-precip') +
        '<span class="range-bar"><i style="left:' + left.toFixed(1) + '%;width:' + width.toFixed(1) + '%"></i></span>' +
        '<span class="t">' + Math.round(dMax[k]) + '° <span class="lo">' + Math.round(dMin[k]) + '°</span></span></div>';
    }

    // v9: 히어로 — 오늘 최대 강수 확률 칩 (daily.precipitation_probability_max[0])
    var todayPop = (dPop[0] !== null && dPop[0] !== undefined) ? Math.round(dPop[0]) : null;
    var todayLv = precipLevel(todayPop, dMax[0], dCodes[0]);
    var todayChip = '<div class="wx-rain-chip ' + todayLv + '">' +
      (todayPop === null ? '' : '<span class="pi" aria-hidden="true">' + precipIcon(todayPop, dMax[0], dCodes[0]) + '</span>') +
      '<span class="wx-rain-k">' + esc(t('rainTodayMax')) + '</span>' +
      '<span class="wx-rain-v">' + (todayPop === null ? '—' : todayPop + '%') + '</span></div>';

    var place = nm(c.names);
    var heroHtml =
      '<div class="wx-hero">' +
        '<div>' +
          '<div class="wx-place">' + esc(place) + '</div>' +
          '<div class="wx-temp-row"><span class="wx-temp">' + Math.round(cur.temperature_2m) + '°</span><span class="wx-unit">C</span></div>' +
          '<div class="wx-desc">' + esc(wmoText(code)) + '</div>' +
          '<div class="wx-feels">' + esc(t('feels')) + ' ' + Math.round(cur.apparent_temperature) + '°</div>' +
          todayChip +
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
    if (S.profile) return F.compute(dateKey, 'zodiac', S.profile.zodiac, birthKeyOf(S.birthdate));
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

  function clearBdError() {
    var inp = $('#bdInput'); if (inp) inp.classList.remove('invalid');
    var err = $('#bdErr'); if (err) err.hidden = true;
  }
  function showBdError() {
    var inp = $('#bdInput'); if (inp) inp.classList.add('invalid');
    var err = $('#bdErr'); if (err) { err.textContent = t('bdInvalid'); err.hidden = false; }
  }

  function applyBirthdate(v) {
    var nv = normBirth(v);
    var p = nv ? F5.profileOf(nv) : null;
    if (!p) return false;
    if (!S.manualFid) { S.manualFid = { zodiac: S.fid.zodiac, animal: S.fid.animal }; S.manualKind = S.kind; }
    S.birthdate = nv; S.profile = p;
    writeBirthdate(nv);
    clearBdError();
    var binp = $('#bdInput'); if (binp) binp.value = nv;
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
    clearBdError();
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
    var salt = S.profile ? (birthKeyOf(S.birthdate) + '|' + S.profile.zodiac + '|' + S.profile.animal) : (S.kind + ':' + item.id);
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
    var color = dir > 0 ? '#dc2626' : (dir < 0 ? '#1d4ed8' : '#64748b'); // v19: 흰 바탕 상세에서 읽히는 진한 색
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
          timeLabel: l.time || '', live: true, spark: spark, currency: it.currency || ''
        };
      }
      var mkt = (it.marketTimeKST || '').replace('KST', '').trim();
      var shortTime = mkt.length >= 16 ? mkt.slice(5, 16) : mkt;
      return {
        key: it.key, cc: it.cc, name: it.name, symbol: it.symbol,
        price: it.price, prevClose: it.prevClose, change: it.change, changePct: it.changePct,
        timeLabel: shortTime, live: false, spark: it.spark || [], currency: it.currency || ''
      };
    });
  }

  function indicesStatus(items) {
    var liveCount = items.filter(function (x) { return x.live; }).length;
    if (liveCount === 0) return { cls: 'pill muted', text: t('delayedBadge'), mode: 'snapshot' };
    if (liveCount === items.length) return { cls: 'pill', text: t('liveBadge'), mode: 'live' };
    return { cls: 'pill gold', text: t('partialBadge'), mode: 'partial' };
  }

  function sortIndicesForRegion(items) {
    var top = regionInfo().top || [];
    if (!top.length) return items;
    return items.slice().sort(function (a, b) {
      var ia = top.indexOf(a.key), ib = top.indexOf(b.key);
      if (ia < 0) ia = 99; if (ib < 0) ib = 99;
      return ia - ib;
    });
  }

  // v19: 세계 지수 ▲▼ — 지금 보이는 목록 순서를 기준으로 한 칸 옮긴 순서를 저장한다.
  function moveIndexItem(key, dir) {
    var items = orderByUser(sortIndicesForRegion(mergedIndices()), S.idxOrder, function (it) { return it.key; });
    var keys = items.map(function (it) { return it.key; });
    var i = keys.indexOf(key), j = i + dir;
    if (i < 0 || j < 0 || j >= keys.length) return;
    keys[i] = items[j].key; keys[j] = key;
    S.idxOrder = keys;
    LS.set(IDX_ORDER_KEY, keys);
    renderIndices();
    var want = dir < 0 ? 'up' : 'down';
    var btns = document.querySelectorAll('.idx-mv[data-key="' + key + '"]');
    var pick = null;
    for (var k = 0; k < btns.length; k++) { if (btns[k].getAttribute('data-idx-move') === want && !btns[k].disabled) { pick = btns[k]; break; } }
    if (!pick) for (var q = 0; q < btns.length; q++) { if (!btns[q].disabled) { pick = btns[q]; break; } }
    if (pick) { try { pick.focus({ preventScroll: true }); } catch (e) {} }
  }
  function resetIndexOrder() {
    S.idxOrder = [];
    LS.set(IDX_ORDER_KEY, []);
    renderIndices();
  }

  function renderIndices() {
    // v19: 사용자가 정한 순서(▲▼)가 있으면 그 순서대로 — 새로 들어온 지수는 뒤에 붙는다.
    var items = orderByUser(sortIndicesForRegion(mergedIndices()), S.idxOrder, function (it) { return it.key; });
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

    var html = '';
    if (S.idxOrder && S.idxOrder.length) {
      html += '<div class="order-reset-row"><button class="btn ghost small order-reset" type="button" data-idx-reset="1" title="' + esc(t('orderReset')) + '"><span aria-hidden="true">↺</span> ' + esc(t('orderReset')) + '</button></div>';
    }
    html += '<div class="idx-list">';
    items.forEach(function (it, idx) {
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
        '<div class="idx-val">' + fmtNum(it.price) + (it.currency ? '<span class="idx-cur">' + esc(it.currency) + '</span>' : '') + '</div>' +
        '<div class="idx-chg-row"><span class="chg ' + cls + '">' + arrow + ' ' + sign + Math.abs(pct).toFixed(2) + '%</span>' +
          '<span class="idx-meta">' + esc(t('prevClose')) + ' ' + fmtNum(it.prevClose) + ' · ' + esc(it.timeLabel) + '</span>' +
          '<span class="idx-move" role="group" aria-label="' + esc(t('reorderList')) + '">' +
            '<button class="idx-mv up" type="button" data-idx-move="up" data-key="' + esc(it.key) + '"' + (idx === 0 ? ' disabled aria-disabled="true"' : '') +
              ' title="' + esc(t('moveUp')) + '" aria-label="' + esc(nm(nameObj) + ' — ' + t('moveUp')) + '"><span aria-hidden="true">▲</span></button>' +
            '<button class="idx-mv down" type="button" data-idx-move="down" data-key="' + esc(it.key) + '"' + (idx === items.length - 1 ? ' disabled aria-disabled="true"' : '') +
              ' title="' + esc(t('moveDown')) + '" aria-label="' + esc(nm(nameObj) + ' — ' + t('moveDown')) + '"><span aria-hidden="true">▼</span></button>' +
          '</span></div>' +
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
      // v19: 내 관심종목(관심종목 목록)은 ▲▼로 순서를 바꿀 수 있다 — 순서는 S.watch 저장값 그대로 기기에 남는다.
      if (mode === 'watch') {
        var wi = S.watch.indexOf(st.id), wn = S.watch.length;
        actHtml = '<span class="stk-ops">' +
          '<span class="stk-move" role="group" aria-label="' + esc(t('reorderList')) + '">' +
            '<button class="stk-mv up" type="button" data-watch-move="up" data-id="' + esc(st.id) + '"' + (wi <= 0 ? ' disabled aria-disabled="true"' : '') +
              ' title="' + esc(t('moveUp')) + '" aria-label="' + esc(nmv + ' — ' + t('moveUp')) + '"><span aria-hidden="true">▲</span></button>' +
            '<button class="stk-mv down" type="button" data-watch-move="down" data-id="' + esc(st.id) + '"' + (wi < 0 || wi >= wn - 1 ? ' disabled aria-disabled="true"' : '') +
              ' title="' + esc(t('moveDown')) + '" aria-label="' + esc(nmv + ' — ' + t('moveDown')) + '"><span aria-hidden="true">▼</span></button>' +
          '</span>' + actHtml + '</span>';
      }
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

  // v19: 내 관심종목 ▲▼ — S.watch 배열 순서를 바꿔 저장한다(목록·메인 카드 '내 종목' 2×2에 그대로 반영).
  function moveWatch(id, dir) {
    var i = S.watch.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= S.watch.length) return;
    var a = S.watch.slice(); a[i] = a[j]; a[j] = id; S.watch = a;
    LS.set(WATCH_KEY, S.watch);
    renderWatch();
    renderStockResults();
    if (S.homeMode === 'watch') renderOvIndices();
    if (S.route === 'stock') renderStockDetail(S.stockId);
    var want = dir < 0 ? 'up' : 'down';
    var btns = document.querySelectorAll('.stk-mv[data-id="' + id + '"]');
    var pick = null;
    for (var k = 0; k < btns.length; k++) { if (btns[k].getAttribute('data-watch-move') === want && !btns[k].disabled) { pick = btns[k]; break; } }
    if (!pick) for (var q = 0; q < btns.length; q++) { if (!btns[q].disabled) { pick = btns[q]; break; } }
    if (pick) { try { pick.focus({ preventScroll: true }); } catch (e) {} }
  }

  var watchMsgT = 0;
  function setWatchMsg(text, err) {
    S.watchMsg = text; S.watchMsgErr = !!err;
    clearTimeout(watchMsgT);
    if (text) watchMsgT = setTimeout(function () { S.watchMsg = ''; S.watchMsgErr = false; renderWatch(); var sm = document.getElementById('sdMsg'); if (sm) sm.textContent = ''; }, 3200);
  }

  function addWatch(id) {
    var st = findStock(id); if (!st) return;
    if (S.watch.indexOf(id) >= 0) return;
    if (S.watch.length >= WATCH_MAX) {
      setWatchMsg(t('watchFull', { n: WATCH_MAX }), true);
      renderWatch();
      if (S.route === 'stock') renderStockDetail(S.stockId);
      return;
    }
    S.watch.push(id);
    LS.set(WATCH_KEY, S.watch);
    setWatchMsg(t('stockAdded', { name: stockName(st) }), false);
    renderStockResults();
    renderWatch();
    renderStockBar();
    renderAllStocks();
    if (S.homeMode === 'watch') renderOvIndices();
    if (S.route === 'stock') renderStockDetail(S.stockId);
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
    if (S.homeMode === 'watch') renderOvIndices();
    if (S.route === 'stock') renderStockDetail(S.stockId);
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
    if (S.route === 'stock') renderStockDetail(S.stockId);
    if (S.homeMode === 'watch') renderOvIndices();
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
    renderOvIndices();
    if (S.route === 'stock') {
      renderStockDetail(S.stockId);
      var sdl = findStockLoose(S.stockId);
      if (sdl) loadStockHistory(sdl.id);
    }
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

  // ───────────────────────── v8: 종목 상세 — 증권사 스타일 일봉 차트 ─────────────────────────
  function findStockLoose(id) {
    if (!id) return null;
    var up = String(id).trim().toUpperCase();
    var st = findStock(up);
    if (st) return st;
    var items = stockItems();
    for (var i = 0; i < items.length; i++) if (String(items[i].id).toUpperCase() === up) return items[i];
    return null;
  }

  // 일봉 히스토리는 종목별 data/history/<id>.json 을 열 때만 받는다(lazy-load, 초기 로딩 0손실)
  function loadStockHistory(id) {
    id = String(id || '').toUpperCase();
    if (!id || S.stockHist[id] || S.stockHistBusy[id]) return;
    S.stockHistBusy[id] = true;
    fetch('data/history/' + encodeURIComponent(id) + '.json', { cache: 'no-store' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (data) {
        if (!data || !data.t || !data.o || !data.c || data.t.length < 2) throw new Error('bad history');
        S.stockHist[id] = data; S.stockHistErr[id] = false;
      })
      .catch(function () { S.stockHistErr[id] = true; })
      .then(function () {
        S.stockHistBusy[id] = false;
        if (S.route === 'stock' && S.stockId === id) renderStockDetail(id);
      });
  }

  function sdPeriodLabel(p) { return t('sdP' + p); }

  function sdPad2(n) { return (n < 10 ? '0' : '') + n; }
  function sdDateFull(iso) {
    var p = String(iso).split('-'); if (p.length < 3) return iso;
    if (S.lang === 'ko') return p[0] + '.' + p[1] + '.' + p[2];
    if (S.lang === 'ja') return p[0] + '/' + p[1] + '/' + p[2];
    if (S.lang === 'zh') return p[0] + '-' + p[1] + '-' + p[2];
    try { return new Intl.DateTimeFormat(LOCALE[S.lang], { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]))); } catch (e) { return iso; }
  }
  function sdDateShort(iso) {
    var p = String(iso).split('-'); if (p.length < 3) return iso;
    if (S.lang === 'ko') return p[1] + '.' + p[2];
    if (S.lang === 'ja') return p[1] + '/' + p[2];
    if (S.lang === 'zh') return p[1] + '-' + p[2];
    try { return new Intl.DateTimeFormat(LOCALE[S.lang], { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]))); } catch (e) { return p[1] + '-' + p[2]; }
  }

  function sdTrimNum(s) { return String(s).replace(/\.0$/, ''); }
  function sdFmtVol(v) {
    v = Number(v) || 0;
    var a = Math.abs(v);
    // v10: en/es + 새 4개 언어(fr/de/ru/hi)는 B/M/K 표기, ko/ja/zh는 억·만·亿·万 표기
    if (S.lang === 'en' || S.lang === 'es' || S.lang === 'fr' || S.lang === 'de' || S.lang === 'ru' || S.lang === 'hi') {
      if (a >= 1e9) return sdTrimNum((v / 1e9).toFixed(1)) + 'B';
      if (a >= 1e6) return sdTrimNum((v / 1e6).toFixed(1)) + 'M';
      if (a >= 1e3) return sdTrimNum((v / 1e3).toFixed(1)) + 'K';
      return fmtNum(v, 0);
    }
    if (a >= 1e8) return sdTrimNum((v / 1e8).toFixed(1)) + (S.lang === 'zh' ? '亿' : '억');
    if (a >= 1e4) {
      if (S.lang === 'ko') return fmtNum(Math.round(v / 1e4), 0) + '만';
      var man = v / 1e4;
      return (man >= 100 ? fmtNum(Math.round(man), 0) : sdTrimNum(man.toFixed(1))) + '万';
    }
    return fmtNum(v, 0);
  }
  function sdPricePlain(st, v) { return fmtNum(v, (st && st.currency === 'KRW') ? 0 : 2); }
  function sdSignedPrice(st, diff) {
    var sign = diff > 0.0001 ? '+' : (diff < -0.0001 ? '-' : '');
    return sign + fmtStockPrice(st, Math.abs(diff));
  }

  function sdSubMonths(iso, months) {
    var p = iso.split('-'); var y = +p[0], m = +p[1] - 1 - months, d = +p[2];
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    var dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    if (d > dim) d = dim;
    return y + '-' + sdPad2(m + 1) + '-' + sdPad2(d);
  }
  function sdSliceInfo(hist, period) {
    var T_ = hist.t, n0 = T_.length;
    if (period === '1Y') return { from: 0, to: n0 - 1, n: n0 };
    var months = period === '1M' ? 1 : (period === '3M' ? 3 : 6);
    var cut = sdSubMonths(hist.asOf, months);
    var from = 0;
    while (from < n0 - 1 && T_[from] < cut) from++;
    if (n0 - 1 - from < 4) from = Math.max(0, n0 - 5);
    return { from: from, to: n0 - 1, n: n0 - from };
  }
  function sdNiceStep(raw) {
    if (!(raw > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(raw)));
    var f = raw / p;
    var m = f <= 1 ? 1 : (f <= 2 ? 2 : (f <= 2.5 ? 2.5 : (f <= 5 ? 5 : 10)));
    return m * p;
  }
  function sdAxisPrice(val, step, curDec) {
    var dec = 0;
    if (curDec > 0) dec = step >= 1 ? (Math.abs(step % 1) < 1e-9 ? 0 : 1) : (step >= 0.1 ? 1 : 2);
    return fmtNum(val, dec);
  }
  function sdMA(hist) {
    if (hist._ma) return hist._ma;
    var c = hist.c, n = c.length, res = {};
    [5, 20, 60].forEach(function (k) {
      var arr = new Array(n), sum = 0, cnt = 0;
      for (var i = 0; i < n; i++) {
        sum += c[i]; cnt++;
        if (cnt > k) { sum -= c[i - k]; cnt = k; }
        arr[i] = cnt === k ? sum / k : null;
      }
      res[k] = arr;
    });
    hist._ma = res;
    return res;
  }

  function sdReadoutHtml(L, k) {
    var hist = L.hist, j = L.from + k, dec = L.curDec;
    var items = [
      { c: 'rd-date', k: t('rdDate'), v: sdDateFull(hist.t[j]) },
      { c: 'rd-o', k: t('rdOpen'), v: fmtNum(hist.o[j], dec) },
      { c: 'rd-h', k: t('rdHigh'), v: fmtNum(hist.h[j], dec) },
      { c: 'rd-l', k: t('rdLow'), v: fmtNum(hist.l[j], dec) },
      { c: 'rd-c', k: t('rdClose'), v: fmtNum(hist.c[j], dec) },
      { c: 'rd-v', k: t('rdVol'), v: sdFmtVol(hist.v[j]) }
    ];
    return items.map(function (it) {
      return '<span class="rd ' + it.c + '"><span class="rd-k">' + esc(it.k) + '</span> <b>' + esc(it.v) + '</b></span>';
    }).join('<span class="rd-sep" aria-hidden="true"> · </span>');
  }

  function sdCrossInner(k) {
    var L = S.sdLayout; if (!L) return '';
    k = Math.max(0, Math.min(L.n - 1, k));
    var j = L.from + k, hist = L.hist;
    var cx = L.xc(k), cy = L.y(hist.c[j]);
    var o = hist.o[j], c = hist.c[j], pc = j > 0 ? hist.c[j - 1] : o;
    var up = c > o || (c === o && c >= pc);
    var col = S.sdChartMode === 'line' ? L.areaCol : (up ? SD_UP : SD_DOWN);
    var s = '';
    s += '<line class="sd-cross-v" x1="' + cx.toFixed(1) + '" x2="' + cx.toFixed(1) + '" y1="' + L.priceTop + '" y2="' + L.volBot + '" stroke="rgba(15,35,60,.55)" stroke-width="1" stroke-dasharray="3 3"/>';
    s += '<line class="sd-cross-h" x1="' + L.x0 + '" x2="' + L.x1 + '" y1="' + cy.toFixed(1) + '" y2="' + cy.toFixed(1) + '" stroke="rgba(15,35,60,.38)" stroke-width="1" stroke-dasharray="3 3"/>';
    s += '<circle class="sd-cross-dot" cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="3.2" fill="' + col + '" stroke="#ffffff" stroke-width="1.3"/>';
    var tagY = Math.max(L.priceTop, Math.min(L.priceBot - 17, cy - 8.5));
    s += '<rect x="' + (L.x1 + 2) + '" y="' + tagY.toFixed(1) + '" width="' + (L.axisW - 4) + '" height="17" rx="4" fill="' + col + '"/>';
    s += '<text class="sd-cross-pt" x="' + (L.W - 4) + '" y="' + (tagY + 12).toFixed(1) + '" text-anchor="end" font-size="' + L.axisFont + '" font-weight="800" fill="#ffffff">' + esc(sdPricePlain(L.st, c)) + '</text>';
    var dlab = sdDateShort(hist.t[j]);
    var tw = Math.max(34, dlab.length * (L.axisFont * 0.62) + 10);
    var tx = Math.max(L.x0, Math.min(L.x1 - tw, cx - tw / 2));
    s += '<rect x="' + tx.toFixed(1) + '" y="' + (L.volBot + 3) + '" width="' + tw.toFixed(1) + '" height="15" rx="4" fill="#f2c14e"/>';
    s += '<text class="sd-cross-dt" x="' + (tx + tw / 2).toFixed(1) + '" y="' + (L.volBot + 14) + '" text-anchor="middle" font-size="' + (L.axisFont - 0.5) + '" font-weight="800" fill="#04231a">' + esc(dlab) + '</text>';
    return s;
  }

  function sdHover(k) {
    var L = S.sdLayout; if (!L) return;
    k = Math.max(0, Math.min(L.n - 1, k));
    S.sdHover = k;
    var g = $('#sdCross'); if (g) { g.style.display = ''; g.innerHTML = sdCrossInner(k); }
    var ro = $('#sdReadout'); if (ro) ro.innerHTML = sdReadoutHtml(L, k);
  }
  function sdResetHover() {
    var L = S.sdLayout; if (!L) return;
    S.sdHover = L.n - 1;
    var g = $('#sdCross'); if (g) { g.style.display = 'none'; g.innerHTML = ''; }
    var ro = $('#sdReadout'); if (ro) ro.innerHTML = sdReadoutHtml(L, L.n - 1);
  }

  // 터치/마우스 크로스헤어 — 차트 위를 누르거나 드래그·마우스오버하면 그 날짜의 시·고·저·종·거래량이 따라옴
  function sdBindChartEvents() {
    var wrap = $('#sdChartWrap'); if (!wrap) return;
    var svg = wrap.querySelector('svg'); if (!svg) return;
    var dragging = false;
    function toIdx(e) {
      var L = S.sdLayout; if (!L) return 0;
      var r = svg.getBoundingClientRect();
      if (!r.width) return 0;
      var sx = (e.clientX - r.left) * (L.W / r.width);
      var rel = (sx - L.x0) / L.plotW;
      rel = Math.max(0, Math.min(1, rel));
      return Math.round(rel * (L.n - 1));
    }
    svg.addEventListener('pointerdown', function (e) {
      dragging = true;
      try { if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId); } catch (er) {}
      if (e.pointerType === 'mouse') e.preventDefault();
      sdHover(toIdx(e));
    });
    svg.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse' || dragging) sdHover(toIdx(e));
    });
    svg.addEventListener('pointerup', function () { dragging = false; });
    svg.addEventListener('pointercancel', function () { dragging = false; });
    svg.addEventListener('pointerleave', function (e) {
      if (e.pointerType === 'mouse' && !dragging) sdResetHover();
    });
  }

  // 증권사 앱 스타일 차트: 일봉 캔들(기본)/선 토글 · MA5/20/60 · 우측 가격 축 + 점선 그리드 · 최고/최저 마커 · 거래량 막대
  function sdUpdateChart() {
    var st = findStockLoose(S.sdDetailId);
    var hist = st ? S.stockHist[st.id] : null;
    var wrap = $('#sdChartWrap'); if (!wrap || !st || !hist) return;
    var slice = sdSliceInfo(hist, S.sdPeriod);
    var W = Math.max(280, Math.floor(wrap.clientWidth || wrap.parentNode.clientWidth || 316));
    var isDesktop = W >= 600;
    var axisW = isDesktop ? 72 : 60, axisFont = isDesktop ? 10.5 : 9.5;
    var x0 = 2, x1 = W - axisW - 2, plotW = Math.max(80, x1 - x0);
    var priceTop = 10, priceH = isDesktop ? 250 : 186, priceBot = priceTop + priceH;
    var volTop = priceBot + 16, volH = isDesktop ? 64 : 50, volBot = volTop + volH;
    var H = volBot + 22;
    var n = slice.n, from = slice.from, to = slice.to, slot = plotW / n;
    var bw = Math.max(1, Math.min(isDesktop ? 14 : 11, slot * 0.66));
    var wickW = bw > 4 ? 1.3 : 1;
    var curDec = st.currency === 'KRW' ? 0 : 2;

    var hi = -Infinity, lo = Infinity, maxV = 0, hiJ = from, loJ = from;
    for (var i = from; i <= to; i++) {
      if (hist.h[i] > hi) { hi = hist.h[i]; hiJ = i; }
      if (hist.l[i] < lo) { lo = hist.l[i]; loJ = i; }
      if (hist.v[i] > maxV) maxV = hist.v[i];
    }
    if (!isFinite(hi) || !isFinite(lo)) { hi = 1; lo = 0; }
    var span = hi - lo; if (!(span > 0)) span = Math.abs(hi) * 0.02 || 1;
    var padY = span * 0.07, yHi = hi + padY, yLo = lo - padY;
    var y = function (v) { return priceTop + (yHi - v) / (yHi - yLo) * priceH; };
    var xc = function (k) { return x0 + (k + 0.5) * slot; };
    var base = hist.c[from], last = hist.c[to];
    var ret = base ? (last - base) / base * 100 : 0;
    var areaCol = ret >= 0 ? SD_UP : SD_DOWN;

    var L = { W: W, H: H, x0: x0, x1: x1, plotW: plotW, priceTop: priceTop, priceBot: priceBot, volTop: volTop, volBot: volBot,
      axisW: axisW, axisFont: axisFont, n: n, from: from, to: to, hist: hist, st: st, y: y, xc: xc, bw: bw,
      areaCol: areaCol, ret: ret, base: base, hi: hi, lo: lo, maxV: maxV, hiJ: hiJ, loJ: loJ, isDesktop: isDesktop, curDec: curDec };
    S.sdLayout = L;

    var out = [];
    out.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" class="sd-svg" data-mode="' + S.sdChartMode + '" data-period="' + S.sdPeriod + '" data-bars="' + n + '" data-from="' + from + '" data-n="' + n + '" data-x0="' + x0 + '" data-x1="' + x1 + '" data-w="' + W + '" data-top="' + priceTop + '" data-bottom="' + volBot + '" aria-label="' + esc(t('sdChartAria', { name: stockName(st), period: sdPeriodLabel(S.sdPeriod) })) + '">');
    out.push('<defs><linearGradient id="sdAreaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + areaCol + '" stop-opacity="0.34"/><stop offset="1" stop-color="' + areaCol + '" stop-opacity="0"/></linearGradient></defs>');

    // 가로 점선 그리드 + 우측 가격 눈금
    var step = sdNiceStep(span / 4);
    if (Math.floor(hi / step) - Math.ceil(lo / step) < 2) step = step / 2;
    var g0 = Math.ceil(lo / step - 1e-9) * step;
    for (var tv = g0; tv <= hi + step * 1e-6; tv += step) {
      var val = Math.round(tv / step) * step;
      var yy = y(val);
      if (yy < priceTop + 5 || yy > priceBot - 3) continue;
      out.push('<line class="sd-grid" x1="' + x0 + '" x2="' + x1 + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '" stroke="rgba(15,35,60,.14)" stroke-width="1" stroke-dasharray="3 4"/>');
      out.push('<text class="sd-axis-lbl" x="' + (W - 2) + '" y="' + (yy + 3.2).toFixed(1) + '" text-anchor="end" font-size="' + axisFont + '" fill="#3b4d60">' + esc(sdAxisPrice(val, step, curDec)) + '</text>');
    }
    out.push('<line class="sd-sep" x1="' + (x1 + 1) + '" x2="' + (x1 + 1) + '" y1="' + priceTop + '" y2="' + volBot + '" stroke="rgba(15,35,60,.22)" stroke-width="1"/>');

    // 기준가(기간 시작 종가) 점선
    var yb = y(base);
    if (yb >= priceTop && yb <= priceBot) {
      out.push('<line class="sd-base-line" x1="' + x0 + '" x2="' + x1 + '" y1="' + yb.toFixed(1) + '" y2="' + yb.toFixed(1) + '" stroke="rgba(180,110,10,.62)" stroke-width="1" stroke-dasharray="5 3"/>');
    }

    // 캔들 or 선(에어리어)
    if (S.sdChartMode === 'candle') {
      var cs = [];
      for (var k = 0; k < n; k++) {
        var j = from + k; var cx = xc(k);
        var o = hist.o[j], h = hist.h[j], l = hist.l[j], c = hist.c[j];
        var prevC = j > 0 ? hist.c[j - 1] : o;
        var isFlat = c === o && c === prevC;
        var up = !isFlat && (c > o || (c === o && c >= prevC));
        var col = isFlat ? SD_FLAT : (up ? SD_UP : SD_DOWN);
        var dirCls = isFlat ? 'flat' : (up ? 'up' : 'down');
        var yH = y(h), yL = y(l), yO = y(o), yC = y(c);
        var bt = Math.min(yO, yC), bh = Math.max(1, Math.abs(yO - yC));
        cs.push('<g class="sd-candle ' + dirCls + '" data-i="' + k + '">' +
          '<line x1="' + cx.toFixed(2) + '" x2="' + cx.toFixed(2) + '" y1="' + yH.toFixed(2) + '" y2="' + yL.toFixed(2) + '" stroke="' + col + '" stroke-width="' + wickW + '"/>' +
          '<rect x="' + (cx - bw / 2).toFixed(2) + '" y="' + bt.toFixed(2) + '" width="' + bw.toFixed(2) + '" height="' + bh.toFixed(2) + '" fill="' + col + '" rx="' + (bw > 3 ? 0.6 : 0) + '"/></g>');
      }
      out.push('<g class="sd-candles" id="sdCandles">' + cs.join('') + '</g>');
    } else {
      var pts = [];
      for (var k2 = 0; k2 < n; k2++) pts.push(xc(k2).toFixed(2) + ' ' + y(hist.c[from + k2]).toFixed(2));
      var lineD = 'M' + pts.join(' L');
      var areaD = lineD + ' L' + xc(n - 1).toFixed(2) + ' ' + priceBot + ' L' + xc(0).toFixed(2) + ' ' + priceBot + ' Z';
      out.push('<g class="sd-line-grp" id="sdLineGrp">' +
        '<path class="sd-area" d="' + areaD + '" fill="url(#sdAreaGrad)" stroke="none"/>' +
        '<path class="sd-line" d="' + lineD + '" fill="none" stroke="' + areaCol + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
        '<circle cx="' + xc(n - 1).toFixed(2) + '" cy="' + y(last).toFixed(2) + '" r="3" fill="' + areaCol + '" stroke="#ffffff" stroke-width="1.2"/></g>');
    }

    // 이동평균선 MA5 · MA20 · MA60
    if (S.sdShowMA) {
      var maCache = sdMA(hist);
      var mh = '';
      SD_MA_DEFS.forEach(function (d) {
        var arr = maCache[d.k], first = true, path = '';
        for (var k3 = 0; k3 < n; k3++) {
          var v3 = arr[from + k3];
          if (v3 == null) continue;
          path += (first ? 'M' : 'L') + xc(k3).toFixed(2) + ' ' + y(v3).toFixed(2) + ' ';
          first = false;
        }
        if (path) mh += '<path class="sd-ma sd-' + d.cls + '" data-ma="' + d.k + '" d="' + path.trim() + '" fill="none" stroke="' + d.color + '" stroke-width="' + (isDesktop ? 1.5 : 1.3) + '" stroke-linejoin="round" stroke-linecap="round" opacity="0.95"/>';
      });
      out.push('<g class="sd-mas" id="sdMas">' + mh + '</g>');
    }

    // 최고가 / 최저가 지시 마커
    function marker(j2, isHigh) {
      var kk = j2 - from, cx2 = xc(kk);
      var v2 = isHigh ? hist.h[j2] : hist.l[j2];
      var cy = y(v2);
      var txt = isHigh ? t('sdHighMark', { v: sdPricePlain(st, v2) }) : t('sdLowMark', { v: sdPricePlain(st, v2) });
      var anchor = cx2 < x0 + plotW * 0.30 ? 'start' : (cx2 > x0 + plotW * 0.70 ? 'end' : 'middle');
      var tx = anchor === 'start' ? cx2 + 5 : (anchor === 'end' ? cx2 - 5 : cx2);
      var ty = isHigh ? Math.max(priceTop + 9, cy - 8) : Math.min(priceBot - 2, cy + 14);
      return '<circle class="' + (isHigh ? 'sd-hi-dot' : 'sd-lo-dot') + '" cx="' + cx2.toFixed(2) + '" cy="' + cy.toFixed(2) + '" r="2.6" fill="none" stroke="' + (isHigh ? '#dc2626' : '#1d4ed8') + '" stroke-width="1.4"/>' +
        '<text class="' + (isHigh ? 'sd-hi-lbl' : 'sd-lo-lbl') + '" x="' + tx.toFixed(2) + '" y="' + ty.toFixed(2) + '" text-anchor="' + anchor + '" font-size="' + (isDesktop ? 11.5 : 10.2) + '" font-weight="800" fill="' + (isHigh ? '#b91c1c' : '#1d4ed8') + '" stroke="#ffffff" stroke-width="3" paint-order="stroke">' + esc(txt) + '</text>';
    }
    out.push('<g class="sd-markers" id="sdMarkers">' + marker(hiJ, true) + marker(loJ, false) + '</g>');

    // 거래량 막대 (같은 X축, 상승 빨강 / 하락 파랑 반투명) + 우측 최대값 눈금
    var vs = [];
    vs.push('<line class="sd-grid" x1="' + x0 + '" x2="' + x1 + '" y1="' + volTop + '" y2="' + volTop + '" stroke="rgba(15,35,60,.13)" stroke-width="1" stroke-dasharray="3 4"/>');
    vs.push('<line x1="' + x0 + '" x2="' + x1 + '" y1="' + volBot + '" y2="' + volBot + '" stroke="rgba(15,35,60,.22)" stroke-width="1"/>');
    vs.push('<text class="sd-vol-max" x="' + (W - 2) + '" y="' + (volTop + 10) + '" text-anchor="end" font-size="' + axisFont + '" font-weight="700" fill="#3b4d60">' + esc(sdFmtVol(maxV)) + '</text>');
    for (var k4 = 0; k4 < n; k4++) {
      var j4 = from + k4, v4 = hist.v[j4] || 0;
      var o4 = hist.o[j4], c4 = hist.c[j4], pc4 = j4 > 0 ? hist.c[j4 - 1] : o4;
      var up4 = c4 > o4 || (c4 === o4 && c4 >= pc4);
      var bh4 = maxV > 0 ? (v4 / maxV) * (volH - 2) : 0;
      var yy4 = volBot - Math.max(bh4, v4 > 0 ? 1 : 0);
      vs.push('<rect class="sd-vol-bar ' + (up4 ? 'up' : 'down') + '" data-i="' + k4 + '" x="' + (xc(k4) - bw / 2).toFixed(2) + '" y="' + yy4.toFixed(2) + '" width="' + bw.toFixed(2) + '" height="' + Math.max(v4 > 0 ? 1 : 0, volBot - yy4).toFixed(2) + '" fill="' + (up4 ? 'rgba(220,38,38,.45)' : 'rgba(29,78,216,.45)') + '"/>');
    }
    out.push('<g class="sd-vols" id="sdVols">' + vs.join('') + '</g>');

    // X축 날짜 (처음 · 가운데 · 끝)
    var ax = '';
    var idxs = n >= 3 ? [0, Math.floor((n - 1) / 2), n - 1] : [0, n - 1];
    idxs.forEach(function (k5) {
      var anchor5 = k5 === 0 ? 'start' : (k5 === n - 1 ? 'end' : 'middle');
      var tx5 = k5 === 0 ? x0 : (k5 === n - 1 ? x1 : xc(k5));
      ax += '<text class="sd-x-lbl" x="' + tx5.toFixed(1) + '" y="' + (volBot + 14.5).toFixed(1) + '" text-anchor="' + anchor5 + '" font-size="' + axisFont + '" fill="#3b4d60">' + esc(sdDateShort(hist.t[from + k5])) + '</text>';
    });
    out.push('<g class="sd-x-axis">' + ax + '</g>');

    out.push('<rect class="sd-hit" x="' + x0 + '" y="' + priceTop + '" width="' + plotW + '" height="' + (volBot - priceTop) + '" fill="rgba(0,0,0,0)" pointer-events="all"/>');
    out.push('<g class="sd-cross" id="sdCross" pointer-events="none" style="display:none"></g>');
    out.push('</svg>');
    wrap.innerHTML = out.join('');

    // 컨트롤 상태 동기화
    $$('#sdPeriod .sd-p-btn').forEach(function (b) { var on = b.getAttribute('data-sd-period') === S.sdPeriod; b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $$('#sdMode .sd-mode-btn').forEach(function (b) { var on = b.getAttribute('data-sd-mode') === S.sdChartMode; b.classList.toggle('active', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $$('#sdLegend .sd-lg').forEach(function (b) { var on = !!S.sdShowMA; b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    var leg = $('#sdLegend'); if (leg) leg.setAttribute('aria-pressed', S.sdShowMA ? 'true' : 'false');
    var retEl = $('#sdReturn');
    if (retEl) {
      var rdir = ret > 0.005 ? 'up' : (ret < -0.005 ? 'down' : 'flat');
      retEl.className = 'sd-ret ' + rdir;
      retEl.innerHTML = '<b>' + esc(sdPeriodLabel(S.sdPeriod)) + '</b> <span>' + (rdir === 'up' ? '▲ +' : (rdir === 'down' ? '▼ ' : '– ')) + Math.abs(ret).toFixed(2) + '%</span>';
    }
    var baseEl = $('#sdBase'); if (baseEl) baseEl.textContent = t('sdBase', { v: fmtStockPrice(st, base) });
    S.sdHover = n - 1;
    var ro = $('#sdReadout'); if (ro) ro.innerHTML = sdReadoutHtml(L, n - 1);
    sdBindChartEvents();
  }

  function sdStatHtml(k, v, key) {
    return '<div class="sd-stat" data-k="' + key + '"><div class="k">' + esc(k) + '</div><div class="v">' + esc(v) + '</div></div>';
  }
  function sdExtHrefs(st, rawId) {
    if (st) {
      return {
        tv: 'https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(st.tv || st.symbol || st.ticker),
        yahoo: 'https://finance.yahoo.com/quote/' + encodeURIComponent(st.symbol || st.ticker) + '/',
        naver: (st.cc === 'KR')
          ? 'https://m.stock.naver.com/domestic/stock/' + encodeURIComponent(st.ticker) + '/total'
          : 'https://m.stock.naver.com/search?query=' + encodeURIComponent(st.ticker)
      };
    }
    var q = String(rawId || '').toUpperCase();
    return {
      tv: 'https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(q),
      yahoo: 'https://finance.yahoo.com/lookup/?s=' + encodeURIComponent(q),
      naver: 'https://m.stock.naver.com/search?query=' + encodeURIComponent(q)
    };
  }
  function sdLinksInner(st, rawId) {
    var h = sdExtHrefs(st, rawId);
    var links = [
      { id: 'tv', href: h.tv, label: t('sdLinkTV'), ico: '📊' },
      { id: 'yahoo', href: h.yahoo, label: t('linkYahoo'), ico: '🌐' },
      { id: 'naver', href: h.naver, label: t('linkNaver'), ico: '📱' }
    ];
    return links.map(function (l) {
      return '<a class="ext-link sd-link" id="sdLink_' + l.id + '" href="' + esc(l.href) + '" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">' + l.ico + '</span> ' + esc(l.label) + ' <span class="ext-arrow" aria-hidden="true">↗</span></a>';
    }).join('');
  }
  function sdLinksHtml(st, rawId) {
    return '<div class="sd-links" id="sdLinks">' + sdLinksInner(st, rawId) + '</div>';
  }

  function renderStockDetailUnknown(id) {
    var titleEl = $('#sdTitleName'), badgeEl = $('#sdBadge'), body = $('#sdBody');
    if (titleEl) titleEl.textContent = id;
    if (badgeEl) { badgeEl.textContent = t('refTag'); badgeEl.className = 'pill muted'; }
    if (!body) return;
    body.innerHTML =
      '<p class="stk-nomatch sd-unknown-msg">' + esc(t('stockNoMatch')) + '</p>' +
      '<div class="stock-ext sd-ext">' +
        '<div class="stock-ext-title">' + esc(t('stockLiveLinks')) + '</div>' +
        sdLinksHtml(null, id) +
      '</div>';
  }

  function renderStockDetail(id) {
    id = String(id || '').trim().toUpperCase();
    S.sdDetailId = id;
    var body = $('#sdBody'); if (!body) return;
    var titleEl = $('#sdTitleName'), badgeEl = $('#sdBadge');
    if (!S.stocks && !S.stocksErr) {
      if (titleEl) titleEl.textContent = id;
      if (badgeEl) { badgeEl.textContent = t('refTag'); badgeEl.className = 'pill muted'; }
      body.innerHTML = '<div class="skeleton">' + esc(t('loading')) + '</div>';
      return;
    }
    var st = findStockLoose(id);
    if (!st) { renderStockDetailUnknown(id); return; }
    var nmv = stockName(st);
    if (titleEl) titleEl.textContent = nmv;
    var q = quoteFor(st);
    if (badgeEl) { badgeEl.textContent = q.live ? t('liveBadge') : t('refTag'); badgeEl.className = q.live ? 'pill' : 'pill muted'; }
    var hist = S.stockHist[st.id] || null;
    var herr = !!S.stockHistErr[st.id];
    var inWatch = S.watch.indexOf(st.id) >= 0;
    var dir = q.pct > 0.0001 ? 1 : (q.pct < -0.0001 ? -1 : 0);
    var cls = dir > 0 ? 'up' : (dir < 0 ? 'down' : 'flat');
    var arrow = dir > 0 ? '▲' : (dir < 0 ? '▼' : '–');
    var sign = dir > 0 ? '+' : '';
    var watchBtn = inWatch
      ? '<button class="stk-act del sd-watch" id="sdWatch" type="button" data-stock-act="remove" data-id="' + esc(st.id) + '">' + esc(t('stockRemove')) + '</button>'
      : '<button class="stk-act add sd-watch" id="sdWatch" type="button" data-stock-act="add" data-id="' + esc(st.id) + '">' + esc(t('stockAdd')) + '</button>';
    var html = '';
    html += '<div class="sd-head">' +
      '<div class="sd-id"><div class="sd-tick-row"><span class="sd-ticker" id="sdTicker">' + esc(st.ticker) + '</span><span class="sd-dot" aria-hidden="true">·</span><span class="sd-exch" id="sdExch">' + esc(st.exch) + '</span>' +
        (q.time ? '<span class="sd-time" id="sdTime">' + esc(q.time) + '</span>' : '') + '</div></div>' +
      watchBtn +
    '</div>';
    html += '<div class="sd-quote">' +
      '<span class="sd-price" id="sdPrice">' + esc(fmtStockPrice(st, q.price)) + '</span>' +
      '<span class="chg sd-chg ' + cls + '" id="sdChg">' + arrow + ' ' + sign + Math.abs(q.pct).toFixed(2) + '%</span>' +
      '<span class="sd-chg-abs ' + cls + '" id="sdChgAbs">' + esc(sdSignedPrice(st, q.price - q.prev)) + '</span>' +
      '<span class="sd-prev" id="sdPrev">' + esc(t('prevClose')) + ' ' + esc(fmtStockPrice(st, q.prev)) + '</span>' +
    '</div>';
    html += '<div class="seg sd-period" id="sdPeriod" role="tablist" aria-label="' + esc(t('sdPeriodLabel')) + '">' +
      SD_PERIODS.map(function (p) {
        var on = p === S.sdPeriod;
        return '<button class="seg-btn sd-p-btn' + (on ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-sd-period="' + p + '">' + esc(sdPeriodLabel(p)) + '</button>';
      }).join('') + '</div>';
    if (hist) {
      var maOn = !!S.sdShowMA;
      html += '<div class="sd-tools">' +
        '<div class="sd-legend" id="sdLegend" role="group" aria-label="' + esc(t('sdMAToggle')) + '" aria-pressed="' + (maOn ? 'true' : 'false') + '">' +
          SD_MA_DEFS.map(function (d) {
            return '<button class="sd-lg ' + d.cls + (maOn ? ' active' : '') + '" type="button" data-sd-ma="toggle" aria-pressed="' + (maOn ? 'true' : 'false') + '" title="' + esc(t('sdMAToggle')) + '">' + esc(d.label) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="seg sd-mode" id="sdMode" role="tablist" aria-label="' + esc(t('sdChartType')) + '">' +
          '<button class="seg-btn sd-mode-btn' + (S.sdChartMode === 'candle' ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (S.sdChartMode === 'candle' ? 'true' : 'false') + '" data-sd-mode="candle">' + esc(t('sdCandle')) + '</button>' +
          '<button class="seg-btn sd-mode-btn' + (S.sdChartMode === 'line' ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (S.sdChartMode === 'line' ? 'true' : 'false') + '" data-sd-mode="line">' + esc(t('sdLine')) + '</button>' +
        '</div>' +
      '</div>';
      html += '<div class="sd-chart-card">' +
        '<div class="sd-readout" id="sdReadout" aria-live="off"></div>' +
        '<div class="sd-ret-row"><span class="sd-ret" id="sdReturn"></span><span class="sd-base" id="sdBase"></span></div>' +
        '<div class="sd-chart-wrap" id="sdChartWrap"></div>' +
      '</div>';
      html += '<div class="sd-stats" id="sdStats">' +
        sdStatHtml(t('sdOpen'), fmtStockPrice(st, hist.open), 'sdOpen') +
        sdStatHtml(t('sdHigh'), fmtStockPrice(st, hist.high), 'sdHigh') +
        sdStatHtml(t('sdLow'), fmtStockPrice(st, hist.low), 'sdLow') +
        sdStatHtml(t('sdVol'), sdFmtVol(hist.volume), 'sdVol') +
        sdStatHtml(t('sdW52H'), fmtStockPrice(st, hist.high52), 'sdW52H') +
        sdStatHtml(t('sdW52L'), fmtStockPrice(st, hist.low52), 'sdW52L') +
      '</div>';
      html += '<p class="sd-src" id="sdSrc">' + esc(t('sdSrcNote', { date: hist.asOf })) + '</p>';
    } else if (herr) {
      html += '<div class="error-box sd-hist-err" id="sdHistErr">' + esc(t('sdHistFail')) + '<br><button class="btn small" type="button" data-action="sd-retry">' + esc(t('retry')) + '</button></div>';
    } else {
      html += '<div class="sd-chart-card"><div class="skeleton" id="sdHistLoading">' + esc(t('sdHistLoading')) + '</div></div>';
    }
    html += sdLinksHtml(st, null);
    html += '<p class="sd-msg" id="sdMsg" role="status">' + esc(S.watchMsg || '') + '</p>';
    body.innerHTML = html;
    if (hist) sdUpdateChart();
  }

  // ───────────────────────── v8: 메인 3번째 카드 [지수 | 내 종목] 모드 ─────────────────────────
  function setHomeMode(mode) {
    mode = mode === 'watch' ? 'watch' : 'indices';
    if (S.homeMode === mode) return;
    S.homeMode = mode;
    LS.set(HOME_MODE_KEY, mode);
    renderOvIndices();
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
  // v13: 네 카드 모두 같은 비중(1:1:1:1) — 한 화면(390×844)에 4장이 고르게 들어간다.
  var OV_CARD_WEIGHTS = { weather: 1, fortune: 1, indices: 1, news: 1 };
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
      // v12: 카드마다 flex 비중(가중치)이 달라도 내용이 잘리지 않게: 필요 높이 = max(내용/가중치) × 가중치 합
      var maxH = 0, sumW = 0;
      CARD_KEYS.forEach(function (k) {
        var el = document.getElementById(CARD_CONTENT_IDS[k]);
        var w = OV_CARD_WEIGHTS[k] || 1;
        sumW += w;
        if (el) maxH = Math.max(maxH, (el.getBoundingClientRect().height + 2) / w); // + 2px card border
      });
      if (maxH > 0) box.style.minHeight = Math.ceil(maxH * sumW + gap * (CARD_KEYS.length - 1)) + 'px';
    });
  }

  // v3: 깔끔한 원형 점수 배지 — 큰 숫자(94점) + 작은 라벨(오늘 운세 / 올해 운세)
  function scoreBadge(score, cls, gradId, labelText) {
    var label = labelText || t('scoreLabel');
    var R = 26, C = 2 * Math.PI * R;
    var off = C * (1 - score / 100);
    var svg = '<svg viewBox="0 0 64 64" aria-hidden="true">' +
      '<defs><linearGradient id="' + gradId + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34d399"/><stop offset="1" stop-color="#facc15"/></linearGradient></defs>' +
      '<circle class="score-ring" cx="32" cy="32" r="' + R + '" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="6"/>' +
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

  // v12: 운세 카드용 커스텀 일러스트 — 부채꼴로 펼친 타로 카드 세 장 (금별 · 초승달)
  function tarotSvgHtml() {
    return '<span class="ovc-tarot-wrap" aria-hidden="true">' +
      '<svg class="ovc-tarot" viewBox="0 0 72 72" width="60" height="60">' +
        '<defs>' +
          '<linearGradient id="trtA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c5cff"/><stop offset="1" stop-color="#2f7cf6"/></linearGradient>' +
          '<linearGradient id="trtB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb347"/><stop offset="1" stop-color="#ff6b81"/></linearGradient>' +
          '<linearGradient id="trtC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#fff1c9"/></linearGradient>' +
        '</defs>' +
        '<g transform="rotate(-24 36 62)"><rect x="13" y="16" width="24" height="38" rx="4.5" fill="url(#trtA)" stroke="#ffffff" stroke-width="1.7"/><rect x="16.6" y="19.6" width="16.8" height="30.8" rx="2.4" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1"/></g>' +
        '<g transform="rotate(24 36 62)"><rect x="35" y="16" width="24" height="38" rx="4.5" fill="url(#trtB)" stroke="#ffffff" stroke-width="1.7"/><rect x="38.6" y="19.6" width="16.8" height="30.8" rx="2.4" fill="none" stroke="rgba(255,255,255,.65)" stroke-width="1"/></g>' +
        '<g><rect x="25" y="11" width="26" height="43" rx="5" fill="url(#trtC)" stroke="#d99a12" stroke-width="1.9"/>' +
          '<path d="M39 18.2l2.4 5.3 5.8.5-4.4 3.8 1.3 5.6-5.1-3-5.1 3 1.3-5.6-4.4-3.8 5.8-.5z" fill="#f0a30a"/>' +
          '<path d="M34.6 38.6a5.6 5.6 0 1 1 7.6 5.1 4.6 4.6 0 0 0-7.6-5.1z" fill="#3b6ff0"/>' +
          '<circle cx="47.5" cy="44.4" r="1.5" fill="#7c5cff"/><circle cx="29.2" cy="47.6" r="1.2" fill="#ff6b81"/>' +
        '</g>' +
      '</svg></span>';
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
        '<span class="ovc-fx-top">' +
          tarotSvgHtml() +
          '<span class="ovc-fx-sign' + (S.profile ? ' has-bd' : '') + '">' + signHtml + '<span class="ovc-grade">' + esc(nm(g.label)) + '</span></span>' +
        '</span>' +
        '<span class="ovc-fx-list">' + bullets + '</span>' +
      '</span></span>';
    if (btn) btn.setAttribute('aria-label', t('fortuneTitle') + ': ' + signText + ' ' + r.total + t('scoreUnit').trim() + ' — ' + t('detailSee'));
    fitOvCards();
  }

  // v8: 카드 하단(풋) 오른쪽의 작은 2단 토글 [지수 | 내 종목]
  function homeModeToggleHtml() {
    var watchOn = S.homeMode === 'watch';
    return '<span class="ov-mode" id="ovMode" role="tablist" aria-label="' + esc(t('ovModeLabel')) + '">' +
      '<span class="ov-mode-btn' + (watchOn ? '' : ' active') + '" role="tab" tabindex="0" aria-selected="' + (watchOn ? 'false' : 'true') + '" data-home-mode="indices">' + esc(t('ovModeIndices')) + '</span>' +
      '<span class="ov-mode-btn' + (watchOn ? ' active' : '') + '" role="tab" tabindex="0" aria-selected="' + (watchOn ? 'true' : 'false') + '" data-home-mode="watch">' + esc(t('ovModeWatch')) + '</span>' +
    '</span>';
  }

  // v12: 지수 카드 칸 안의 작은 스파크라인(최근 12회 종가 실측값 — 없으면 그리지 않음)
  var ovSparkSeq = 0;
  function ovSparkSvg(vals, dir) {
    if (!vals || vals.length < 2) return '';
    var w = 56, h = 22, pad = 2.5;
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), span = (max - min) || 1;
    var pts = vals.map(function (v, i) {
      return [pad + (i / (vals.length - 1)) * (w - pad * 2), (h - pad) - ((v - min) / span) * (h - pad * 2)];
    });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var col = dir > 0 ? '#f87171' : (dir < 0 ? '#60a5fa' : '#94a3b8');
    var last = pts[pts.length - 1];
    var area = d + ' L' + last[0].toFixed(1) + ' ' + h + ' L' + pts[0][0].toFixed(1) + ' ' + h + ' Z';
    var gid = 'ovsp' + (ovSparkSeq++);
    return '<svg class="ovc-spark-svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".26"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + area + '" fill="url(#' + gid + ')"/>' +
      '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.2" fill="' + col + '"/></svg>';
  }

  function renderOvIndices() {
    var el = $('#ovIndices'); if (!el) return;
    var btn = document.getElementById(CARD_OPEN_IDS.indices);
    // v8: '내 종목' 모드 — 관심종목(localStorage) 최대 4개를 기존 2×2 칸에 그대로 표시, 칸 탭 → #stock/<id>
    if (S.homeMode === 'watch') {
      var wl = S.watch.map(function (id) { return findStock(id); }).filter(function (st) { return !!st; }).slice(0, 4);
      var headW = ovHead('★', t('ovWatchLabel'), 'gold');
      var body;
      if (!wl.length) {
        var guide = t(S.stocksErr ? 'stockLoadFail' : 'ovWatchEmpty');
        body = '<span class="ov-body"><span class="ovc-ws-empty"><span class="ovc-ws-guide">' + esc(guide) + '</span>' +
          '<span class="ovc-ws-pick" role="link" tabindex="0" data-open="indices">' + esc(t('ovWatchPick')) + ' <span aria-hidden="true">›</span></span></span></span>';
      } else {
        var cellsW = wl.map(function (st) {
          var q = quoteFor(st);
          var pct = q.pct, dir = pct > 0.0001 ? 1 : (pct < -0.0001 ? -1 : 0);
          var cls = dir > 0 ? 'up' : (dir < 0 ? 'down' : 'flat');
          var arrow = dir > 0 ? '▲' : (dir < 0 ? '▼' : '–');
          var sign = dir > 0 ? '+' : '';
          var pctTxt = arrow + ' ' + sign + Math.abs(pct).toFixed(2) + '%';
          var priceTxt = fmtStockPrice(st, q.price);
          var nmv = stockName(st);
          return '<span class="ovc-idx ovc-ws" role="button" tabindex="0" data-home-stock="' + esc(st.id) + '" title="' + esc(nmv) + '" aria-label="' + esc(nmv + ' ' + priceTxt + ' ' + pctTxt + ' — ' + t('detailSee')) + '">' +
            '<span class="ovc-idx-name"><span class="cc">' + esc(st.cc || '') + '</span><span class="nm">' + esc(nmv) + '</span></span>' +
            '<span class="chg ' + cls + '">' + pctTxt + '</span>' +
            '<span class="ovc-idx-val">' + esc(priceTxt) + '</span>' +
          '</span>';
        }).join('');
        body = '<span class="ov-body"><span class="ovc-idx-grid ovc-ws-grid">' + cellsW + '</span></span>';
      }
      var liveN = wl.filter(function (st) { return quoteFor(st).live; }).length;
      var pillW = !wl.length ? '' : (liveN === wl.length ? '<span class="pill">' + esc(t('liveBadge')) + '</span>' : '<span class="pill muted">' + esc(t('delayedBadge')) + '</span>');
      el.innerHTML = headW + body +
        '<span class="ovc-foot">' + pillW + '<span class="ovc-foot-r">' + homeModeToggleHtml() + '</span></span>';
      if (btn) btn.setAttribute('aria-label', t('ovWatchOpenAria'));
      fitOvCards();
      return;
    }
    var head = ovHead('📈', t('ovIndicesLabel'));
    var items = mergedIndices();
    if (!items.length) {
      var msg = S.snapshotErr ? t('indicesFailShort') : t('loading');
      el.innerHTML = head + '<span class="ovc-empty">' + esc(msg) + '</span>' +
        '<span class="ovc-foot"><span class="ovc-foot-r">' + homeModeToggleHtml() + '</span></span>';
      if (btn) btn.setAttribute('aria-label', t('ovIndicesLabel') + ' — ' + t('detailSee'));
      fitOvCards();
      return;
    }
    var st = indicesStatus(items);
    var picked = [];
    if (S.idxOrder && S.idxOrder.length) {
      // v19: 지수 목록에서 ▲▼로 올려 둔 순서의 첫 4개를 카드에 보여 준다.
      picked = orderByUser(sortIndicesForRegion(items), S.idxOrder, function (it) { return it.key; }).slice(0, 4);
    } else {
      (regionInfo().top || OV_INDEX_KEYS).forEach(function (k) {
        for (var i = 0; i < items.length; i++) if (items[i].key === k) { picked.push(items[i]); break; }
      });
      items.forEach(function (it) { if (picked.length < 4 && picked.indexOf(it) < 0) picked.push(it); });
      picked = picked.slice(0, 4);
    }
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
        '<span class="ovc-idx-spark">' + ovSparkSvg(it.spark, dir) + '</span>' +
      '</span>';
    }).join('');
    el.innerHTML = head +
      '<span class="ov-body"><span class="ovc-idx-grid">' + cells + '</span>' +
      '<span class="ovc-foot"><span class="' + st.cls + '">' + esc(st.text) + '</span>' +
        '<span class="ovc-foot-r"><span class="ovc-seeall">' + esc(t('seeAll', { n: items.length })) + ' <span aria-hidden="true">›</span></span>' + homeModeToggleHtml() + '</span></span></span>';
    if (btn) btn.setAttribute('aria-label', t('ovIndicesLabel') + ' — ' + t('seeAll', { n: items.length }));
    fitOvCards();
  }

  // ───────────────────────── v10: 오늘의 뉴스 (data/news.json) ─────────────────────────
  // 정적 JSON(같은 출처)만 받는다 — API 키·CORS 프록시·요금 없음(0원).
  //  · 웹 PWA: data/news.json (상대경로, SW가 네트워크 우선 후 캐시)
  //  · Android 앱(WebView, appassets.androidplatform.net): 앱에 묶인 자산은 빌드 시점이라 낡으므로
  //    GitHub Pages의 최신 news.json(CORS 허용)을 먼저 받고, 실패하면 번들 자산 → localStorage 캐시 순으로 내려간다.
  var NEWS_REMOTE = 'https://jangh0232-oss.github.io/Smartcalcs/today/data/news.json';
  var NEWS_CACHE_KEY = 'mp_news_cache';
  var NEWS_SECTIONS = ['nation', 'business', 'world', 'tech', 'sports', 'ent'];
  var NEWS_STALE_MS = 8 * 60 * 60 * 1000;   // 8시간 넘게 갱신이 없으면 '오래된 뉴스'로 솔직 표기 (스케줄러는 5~6시간마다 갱신)
  var NEWS_REFRESH_MS = 30 * 60 * 1000;     // 화면을 보는 동안 30분마다 다시 받아 본다
  var NEWS_CAT_KEYS = { all: 'newsCatAll', top: 'newsCatTop', nation: 'newsCatNation', business: 'newsCatBusiness', world: 'newsCatWorld', tech: 'newsCatTech', sports: 'newsCatSports', ent: 'newsCatEnt' };

  function newsSourceUrls() {
    var out = [];
    var host = '';
    try { host = location.hostname || ''; } catch (e) {}
    if (host === 'appassets.androidplatform.net' || (typeof window.AndroidBridge !== 'undefined' && window.AndroidBridge)) out.push(NEWS_REMOTE);
    out.push('data/news.json');
    if (out.indexOf(NEWS_REMOTE) < 0) out.push(NEWS_REMOTE); // 상대경로가 안 되는 환경(file:// 등)의 마지막 보루
    return out;
  }

  function newsSectionIds(d) {
    var secs = (d && Array.isArray(d.sections) && d.sections.length) ? d.sections : ['top'].concat(NEWS_SECTIONS);
    return secs;
  }

  function newsCountOf(secMap) {
    var n = 0;
    if (!secMap) return 0;
    Object.keys(secMap).forEach(function (k) { if (Array.isArray(secMap[k])) n += secMap[k].length; });
    return n;
  }

  // 지금 앱 언어의 뉴스. 그 언어 데이터가 없으면 영어 → 한국어 → 있는 아무 언어 순으로 대체한다.
  // v15: 그 나라 에디션 우선 — 필리핀(PH)의 영어 기기는 필리핀 현지 영어 뉴스(en-ph)를 본다.
  // v16: 새 UI 언어(pt ar sw am nl it pl uk ro cs el sv)는 기본 에디션 키가 없어 국가 에디션으로 대신한다.
  var NEWS_LANG_DEFAULT = { pt: 'pt-br', ar: 'ar-eg', sw: 'sw-ke', am: 'am-et', nl: 'nl-nl', it: 'it-it', pl: 'pl-pl', uk: 'uk-ua', ro: 'ro-ro', cs: 'cs-cz', el: 'el-gr', sv: 'sv-se' };
  function newsLangKey() {
    var r = regionInfo();
    if (r.news && r.news[S.lang]) return r.news[S.lang];
    return NEWS_LANG_DEFAULT[S.lang] || S.lang;
  }
  function newsLangData() {
    var d = S.news;
    if (!d || !d.items) return null;
    var have = Object.keys(d.items).filter(function (l) { return newsCountOf(d.items[l]) > 0; });
    if (!have.length) return null;
    var lang = newsLangKey(), fb = false;
    if (have.indexOf(lang) < 0) {
      var alt = ['en', 'ko'].filter(function (l) { return have.indexOf(l) >= 0; });
      lang = alt.length ? alt[0] : have[0];
      fb = true;
    }
    return { lang: lang, fb: fb, bySec: d.items[lang] || {}, total: newsCountOf(d.items[lang]) };
  }

  function newsAllItems(d) {
    var out = [], seen = {};
    newsSectionIds(S.news).forEach(function (sec) {
      (d.bySec[sec] || []).forEach(function (it) {
        if (!it || !it.t || !/^https?:\/\//i.test(String(it.u || ''))) return;
        var k = String(it.t).toLowerCase();
        if (seen[k]) return;
        seen[k] = 1; out.push(it);
      });
    });
    out.sort(function (a, b) { return (Date.parse(b.p) || 0) - (Date.parse(a.p) || 0); });
    return out;
  }

  // ── v19: 사용자 순서 도우미 (뉴스 · 지수 · 관심종목 공용) ──
  // 저장된 순서(userOrder)대로 정렬한다. 저장 목록에 없는 새 항목은 원래(기본) 순서대로 뒤에 붙는다.
  function orderByUser(list, userOrder, keyOf) {
    if (!userOrder || !userOrder.length) return list.slice();
    var pos = {};
    userOrder.forEach(function (k, i) { if (pos[k] === undefined) pos[k] = i; });
    var known = [], rest = [];
    list.forEach(function (it) { (pos[keyOf(it)] === undefined ? rest : known).push(it); });
    known.sort(function (a, b) { return pos[keyOf(a)] - pos[keyOf(b)]; });
    return known.concat(rest);
  }
  // 전체 순서 배열에서 두 항목의 자리만 맞바꾼 새 배열(나머지 상대 순서는 그대로).
  function swapInOrder(order, a, b) {
    var i = order.indexOf(a), j = order.indexOf(b);
    if (i < 0 || j < 0 || i === j) return null;
    var out = order.slice(); out[i] = b; out[j] = a; return out;
  }
  // 기사 키 — URL+제목 해시(같은 기사면 news.json이 갱신돼도 유지).
  function newsKey(it) {
    var s = String((it && it.u) || '') + '|' + String((it && it.t) || '');
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = (((h << 5) + h) + s.charCodeAt(i)) >>> 0;
    return 'n' + h.toString(36) + 'x' + s.length.toString(36);
  }
  // 모든 분야의 기사(키 중복만 제거, 제목 중복은 유지) — 사용자 순서를 만들 때의 기준 목록.
  function newsAllUnique(d) {
    var out = [], seen = {};
    newsSectionIds(S.news).forEach(function (sec) {
      (d.bySec[sec] || []).forEach(function (it) {
        if (!it || !it.t || !/^https?:\/\//i.test(String(it.u || ''))) return;
        var k = newsKey(it); if (seen[k]) return; seen[k] = 1; out.push(it);
      });
    });
    out.sort(function (a, b) { return (Date.parse(b.p) || 0) - (Date.parse(a.p) || 0); });
    return out;
  }
  // 지금 기사 전체를 '사용자 순서 → 새 기사(기본 순서)' 로 늘어놓은 키 배열.
  function newsGlobalKeys(d) {
    return orderByUser(newsAllUnique(d), S.newsOrder, newsKey).map(newsKey);
  }

  function newsItemsFor(cat, d) {
    var arr;
    if (cat === 'all') arr = newsAllItems(d);
    else arr = (d.bySec[cat] || []).filter(function (it) { return it && it.t && /^https?:\/\//i.test(String(it.u || '')); });
    return orderByUser(arr, S.newsOrder, newsKey);
  }

  // 기사 한 칸 올리기/내리기 — 지금 보이는 목록(분야 탭 포함)에서 이웃과 자리를 맞바꾼다.
  function moveNewsItem(key, dir) {
    var d = newsLangData(); if (!d) return;
    var full = newsGlobalKeys(d);
    var list = newsItemsFor(S.newsCat, d);
    var keys = list.map(newsKey);
    var i = keys.indexOf(key), j = i + dir;
    if (i < 0 || j < 0 || j >= keys.length) return;
    var next = swapInOrder(full, keys[i], keys[j]);
    if (!next) return;
    S.newsOrder = next;
    LS.set(NEWS_ORDER_KEY, next);
    renderOvNews();
    renderNews(key, dir);
  }
  function resetNewsOrder() {
    S.newsOrder = [];
    LS.set(NEWS_ORDER_KEY, []);
    renderOvNews();
    renderNews();
  }

  function newsGeneratedAt() {
    var d = S.news;
    var t0 = (d && d.generatedAt) ? Date.parse(d.generatedAt) : 0;
    return isNaN(t0) ? 0 : t0;
  }
  function newsIsOld() {
    var g = newsGeneratedAt();
    return !g || (Date.now() - g > NEWS_STALE_MS);
  }

  function newsCatLabel(id) { return t(NEWS_CAT_KEYS[id] || 'newsTitle'); }

  // 상대 시각: 1분 미만=방금, 60분 미만=N분 전, 24시간 미만=N시간 전, 그 밖은 날짜(현지 로케일)
  function newsRelTime(iso) {
    var t0 = Date.parse(iso || '');
    if (isNaN(t0) || !t0) return '';
    var diff = Date.now() - t0;
    if (diff < 0) diff = 0;
    var m = Math.floor(diff / 60000);
    if (m < 1) return t('newsJustNow');
    if (m < 60) return t('newsMinAgo', { n: m });
    var h = Math.floor(m / 60);
    if (h < 24) return t('newsHourAgo', { n: h });
    var dd = new Date(t0);
    try {
      var loc = LOCALE[S.lang] || 'en-US', tz = tzName();
      var o1 = { hour: '2-digit', minute: '2-digit', hour12: false }; if (tz) o1.timeZone = tz;
      var o2 = { month: 'short', day: 'numeric' }; if (tz) o2.timeZone = tz;
      if (h < 48) return t('newsYesterday') + ' ' + new Intl.DateTimeFormat(loc, o1).format(dd);
      return new Intl.DateTimeFormat(loc, o2).format(dd);
    } catch (e) { return dd.getMonth() + 1 + '/' + dd.getDate(); }
  }

  async function loadNews(manual) {
    if (S.newsBusy) return;
    S.newsBusy = true;
    if (manual) { var pp = $('#newsPill'); if (pp) pp.textContent = t('loading'); var rb = $('#refreshNews'); if (rb) rb.disabled = true; }
    var urls = newsSourceUrls(), data = null, gotFrom = '';
    for (var i = 0; i < urls.length && !data; i++) {
      try {
        var res = await fetch(urls[i], { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var j = await res.json();
        if (!j || !j.items || typeof j.items !== 'object' || !Object.keys(j.items).length) throw new Error('bad payload');
        data = j; gotFrom = urls[i];
      } catch (e) { /* next source */ }
    }
    if (data) {
      S.news = data; S.newsAt = Date.now(); S.newsErr = false; S.newsFromCache = false;
      LS.set(NEWS_CACHE_KEY, { at: S.newsAt, data: data });
    } else {
      var cache = LS.get(NEWS_CACHE_KEY, null);
      if (cache && cache.data && cache.data.items) {
        S.news = cache.data; S.newsAt = cache.at || 0; S.newsErr = false; S.newsFromCache = true;
      } else {
        S.news = null; S.newsAt = 0; S.newsErr = true; S.newsFromCache = false;
      }
    }
    S.newsBusy = false;
    var rb2 = $('#refreshNews'); if (rb2) rb2.disabled = false;
    renderOvNews();
    if (S.route === 'news') renderNews();
  }

  function newsPillState() {
    if (S.newsBusy) return { cls: 'pill', text: t('loading') };
    if (!S.news) return { cls: 'pill muted', text: '' }; // 오류로 아무 뉴스도 없을 때는 배지를 비운다
    if (S.newsFromCache) return { cls: 'pill muted', text: t('newsCached') };
    if (newsIsOld()) return { cls: 'pill muted', text: t('newsOld') };
    return { cls: 'pill', text: t('updated') + ' ' + hhmm(newsGeneratedAt() || S.newsAt) };
  }

  function newsNoteText(d) {
    var s = t('newsNote');
    if (d && d.fb) {
      var nameKey = { ko: 'langNameKo', en: 'langNameEn', es: 'langNameEs', ja: 'langNameJa', zh: 'langNameZh', fr: 'langNameFr', de: 'langNameDe', ru: 'langNameRu', hi: 'langNameHi', id: 'langNameId', ms: 'langNameMs', th: 'langNameTh', vi: 'langNameVi', my: 'langNameMy', fil: 'langNameFil', pt: 'langNamePt', ar: 'langNameAr', sw: 'langNameSw', am: 'langNameAm', nl: 'langNameNl', it: 'langNameIt', pl: 'langNamePl', uk: 'langNameUk', ro: 'langNameRo', cs: 'langNameCs', el: 'langNameEl', sv: 'langNameSv', 'en-ph': 'langNameEn' }[d.lang] || '';
      s += ' ' + t('newsFallbackNote', { lang: nameKey ? t(nameKey) : d.lang });
    }
    return s;
  }

  // 한눈에 카드: 헤드라인 1~2개를 한 줄씩(넘치면 말줄임)만 — 전체 목록은 눌러서 여는 #view-news 가 맡는다.
  function renderOvNews() {
    var el = $('#ovNews'); if (!el) return;
    var btn = document.getElementById(CARD_OPEN_IDS.news);
    var head = ovHead('📰', t('ovNewsLabel'), 'news');
    var d = newsLangData();
    if (!d) {
      var msg = S.newsErr ? t('newsFailShort') : t('loading');
      el.innerHTML = head + '<span class="ovc-empty">' + esc(msg) + '</span>';
      if (btn) btn.setAttribute('aria-label', t('ovNewsLabel') + ' — ' + t('detailSee'));
      fitOvCards();
      return;
    }
    // 미리보기 = 상세 '전체' 목록과 같은 순서의 첫 두 줄 → 카드를 누르면 그 헤드라인이 목록 맨 위에 그대로 있다.
    // v19: 사용자가 목록에서 ▲▼로 올린 기사가 카드 미리보기에도 그대로 먼저 보인다.
    var all = newsItemsFor('all', d);
    var tops = all.length ? all : orderByUser((d.bySec.top && d.bySec.top.length) ? d.bySec.top : [], S.newsOrder, newsKey);
    var lines = tops.slice(0, 2).map(function (it) {
      return '<span class="ovc-news-item"><span class="ovc-news-dot" aria-hidden="true"></span><span class="ovc-news-t">' + esc(it.t) + '</span></span>';
    }).join('');
    var ps = newsPillState();
    var pill = (S.newsFromCache || newsIsOld()) ? '<span class="' + ps.cls + '">' + esc(ps.text) + '</span>' : '';
    el.innerHTML = head +
      '<span class="ov-body"><span class="ovc-news">' + lines + '</span></span>' +
      '<span class="ovc-foot">' + pill + '<span class="ovc-foot-r"><span class="ovc-seeall">' + esc(t('newsSeeAll')) + ' <span aria-hidden="true">›</span></span></span>';
    if (btn) btn.setAttribute('aria-label', t('ovNewsLabel') + ': ' + (tops[0] ? tops[0].t : '') + ' — ' + t('detailSee'));
    fitOvCards();
  }

  // v19: 기사 카드 + ▲▼(위로/아래로) 버튼. 버튼은 링크 밖(카드 오른쪽 아래)에 겹쳐 두어 링크 클릭과 섞이지 않는다.
  function newsItemHtml(it, showCat, i, n) {
    var rel = newsRelTime(it.p);
    var cat = showCat && it.c ? newsCatLabel(it.c) : '';
    var meta = [it.s, cat, rel].filter(function (x) { return !!x; }).join(' · ');
    var key = newsKey(it);
    var upDis = i === 0, downDis = i === n - 1;
    return '<div class="news-row" data-nkey="' + esc(key) + '">' +
      '<a class="news-item" href="' + esc(it.u) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(it.t + (meta ? ' — ' + meta : '')) + '">' +
        '<span class="news-item-t">' + esc(it.t) + '</span>' +
        '<span class="news-item-m">' +
          (it.s ? '<span class="news-item-src">' + esc(it.s) + '</span>' : '') +
          (cat ? '<span class="news-item-cat">' + esc(cat) + '</span>' : '') +
          (rel ? '<span class="news-item-time">' + esc(rel) + '</span>' : '') +
          '<span class="news-item-ext" aria-hidden="true">↗</span>' +
        '</span></a>' +
      '<div class="news-move" role="group" aria-label="' + esc(t('reorderList')) + '">' +
        '<button class="news-mv up" type="button" data-news-move="up" data-nkey="' + esc(key) + '"' + (upDis ? ' disabled aria-disabled="true"' : '') +
          ' title="' + esc(t('moveUp')) + '" aria-label="' + esc(t('moveUp') + ' — ' + it.t) + '"><span aria-hidden="true">▲</span></button>' +
        '<button class="news-mv down" type="button" data-news-move="down" data-nkey="' + esc(key) + '"' + (downDis ? ' disabled aria-disabled="true"' : '') +
          ' title="' + esc(t('moveDown')) + '" aria-label="' + esc(t('moveDown') + ' — ' + it.t) + '"><span aria-hidden="true">▼</span></button>' +
      '</div></div>';
  }

  function renderNews(focusKey, focusDir) {
    var body = $('#newsBody'); if (!body) return;
    var catsEl = $('#newsCats'), pillEl = $('#newsPill'), staleEl = $('#newsStale'), noteEl = $('#newsNote');
    var rb = $('#refreshNews'); if (rb) rb.disabled = !!S.newsBusy;
    var rst = $('#newsReset'); if (rst) rst.hidden = !(S.newsOrder && S.newsOrder.length);
    if (pillEl) { var ps0 = newsPillState(); pillEl.className = ps0.cls; pillEl.textContent = ps0.text; }
    var d = newsLangData();
    if (noteEl) noteEl.textContent = newsNoteText(d);
    if (!d) {
      if (catsEl) catsEl.innerHTML = '';
      if (staleEl) { staleEl.hidden = true; staleEl.textContent = ''; }
      if (S.newsErr) {
        body.innerHTML = '<div class="error-box">' + esc(t('newsError')) +
          '<br><button class="btn small" type="button" data-action="retry-news">' + esc(t('retry')) + '</button></div>';
      } else {
        body.innerHTML = '<div class="skeleton">' + esc(t('loading')) + '</div>';
      }
      return;
    }
    var cats = ['all'].concat(NEWS_SECTIONS);
    if (S.newsCat !== 'all' && cats.indexOf(S.newsCat) < 0) S.newsCat = 'all';
    if (catsEl) {
      catsEl.innerHTML = cats.map(function (cid) {
        var on = cid === S.newsCat;
        return '<button class="news-cat' + (on ? ' active' : '') + '" type="button" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-news-cat="' + cid + '">' + esc(newsCatLabel(cid)) + '</button>';
      }).join('');
    }
    var items = newsItemsFor(S.newsCat, d);
    var gms = newsGeneratedAt() || S.newsAt;
    if (staleEl) {
      if (S.newsFromCache || newsIsOld()) {
        staleEl.hidden = false;
        staleEl.textContent = t(S.newsFromCache ? 'newsCacheNote' : 'newsStaleNote', { time: gms ? hhmm(gms) : '—' });
      } else { staleEl.hidden = true; staleEl.textContent = ''; }
    }
    if (!items.length) {
      body.innerHTML = '<div class="skeleton">' + esc(t('newsEmpty')) + '</div>';
      return;
    }
    var n = items.length;
    body.innerHTML = items.map(function (it, i) { return newsItemHtml(it, S.newsCat === 'all', i, n); }).join('');
    // 키보드로 ▲▼를 누른 뒤에도 같은 기사의 버튼에 초점을 유지한다.
    if (focusKey) {
      var btns = body.querySelectorAll('.news-mv[data-nkey="' + focusKey + '"]');
      var want = focusDir === -1 ? 'up' : 'down';
      var pick = null;
      for (var bi = 0; bi < btns.length; bi++) {
        if (btns[bi].getAttribute('data-news-move') === want && !btns[bi].disabled) { pick = btns[bi]; break; }
      }
      if (!pick) for (var bj = 0; bj < btns.length; bj++) { if (!btns[bj].disabled) { pick = btns[bj]; break; } }
      if (pick) { try { pick.focus({ preventScroll: true }); } catch (e) { pick.focus(); } }
    }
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
    var newRegion = resolveRegion(lang);
    if (newRegion !== S.region) {
      S.region = newRegion;
      if (!LS.get('mp_city', null) && !S.customLoc) { S.cityId = regionInfo().city; loadWeather(); }
    }
    applyI18n();
    renderFortuneChips(); renderFortune();
    if (S.weather) renderWeather();
    else if (S.weatherErr) renderWeatherError();
    else renderOvWeather();
    renderIndices();
    renderStockResults(); renderWatch();
    renderStockBar(); renderAllStocks();
    renderOvNews(); renderNews();
    if (S.route === 'stock') renderStockDetail(S.stockId);
    measureChrome();
    closeLangMenu();
    requestAnimationFrame(centerActiveChip);
  }

  // ───────────────────────── events ─────────────────────────
  function bindEvents() {
    document.addEventListener('click', function (e) {
      // v6: 검색 결과 / 관심종목의 [+ 관심종목] · [삭제] 버튼
      var watchMv = e.target.closest('[data-watch-move]');
      if (watchMv) {
        if (!watchMv.disabled) moveWatch(watchMv.getAttribute('data-id'), watchMv.getAttribute('data-watch-move') === 'up' ? -1 : 1);
        return;
      }
      var stockAct = e.target.closest('[data-stock-act]');
      if (stockAct) {
        var sa = stockAct.getAttribute('data-stock-act');
        var sid = stockAct.getAttribute('data-id');
        if (sa === 'add') addWatch(sid); else if (sa === 'remove') removeWatch(sid);
        return;
      }

      // v8: 메인 3번째 카드 [지수 | 내 종목] 토글 · 내 종목 칸(→ 종목 상세) · 종목 상세 컨트롤(기간·캔들/선·MA·뒤로)
      var homeModeBtn = e.target.closest('[data-home-mode]');
      if (homeModeBtn) { setHomeMode(homeModeBtn.getAttribute('data-home-mode')); return; }
      var homeStock = e.target.closest('[data-home-stock]');
      if (homeStock) { goStock(homeStock.getAttribute('data-home-stock')); return; }
      var sdPeriodBtn = e.target.closest('[data-sd-period]');
      if (sdPeriodBtn) {
        var per = sdPeriodBtn.getAttribute('data-sd-period');
        if (SD_PERIODS.indexOf(per) >= 0 && per !== S.sdPeriod) { S.sdPeriod = per; sdUpdateChart(); }
        return;
      }
      var sdModeBtn = e.target.closest('[data-sd-mode]');
      if (sdModeBtn) {
        var md = sdModeBtn.getAttribute('data-sd-mode');
        if ((md === 'candle' || md === 'line') && md !== S.sdChartMode) { S.sdChartMode = md; sdUpdateChart(); }
        return;
      }
      var sdMABtn = e.target.closest('[data-sd-ma]');
      if (sdMABtn) { S.sdShowMA = !S.sdShowMA; sdUpdateChart(); return; }
      var sdBackBtn = e.target.closest('[data-action="stock-back"]');
      if (sdBackBtn) { stockBack(); return; }

      // v7/v8: 시장 필터 칩 · 티커 칩 탭(→ 종목 상세) · 전체 목록 행(→ 종목 상세) · 검색/관심종목 행(→ 종목 상세)
      var filterBtn = e.target.closest('[data-stk-filter]');
      if (filterBtn) { setStockFilter(filterBtn.getAttribute('data-stk-filter')); return; }
      var tickChip = e.target.closest('.tick-chip');
      if (tickChip) { goStock(tickChip.getAttribute('data-tick-id')); return; }
      var allRow = e.target.closest('#allStocksList .stk-row');
      if (allRow) { if (e.target.closest('a')) return; goStock(allRow.getAttribute('data-id')); return; }
      var stkRow = e.target.closest('#stockResults .stk-row, #watchList .stk-row');
      if (stkRow) { goStock(stkRow.getAttribute('data-id')); return; }

      var tabBtn = e.target.closest('.tab-btn');
      if (tabBtn) { go(tabBtn.getAttribute('data-tab')); return; }

      // v10: 뉴스 분야 필터 · 다시 시도
      var newsCatBtn = e.target.closest('[data-news-cat]');
      if (newsCatBtn) { S.newsCat = newsCatBtn.getAttribute('data-news-cat') || 'all'; renderNews(); return; }
      var newsRetry = e.target.closest('[data-action="retry-news"]');
      if (newsRetry) { loadNews(true); return; }

      // v19: 뉴스 기사 ▲▼ · 세계 지수 ▲▼ · 기본 순서로 되돌리기
      var newsMv = e.target.closest('[data-news-move]');
      if (newsMv) {
        if (!newsMv.disabled) moveNewsItem(newsMv.getAttribute('data-nkey'), newsMv.getAttribute('data-news-move') === 'up' ? -1 : 1);
        return;
      }
      var idxMv = e.target.closest('[data-idx-move]');
      if (idxMv) {
        if (!idxMv.disabled) moveIndexItem(idxMv.getAttribute('data-key'), idxMv.getAttribute('data-idx-move') === 'up' ? -1 : 1);
        return;
      }
      var idxResetBtn = e.target.closest('[data-idx-reset]');
      if (idxResetBtn) { resetIndexOrder(); return; }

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
        var bdEl = $('#bdInput');
        var bv = (bdEl && bdEl.value) || '';
        var bdig = bv.replace(/\D+/g, '').slice(0, 8);
        if (bdEl && bdEl.value !== bdig) bdEl.value = bdig;
        if (!applyBirthdate(bdig)) showBdError();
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
      if (act && act.getAttribute('data-action') === 'sd-retry') {
        delete S.stockHistErr[S.stockId];
        renderStockDetail(S.stockId);
        loadStockHistory(S.stockId);
        return;
      }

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
      if (e.defaultPrevented) return;
      if (e.key === 'Enter' || e.key === ' ') {
        var kt = e.target;
        var khm = kt && kt.closest ? kt.closest('[data-home-mode]') : null;
        if (khm) { e.preventDefault(); setHomeMode(khm.getAttribute('data-home-mode')); return; }
        var khs = kt && kt.closest ? kt.closest('[data-home-stock]') : null;
        if (khs) { e.preventDefault(); goStock(khs.getAttribute('data-home-stock')); return; }
        return;
      }
      if (e.key !== 'Escape') return;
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

    window.addEventListener('popstate', function () { var pp = parseHash(location.hash); applyRoute(pp.route, false, pp.id); });
    window.addEventListener('hashchange', function () { var pp = parseHash(location.hash); applyRoute(pp.route, false, pp.id); });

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
    var newsRefreshBtn = $('#refreshNews');
    if (newsRefreshBtn) newsRefreshBtn.addEventListener('click', function () { loadNews(true); });
    var newsResetBtn = $('#newsReset');
    if (newsResetBtn) newsResetBtn.addEventListener('click', function () { resetNewsOrder(); });

    // v18: 생년월일 숫자 8자리(YYYYMMDD, 예: 19701223) 직접 입력 — 슬래시·하이픈은 자동으로 넣지 않는다.
    // 붙여넣기로 '1970-12-23'·'1970/12/23'이 들어와도 숫자만 남겨 '19701223'으로 받아 준다.
    var bdInputEl = $('#bdInput');
    if (bdInputEl) {
      bdInputEl.addEventListener('input', function () {
        var raw = bdInputEl.value || '';
        var dig = raw.replace(/\D+/g, '').slice(0, 8);
        if (dig !== raw) bdInputEl.value = dig;
        clearBdError();
        if (dig.length === 8) { if (!applyBirthdate(dig)) showBdError(); }
      });
      bdInputEl.addEventListener('change', function () {
        var raw = bdInputEl.value || '';
        if (!raw) { clearBdError(); return; }
        var dig = raw.replace(/\D+/g, '').slice(0, 8);
        if (dig !== raw) bdInputEl.value = dig;
        if (!applyBirthdate(dig)) showBdError();
      });
      bdInputEl.addEventListener('paste', function (ev) {
        var cd = ev.clipboardData || window.clipboardData;
        if (!cd) return;
        var txt = cd.getData('text') || '';
        var dig = txt.replace(/\D+/g, '').slice(0, 8);
        if (!dig) return;
        ev.preventDefault();
        bdInputEl.value = dig;
        clearBdError();
        if (dig.length === 8) { if (!applyBirthdate(dig)) showBdError(); }
      });
    }

    $('#liveSave').addEventListener('click', function () {
      S.liveCfg = { provider: $('#liveProvider').value, key: ($('#liveKey').value || '').trim() };
      LS.set('mp_live', S.liveCfg);
      S.stockLive = {}; S.stockLiveDone = {}; S.stockLiveMsg = ''; S.stockLiveErr = false;
      fetchLive();
      if (!S.watch.length) { renderStockResults(); renderWatch(); }
      if (S.route === 'stock') renderStockDetail(S.stockId);
      if (S.homeMode === 'watch') renderOvIndices();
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
      if (S.route === 'stock') renderStockDetail(S.stockId);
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
      resizeT = setTimeout(function () { fitOvCards(); measureChrome(); if (S.route === 'stock') sdUpdateChart(); }, 80);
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
    renderOvNews();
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

    var start = initialRoute();
    var canonHash = hashForRoute(start.route, start.id);
    // Normalize legacy ./?tab=weather links (old shortcuts) to ./#weather
    var hasTabParam = false;
    try { hasTabParam = new URLSearchParams(location.search).has('tab'); } catch (e) {}
    if (hasTabParam || (location.hash && location.hash !== canonHash)) {
      try { history.replaceState({ route: start.route, id: start.id }, '', location.pathname + canonHash); } catch (e) {}
    }
    applyRoute(start.route, true, start.id);

    loadNews(); // v10: 첫 화면을 막지 않도록 기다리지 않고 바로 시작 (도착하면 카드·상세가 갱신됨)
    await loadWeather();
    await loadSnapshot();
    await loadStocks();
    if (S.liveCfg && S.liveCfg.key) {
      // 관심종목(적은 수)을 먼저 시도해 무료 키의 분당 호출 한도를 아끼고, 그 다음 지수 7개를 부른다.
      if (S.watch.length && stockIndex) await fetchStockLive();
      fetchLive();
    }
    setInterval(function () {
      if (document.visibilityState !== 'visible') return;
      loadWeather();
      if (Date.now() - S.newsAt > NEWS_REFRESH_MS) loadNews();
    }, 10 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - S.weatherAt > 10 * 60 * 1000) loadWeather();
      if (Date.now() - S.newsAt > NEWS_REFRESH_MS) loadNews();
    });
    registerSW();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
