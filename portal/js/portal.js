/* 오늘한눈 포털 시범판 (portal/) — 바닐라 JS, 외부 라이브러리 없음
 * 오늘한눈(today/)의 4가지(뉴스·날씨·운세·지수)에 검색·쇼핑 두 카드를 더한 6카드 포털.
 * 카드 순서(위→아래): 검색 → 쇼핑 → 뉴스 → 날씨 → 운세 → 지수.
 *  - 검색·쇼핑은 결과를 앱에 싣지 않고, 검색어만 지역별 검색·쇼핑 페이지로 넘긴다(저작권 걱정 없음).
 *  - 뉴스 제목·원문 링크만 표시(본문 없음). 데이터는 ../today/data/news.json · indices.json 재사용.
 *  - 기기 언어·지역(나라)을 자동 감지하고, 상단 지역/언어 버튼으로 직접 바꿀 수 있다.
 *    16개 지역(한국·미국·영국·일본·인도·독일·프랑스·스페인·중국·러시아 + 인도네시아·말레이시아·태국·베트남·미얀마·필리핀) × 15개 언어(ko en es ja zh fr de ru hi id ms th vi my fil).
 *    v9: 기기 지역·시간대 자동 감지, 지역별 현지 쇼핑몰(Shopee·Tokopedia·Lazada·Daraz) 연결.
 *  - 쇼핑은 나라별로 가장 유명한 한 곳(한국 쿠팡 · 미국 Amazon.com · 일본 Amazon.co.jp · 인도 Amazon.in
 *    · 독일 Amazon.de · 프랑스 Amazon.fr · 영국 Amazon.co.uk · 스페인 Amazon.es · 중국 타오바오 · 러시아 Ozon)이
 *    기본이고, 보조 선택지로 Google 쇼핑을 둔다. 제휴(어필리에이트) 코드는 아래 AFFILIATE 상수 한 곳에만 채우면 된다.
 */
(function () {
  'use strict';

  var F = window.MPFortune, F5 = window.MPFortune5;
  var T = window.MPI18N || {};
  var TP = window.MPI18N_PORTAL || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var LANGS = ['ko', 'en', 'es', 'ja', 'zh', 'fr', 'de', 'ru', 'hi', 'id', 'ms', 'th', 'vi', 'my', 'fil'];
  var LOCALE = { ko: 'ko-KR', en: 'en-US', es: 'es-ES', ja: 'ja-JP', zh: 'zh-CN', fr: 'fr-FR', de: 'de-DE', ru: 'ru-RU', hi: 'hi-IN', id: 'id-ID', ms: 'ms-MY', th: 'th-TH', vi: 'vi-VN', my: 'my-MM', fil: 'fil-PH' };
  var HTML_LANG = { ko: 'ko', en: 'en', es: 'es', ja: 'ja', zh: 'zh-CN', fr: 'fr', de: 'de', ru: 'ru', hi: 'hi', id: 'id', ms: 'ms', th: 'th', vi: 'vi', my: 'my', fil: 'fil' };
  var LANG_NAME = { ko: '한국어', en: 'English', es: 'Español', ja: '日本語', zh: '中文', fr: 'Français', de: 'Deutsch', ru: 'Русский', hi: 'हिन्दी', id: 'Bahasa Indonesia', ms: 'Bahasa Melayu', th: 'ไทย', vi: 'Tiếng Việt', my: 'မြန်မာ', fil: 'Filipino' };
  var LEGACY_LANG = { 'in': 'id', tl: 'fil', bur: 'my' };

  /* ───────────────────────── 💰 제휴(어필리에이트) 자리 ─────────────────────────
   * 한국 쿠팡파트너스(AF8049811)와 미국 아마존 어소시에이트(daysnap0c-20) 코드가 들어 있습니다.
   * 아래 값만 바꾸면 모든 쇼핑 링크에 자동으로 붙습니다.
   *  - coupangPartnersCode: 쿠팡파트너스 추적 코드 (예: 'AF1234567') → 쿠팡 링크에 &lptag=<코드>
   *  - amazonAssociateTag: 아마존 어소시에이트 태그 (예: 'todaylook-20') → amazonTagHosts 에 적은 도메인 링크에만 &tag=<태그>
   *  - amazonTagHosts: 그 태그가 유효한 아마존 도메인. 어소시에이트 계정은 나라(도메인)마다 따로 가입해야 하므로
   *    태그를 가진 도메인만 여기에 둔다(지금은 미국 amazon.com 계정 'daysnap0c-20' 뿐 → 다른 나라 아마존은 태그 없이 일반 링크).
   * Google 쇼핑은 제휴 프로그램이 따로 없어 일반 링크로 둔다.
   */
  var AFFILIATE = {
    coupangPartnersCode: 'AF8049811',
    amazonAssociateTag: 'daysnap0c-20',
    amazonTagHosts: ['www.amazon.com']
  };
  function affCoupang() { return AFFILIATE.coupangPartnersCode ? '&lptag=' + encodeURIComponent(AFFILIATE.coupangPartnersCode) : ''; }
  function affAmazon(host) {
    return (AFFILIATE.amazonAssociateTag && AFFILIATE.amazonTagHosts.indexOf(host) >= 0) ? '&tag=' + encodeURIComponent(AFFILIATE.amazonAssociateTag) : '';
  }

  /* ───────────────────────── 검색·쇼핑 목적지 (URL 템플릿) ───────────────────────── */
  function u(q) { return encodeURIComponent(q); }
  var DEST = {
    google:        { name: { ko: 'Google' }, badge: 'G', cls: 'b-google', url: function (q) { return 'https://www.google.com/search?q=' + u(q); } },
    naver:         { name: { ko: '네이버', en: 'Naver', ja: 'ネイバー', zh: 'Naver', ru: 'Naver' }, badge: 'N', cls: 'b-naver', url: function (q) { return 'https://search.naver.com/search.naver?query=' + u(q); } },
    bing:          { name: { ko: 'Bing' }, badge: 'b', cls: 'b-bing', url: function (q) { return 'https://www.bing.com/search?q=' + u(q); } },
    yahooJP:       { name: { ko: 'Yahoo! JAPAN' }, badge: 'Y', cls: 'b-yahoo', url: function (q) { return 'https://search.yahoo.co.jp/search?p=' + u(q); } },
    baidu:         { name: { ko: '바이두', en: 'Baidu', ja: '百度', zh: '百度', ru: 'Baidu' }, badge: '百', cls: 'b-baidu', url: function (q) { return 'https://www.baidu.com/s?wd=' + u(q); } },
    yandex:        { name: { ko: '얀덱스', en: 'Yandex', ru: 'Яндекс' }, badge: 'Я', cls: 'b-yandex', url: function (q) { return 'https://yandex.ru/search/?text=' + u(q); } },
    googleShopping:{ name: { ko: 'Google 쇼핑', en: 'Google Shopping', es: 'Google Shopping', ja: 'Google ショッピング', zh: 'Google 购物', fr: 'Google Shopping', de: 'Google Shopping', ru: 'Google Покупки', hi: 'Google शॉपिंग' }, badge: 'G', cls: 'b-google', url: function (q) { return 'https://www.google.com/search?tbm=shop&q=' + u(q); } },
    coupang:       { name: { ko: '쿠팡', en: 'Coupang', ja: 'Coupang', zh: 'Coupang' }, badge: '🛒', cls: 'b-coupang', url: function (q) { return 'https://www.coupang.com/np/search?q=' + u(q) + affCoupang(); } },
    amazon:        { name: { ko: 'Amazon.com', en: 'Amazon.com' }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.com/s?k=' + u(q) + affAmazon('www.amazon.com'); } },
    amazonJP:      { name: { ko: 'Amazon.co.jp', en: 'Amazon.co.jp' }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.co.jp/s?k=' + u(q) + affAmazon('www.amazon.co.jp'); } },
    amazonIN:      { name: { ko: 'Amazon.in', en: 'Amazon.in' }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.in/s?k=' + u(q) + affAmazon('www.amazon.in'); } },
    amazonDE:      { name: { ko: 'Amazon.de', en: 'Amazon.de' }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.de/s?k=' + u(q) + affAmazon('www.amazon.de'); } },
    amazonFR:      { name: { ko: 'Amazon.fr', en: 'Amazon.fr' }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.fr/s?k=' + u(q) + affAmazon('www.amazon.fr'); } },
    amazonES:      { name: { ko: 'Amazon.es', en: 'Amazon.es' }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.es/s?k=' + u(q) + affAmazon('www.amazon.es'); } },
    amazonUK:      { name: { ko: 'Amazon.co.uk', en: 'Amazon.co.uk' }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.co.uk/s?k=' + u(q) + affAmazon('www.amazon.co.uk'); } },
    taobao:        { name: { ko: '타오바오', en: 'Taobao', ja: 'タオバオ', zh: '淘宝', ru: 'Taobao' }, badge: '🛒', cls: 'b-taobao', url: function (q) { return 'https://s.taobao.com/search?q=' + u(q); } },
    ozon:          { name: { ko: 'Ozon', en: 'Ozon' }, badge: '🛒', cls: 'b-ozon', url: function (q) { return 'https://www.ozon.ru/search/?text=' + u(q); } },
    // ── v9: 동남아·필리핀 현지 대표 쇼핑몰 (제휴 코드 없음 → 일반 링크) ──
    shopeeID:      { name: { ko: 'Shopee Indonesia', en: 'Shopee Indonesia' }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://shopee.co.id/search?keyword=' + u(q); } },
    tokopedia:     { name: { ko: 'Tokopedia', en: 'Tokopedia' }, badge: '🛒', cls: 'b-tokopedia', url: function (q) { return 'https://www.tokopedia.com/search?q=' + u(q); } },
    lazadaID:      { name: { ko: 'Lazada Indonesia', en: 'Lazada Indonesia' }, badge: '🛒', cls: 'b-lazada', url: function (q) { return 'https://www.lazada.co.id/catalog/?q=' + u(q); } },
    shopeeMY:      { name: { ko: 'Shopee Malaysia', en: 'Shopee Malaysia' }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://shopee.com.my/search?keyword=' + u(q); } },
    lazadaMY:      { name: { ko: 'Lazada Malaysia', en: 'Lazada Malaysia' }, badge: '🛒', cls: 'b-lazada', url: function (q) { return 'https://www.lazada.com.my/catalog/?q=' + u(q); } },
    shopeeTH:      { name: { ko: 'Shopee Thailand', en: 'Shopee Thailand' }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://shopee.co.th/search?keyword=' + u(q); } },
    lazadaTH:      { name: { ko: 'Lazada Thailand', en: 'Lazada Thailand' }, badge: '🛒', cls: 'b-lazada', url: function (q) { return 'https://www.lazada.co.th/catalog/?q=' + u(q); } },
    shopeeVN:      { name: { ko: 'Shopee Việt Nam', en: 'Shopee Vietnam' }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://shopee.vn/search?keyword=' + u(q); } },
    lazadaVN:      { name: { ko: 'Lazada Việt Nam', en: 'Lazada Vietnam' }, badge: '🛒', cls: 'b-lazada', url: function (q) { return 'https://www.lazada.vn/catalog/?q=' + u(q); } },
    tikiVN:        { name: { ko: 'Tiki', en: 'Tiki' }, badge: '🛒', cls: 'b-tiki', url: function (q) { return 'https://tiki.vn/search?q=' + u(q); } },
    shopeeMM:      { name: { ko: 'Shopee Myanmar', en: 'Shopee Myanmar' }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://shopee.com.mm/search?keyword=' + u(q); } },
    darazMM:       { name: { ko: 'Daraz Myanmar', en: 'Daraz Myanmar' }, badge: '🛒', cls: 'b-daraz', url: function (q) { return 'https://www.daraz.com.mm/catalog/?q=' + u(q); } },
    shopeePH:      { name: { ko: 'Shopee Philippines', en: 'Shopee Philippines' }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://shopee.ph/search?keyword=' + u(q); } },
    lazadaPH:      { name: { ko: 'Lazada Philippines', en: 'Lazada Philippines' }, badge: '🛒', cls: 'b-lazada', url: function (q) { return 'https://www.lazada.com.ph/catalog/?q=' + u(q); } }
  };
  function destName(key) {
    var d = DEST[key];
    if (!d) return key;
    return (d.name && (d.name[S.lang] || d.name.en || d.name.ko)) || key;
  }

  /* ───────────────────────── 지역(나라)판 ─────────────────────────
   * 기기 언어·지역이 이 나라에 해당하면 그 나라 판(대표 지수·검색·쇼핑·대표 도시·인기 검색어)이 자동으로 뜬다. */
  var REGIONS = {
    kr: { flag: '🇰🇷', native: '한국', cc: 'KR', langs: ['ko', 'en'], lang: 'ko', city: 'goyang',
          indices: ['KOSPI', 'SP500', 'NASDAQ', 'NIKKEI'], engines: ['google', 'naver'], shop: 'coupang', shopAlt: 'googleShopping',
          keywords: ['무선이어폰', '에어프라이어', '보조배터리', '캠핑의자'] },
    us: { flag: '🇺🇸', native: 'United States', cc: 'US', langs: ['en', 'es'], lang: 'en', city: 'newyork',
          indices: ['SP500', 'NASDAQ', 'DOW', 'NIKKEI'], engines: ['google', 'bing'], shop: 'amazon', shopAlt: 'googleShopping',
          keywords: ['wireless earbuds', 'air fryer', 'phone case', 'yoga mat'] },
    jp: { flag: '🇯🇵', native: '日本', cc: 'JP', langs: ['ja', 'en'], lang: 'ja', city: 'tokyo',
          indices: ['NIKKEI', 'SP500', 'NASDAQ', 'HANGSENG'], engines: ['yahooJP', 'google'], shop: 'amazonJP', shopAlt: 'googleShopping',
          keywords: ['ワイヤレスイヤホン', '炊飯器', '加湿器', 'キャンプチェア'] },
    cn: { flag: '🇨🇳', native: '中国', cc: 'CN', langs: ['zh', 'en'], lang: 'zh', city: 'beijing',
          indices: ['HANGSENG', 'SHANGHAI', 'SP500', 'NIKKEI'], engines: ['baidu', 'google'], shop: 'taobao', shopAlt: 'googleShopping',
          keywords: ['无线耳机', '空气炸锅', '充电宝', '瑜伽垫'] },
    in: { flag: '🇮🇳', native: 'India', cc: 'IN', langs: ['hi', 'en'], lang: 'hi', city: 'newdelhi',
          indices: ['SENSEX', 'NIFTY', 'SP500', 'NIKKEI'], engines: ['google', 'bing'], shop: 'amazonIN', shopAlt: 'googleShopping',
          keywords: ['wireless earbuds', 'smartwatch', 'mixer grinder', 'yoga mat'] },
    uk: { flag: '🇬🇧', native: 'United Kingdom', cc: 'GB', langs: ['en'], lang: 'en', city: 'london',
          indices: ['FTSE', 'DAX', 'SP500', 'NIKKEI'], engines: ['google', 'bing'], shop: 'amazonUK', shopAlt: 'googleShopping',
          keywords: ['wireless earbuds', 'air fryer', 'power bank', 'yoga mat'] },
    de: { flag: '🇩🇪', native: 'Deutschland', cc: 'DE', langs: ['de', 'en'], lang: 'de', city: 'berlin',
          indices: ['DAX', 'STOXX50E', 'FTSE', 'CAC'], engines: ['google', 'bing'], shop: 'amazonDE', shopAlt: 'googleShopping',
          keywords: ['kabellose Kopfhörer', 'Heißluftfritteuse', 'Powerbank', 'Yogamatte'] },
    fr: { flag: '🇫🇷', native: 'France', cc: 'FR', langs: ['fr', 'en'], lang: 'fr', city: 'paris',
          indices: ['CAC', 'DAX', 'STOXX50E', 'FTSE'], engines: ['google', 'bing'], shop: 'amazonFR', shopAlt: 'googleShopping',
          keywords: ['écouteurs sans fil', 'airfryer', 'batterie externe', 'tapis de yoga'] },
    es: { flag: '🇪🇸', native: 'España', cc: 'ES', langs: ['es', 'en'], lang: 'es', city: 'madrid',
          indices: ['IBEX', 'STOXX50E', 'DAX', 'SP500'], engines: ['google', 'bing'], shop: 'amazonES', shopAlt: 'googleShopping',
          keywords: ['auriculares inalámbricos', 'freidora de aire', 'batería externa', 'esterilla de yoga'] },
    ru: { flag: '🇷🇺', native: 'Россия', cc: 'RU', langs: ['ru', 'en'], lang: 'ru', city: 'moscow',
          indices: ['STOXX50E', 'DAX', 'FTSE', 'SP500'], engines: ['yandex', 'google'], shop: 'ozon', shopAlt: 'googleShopping',
          keywords: ['беспроводные наушники', 'аэрогриль', 'пауэрбанк', 'коврик для йоги'] },
    // ── v9: 동남아 6개 지역 ──
    id: { flag: '🇮🇩', native: 'Indonesia', cc: 'ID', langs: ['id', 'en'], lang: 'id', city: 'jakarta',
          indices: ['IDX', 'SP500', 'NIKKEI', 'HANGSENG'], engines: ['google'], shop: 'shopeeID', shopAlt: 'tokopedia',
          keywords: ['earphone bluetooth', 'rice cooker', 'power bank', 'sepatu lari'] },
    my: { flag: '🇲🇾', native: 'Malaysia', cc: 'MY', langs: ['ms', 'en'], lang: 'ms', city: 'kualalumpur',
          indices: ['KLCI', 'SP500', 'NIKKEI', 'HANGSENG'], engines: ['google'], shop: 'shopeeMY', shopAlt: 'lazadaMY',
          keywords: ['fon telinga', 'periuk elektrik', 'power bank', 'kasut sukan'] },
    th: { flag: '🇹🇭', native: 'ประเทศไทย', cc: 'TH', langs: ['th', 'en'], lang: 'th', city: 'bangkok',
          indices: ['SET', 'SP500', 'NIKKEI', 'HANGSENG'], engines: ['google'], shop: 'shopeeTH', shopAlt: 'lazadaTH',
          keywords: ['หูฟังบลูทูธ', 'หม้อทอดไร้น้ำมัน', 'พาวเวอร์แบงก์', 'รองเท้าวิ่ง'] },
    vi: { flag: '🇻🇳', native: 'Việt Nam', cc: 'VN', langs: ['vi', 'en'], lang: 'vi', city: 'hanoi',
          indices: ['VNINDEX', 'SP500', 'NIKKEI', 'HANGSENG'], engines: ['google'], shop: 'shopeeVN', shopAlt: 'lazadaVN',
          keywords: ['tai nghe bluetooth', 'nồi chiên không dầu', 'sạc dự phòng', 'giày chạy bộ'] },
    mm: { flag: '🇲🇲', native: 'မြန်မာ', cc: 'MM', langs: ['my', 'en'], lang: 'my', city: 'yangon',
          indices: ['NIKKEI', 'SET', 'SP500', 'HANGSENG'], engines: ['google'], shop: 'shopeeMM', shopAlt: 'darazMM',
          keywords: ['နားကြပ်', 'ပါဝါဘန့်', 'ဖုန်းအာမခံ', 'အဝတ်အစား'] },
    ph: { flag: '🇵🇭', native: 'Pilipinas', cc: 'PH', langs: ['fil', 'en'], lang: 'fil', city: 'manila',
          indices: ['PSEI', 'SP500', 'NIKKEI', 'HANGSENG'], engines: ['google'], shop: 'shopeePH', shopAlt: 'lazadaPH',
          keywords: ['wireless earbuds', 'air fryer', 'power bank', 'yoga mat'] }
  };
  var REGION_ORDER = ['kr', 'us', 'jp', 'cn', 'in', 'uk', 'de', 'fr', 'es', 'ru', 'id', 'my', 'th', 'vi', 'mm', 'ph'];
  var LANG_REGION = { ko: 'kr', en: 'us', es: 'es', ja: 'jp', zh: 'cn', fr: 'fr', de: 'de', ru: 'ru', hi: 'in', id: 'id', ms: 'my', th: 'th', vi: 'vi', my: 'mm', fil: 'ph' };
  var SUBREGION = {
    en: { us: 'us', gb: 'uk', uk: 'uk', in: 'in', au: 'us', ca: 'us', nz: 'us', ie: 'uk', za: 'uk', sg: 'us', ph: 'ph', my: 'my' },
    ko: { kr: 'kr' },
    ja: { jp: 'jp' },
    zh: { cn: 'cn', tw: 'cn', hk: 'cn', sg: 'cn' },
    hi: { in: 'in' },
    de: { de: 'de', at: 'de', ch: 'de' },
    fr: { fr: 'fr', be: 'fr', ca: 'fr', ch: 'fr' },
    es: { es: 'es', mx: 'es', ar: 'es', co: 'es', cl: 'es', pe: 'es', us: 'us' },
    ru: { ru: 'ru', by: 'ru', kz: 'ru' },
    id: { id: 'id' },
    ms: { ms: 'my', bn: 'my' },
    th: { th: 'th' },
    vi: { vi: 'vi' },
    my: { mm: 'mm' },
    fil: { ph: 'ph' }
  };

  function c(id, lat, lon, n) { var o = {}; var L = ["ko", "en", "es", "ja", "zh", "fr", "de", "ru", "hi", "id", "ms", "th", "vi", "my", "fil"]; for (var i = 0; i < L.length; i++) if (n[i] !== undefined) o[L[i]] = n[i]; return { id: id, lat: lat, lon: lon, names: o }; }
  var CITIES = [
    c('goyang', 37.6584, 126.7700, ["고양 일산", "Goyang Ilsan", "Goyang Ilsan", "高陽イルサン", "高阳一山", "Goyang Ilsan", "Goyang Ilsan", "Коян Ильсан", "गोयांग इल्सान", "Goyang Ilsan", "Goyang Ilsan", "โกยาง อิลซาน", "Goyang Ilsan", "ဂိုယန်း အီလ်ဆန်", "Goyang Ilsan"]),
    c('seoul', 37.5665, 126.9780, ["서울", "Seoul", "Seúl", "ソウル", "首尔", "Séoul", "Seoul", "Сеул", "सियोल", "Seoul", "Seoul", "โซล", "Seoul", "ဆိုးလ်", "Seoul"]),
    c('busan', 35.1796, 129.0756, ["부산", "Busan", "Busán", "釜山", "釜山", "Pusan", "Busan", "Пусан", "बुसान", "Busan", "Busan", "ปูซาน", "Busan", "ဘူဆန်း", "Busan"]),
    c('tokyo', 35.6762, 139.6503, ["도쿄", "Tokyo", "Tokio", "東京", "东京", "Tokyo", "Tokio", "Токио", "टोक्यो", "Tokyo", "Tokyo", "โตเกียว", "Tokyo", "တိုကျို", "Tokyo"]),
    c('newyork', 40.7128, -74.0060, ["뉴욕", "New York", "Nueva York", "ニューヨーク", "纽约", "New York", "New York", "Нью-Йорк", "न्यूयॉर्क", "New York", "New York", "นิวยอร์ก", "New York", "နယူးယောက်", "New York"]),
    c('london', 51.5072, -0.1276, ["런던", "London", "Londres", "ロンドン", "伦敦", "Londres", "London", "Лондон", "लंदन", "London", "London", "ลอนดอน", "London", "လန်ဒန်", "London"]),
    c('paris', 48.8566, 2.3522, ["파리", "Paris", "París", "パリ", "巴黎", "Paris", "Paris", "Париж", "पेरिस", "Paris", "Paris", "ปารีส", "Paris", "ပါရီ", "Paris"]),
    c('beijing', 39.9042, 116.4074, ["베이징", "Beijing", "Pekín", "北京", "北京", "Pékin", "Peking", "Пекин", "बीजिंग", "Beijing", "Beijing", "ปักกิ่ง", "Bắc Kinh", "ပေကျင်း", "Beijing"]),
    c('newdelhi', 28.6139, 77.2090, ["뉴델리", "New Delhi", "Nueva Delhi", "ニューデリー", "新德里", "New Delhi", "Neu-Delhi", "Нью-Дели", "नई दिल्ली", "New Delhi", "New Delhi", "นิวเดลี", "New Delhi", "နယူးဒေလီ", "New Delhi"]),
    c('berlin', 52.5200, 13.4050, ["베를린", "Berlin", "Berlín", "ベルリン", "柏林", "Berlin", "Berlin", "Берлин", "बर्लिन", "Berlin", "Berlin", "เบอร์ลิน", "Berlin", "ဘာလင်", "Berlin"]),
    c('madrid', 40.4168, -3.7038, ["마드리드", "Madrid", "Madrid", "マドリード", "马德里", "Madrid", "Madrid", "Мадрид", "मैड्रिड", "Madrid", "Madrid", "มาดริด", "Madrid", "မက်ဒရစ်", "Madrid"]),
    c('moscow', 55.7558, 37.6173, ["모스크바", "Moscow", "Moscú", "モスクワ", "莫斯科", "Moscou", "Moskau", "Москва", "मॉस्को", "Moskow", "Moscow", "มอสโก", "Moskva", "မော်စကို", "Moscow"]),
    c('jakarta', -6.2088, 106.8456, ["자카르타", "Jakarta", "Yakarta", "ジャカルタ", "雅加达", "Jakarta", "Jakarta", "Джакарта", "जकार्ता", "Jakarta", "Jakarta", "จาการ์ตา", "Jakarta", "ဂျကာတာ", "Jakarta"]),
    c('kualalumpur', 3.139, 101.6869, ["쿠알라룸푸르", "Kuala Lumpur", "Kuala Lumpur", "クアラルンプール", "吉隆坡", "Kuala Lumpur", "Kuala Lumpur", "Куала-Лумпур", "कुआलालंपुर", "Kuala Lumpur", "Kuala Lumpur", "กัวลาลัมเปอร์", "Kuala Lumpur", "ကွာလာလမ်ပူ", "Kuala Lumpur"]),
    c('bangkok', 13.7563, 100.5018, ["방콕", "Bangkok", "Bangkok", "バンコク", "曼谷", "Bangkok", "Bangkok", "Бангкок", "बैंकॉक", "Bangkok", "Bangkok", "กรุงเทพฯ", "Bangkok", "ဘန်ကောက်", "Bangkok"]),
    c('hanoi', 21.0278, 105.8342, ["하노이", "Hanoi", "Hanói", "ハノイ", "河内", "Hanoï", "Hanoi", "Ханой", "हनोई", "Hanoi", "Hanoi", "ฮานอย", "Hà Nội", "ဟနွိုင်း", "Hanoi"]),
    c('yangon', 16.8409, 96.1735, ["양곤", "Yangon", "Yangón", "ヤンゴン", "仰光", "Rangoun", "Yangon", "Янгон", "यांगून", "Yangon", "Yangon", "ย่างกุ้ง", "Yangon", "ရန်ကုန်", "Yangon"]),
    c('manila', 14.5995, 120.9842, ["마닐라", "Manila", "Manila", "マニラ", "马尼拉", "Manille", "Manila", "Манила", "मनीला", "Manila", "Manila", "มะนิลา", "Manila", "မနီလာ", "Maynila"])
  ];

  var INDEX_NAME = {
    KOSPI: { ko: '코스피', en: 'KOSPI' },
    KOSDAQ: { ko: '코스닥', en: 'KOSDAQ' },
    SP500: { ko: 'S&P 500', en: 'S&P 500', zh: '标普500' },
    NASDAQ: { ko: '나스닥', en: 'NASDAQ', ja: 'ナスダック', zh: '纳斯达克' },
    NIKKEI: { ko: '닛케이 225', en: 'Nikkei 225', ja: '日経225', zh: '日经225', hi: 'निक्केई 225' },
    HANGSENG: { ko: '항셍', en: 'Hang Seng', ja: 'ハンセン', zh: '恒生指数', hi: 'हैंग सेंग' },
    DAX: { ko: 'DAX', en: 'DAX' },
    DOW: { ko: '다우존스', en: 'Dow Jones', ja: 'ダウ平均', zh: '道琼斯', ru: 'Доу-Джонс', hi: 'डाउ जोन्स' },
    SENSEX: { ko: '센섹스', en: 'Sensex', zh: '印度SENSEX', hi: 'सेंसेक्स' },
    NIFTY: { ko: '니프티 50', en: 'Nifty 50', ja: 'ニフティ50', zh: '印度NIFTY 50', hi: 'निफ़्टी 50' },
    FTSE: { ko: 'FTSE 100', en: 'FTSE 100', zh: '富时100' },
    CAC: { ko: 'CAC 40', en: 'CAC 40', zh: '法国CAC40' },
    IBEX: { ko: 'IBEX 35', en: 'IBEX 35' },
    STOXX50E: { ko: '유로스톡스 50', en: 'Euro Stoxx 50', ja: 'ユーロ・ストックス50', zh: '欧洲斯托克50', hi: 'यूरो स्टॉक्स 50' },
    SHANGHAI: { ko: '상하이종합', en: 'Shanghai Composite', ja: '上海総合', zh: '上证指数' },
    IDX: { ko: '인도네시아 IDX 종합', en: 'IDX Composite', id: 'IHSG', ja: 'IDX総合', zh: '印尼IDX综合', hi: 'IDX कंपोज़िट', th: 'IDX คอมโพสิต' },
    KLCI: { ko: '말레이시아 KLCI', en: 'FTSE Bursa Malaysia KLCI', ms: 'FTSE Bursa Malaysia KLCI', zh: '马来西亚KLCI' },
    SET: { ko: '태국 SET', en: 'SET Index', th: 'ดัชนี SET', vi: 'Chỉ số SET', zh: '泰国SET' },
    VNINDEX: { ko: '베트남 VN-Index', en: 'VN-Index', vi: 'VN-Index', zh: '越南VN指数' },
    PSEI: { ko: '필리핀 PSEi', en: 'PSEi', fil: 'PSEi', zh: '菲律宾PSEi' }
  };

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { if (v === null || v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  function detectLocale() {
    var list = [];
    try { if (navigator.languages && navigator.languages.length) list = Array.prototype.slice.call(navigator.languages); } catch (e) {}
    try { if (!list.length && navigator.language) list = [navigator.language]; } catch (e) {}
    for (var i = 0; i < list.length; i++) {
      var parts = String(list[i] || '').toLowerCase().replace('_', '-').split('-');
      var lang = parts[0];
      lang = LEGACY_LANG[lang] || lang;
      if (LANGS.indexOf(lang) < 0) continue;
      var sub = parts[1] || '';
      var reg = (SUBREGION[lang] && SUBREGION[lang][sub]) || LANG_REGION[lang] || 'us';
      if (!REGIONS[reg]) reg = 'us';
      return { lang: lang, region: reg };
    }
    // 기기 시간대(Intl)로 지역 추정 — 예: 아랍어를 못 읽는 기기라도 Asia/Jakarta 시간대면 인도네시아 판.
    try {
      var tzMap = { 'Asia/Jakarta': 'id', 'Asia/Makassar': 'id', 'Asia/Jayapura': 'id', 'Asia/Kuala_Lumpur': 'my', 'Asia/Kuching': 'my', 'Asia/Bangkok': 'th', 'Asia/Ho_Chi_Minh': 'vi', 'Asia/Saigon': 'vi', 'Asia/Yangon': 'mm', 'Asia/Rangoon': 'mm', 'Asia/Manila': 'ph' };
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && tzMap[tz] && REGIONS[tzMap[tz]]) return { lang: REGIONS[tzMap[tz]].lang, region: tzMap[tz] };
    } catch (e) {}
    return { lang: 'en', region: 'us' };
  }

  var det = detectLocale();
  var sL = LS.get('portal_lang', null); if (LANGS.indexOf(sL) < 0) sL = null;
  var sR = LS.get('portal_region', null); if (sR && !REGIONS[sR]) sR = null;
  var S = {
    lang: sL || det.lang,
    region: sR || det.region,
    regionAuto: !sR,
    weather: null, weatherAt: 0, weatherKey: '', weatherErr: false, fromCache: false,
    geo: LS.get('portal_geo', null),
    news: null, newsAt: 0, newsErr: false, newsFromCache: false, newsBusy: false,
    indices: null, indicesAt: 0, indicesErr: false,
    birthdate: null, profile: null, kind: 'zodiac', fid: { zodiac: 'capricorn', animal: 'dog' }
  };
  if (REGIONS[S.region].langs.indexOf(S.lang) < 0) {
    if (sL) S.region = LANG_REGION[S.lang] || 'us';
    else S.lang = REGIONS[S.region].langs[0];
  }
  (function initFortuneIdentity() {
    var fid = LS.get('mp_fid', null);
    if (fid && typeof fid === 'object') S.fid = fid;
    if (!S.fid || !S.fid.zodiac) S.fid = { zodiac: 'capricorn', animal: 'dog' };
    if (LS.get('mp_fkind', 'zodiac') === 'animal') S.kind = 'animal';
    try {
      var bd = localStorage.getItem('morning_pulse_birthdate');
      if (bd && F5 && F5.parseBirth(bd)) { S.birthdate = bd; S.profile = F5.profileOf(bd); }
    } catch (e) {}
  })();

  /* ───────────────────────── helpers ───────────────────────── */
  function t(k, vars) {
    var s;
    if (TP[S.lang] && TP[S.lang][k] !== undefined) s = TP[S.lang][k];
    else if (T[S.lang] && T[S.lang][k] !== undefined) s = T[S.lang][k];
    else if (T.en && T.en[k] !== undefined) s = T.en[k];
    else if (T.ko && T.ko[k] !== undefined) s = T.ko[k];
    else s = k;
    if (vars) s = String(s).replace(/\{(\w+)\}/g, function (m, x) { return vars[x] !== undefined ? vars[x] : m; });
    return s;
  }
  function nm(obj) { return obj ? (obj[S.lang] || obj.en || obj.ko || '') : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]; }); }
  function flagOf(cc) {
    if (cc === 'EU') return '🇪🇺';
    if (!cc || cc.length !== 2) return '';
    return String.fromCodePoint(0x1F1E6 + cc.charCodeAt(0) - 65) + String.fromCodePoint(0x1F1E6 + cc.charCodeAt(1) - 65);
  }
  var nfCache = {};
  function fmtNum(n, dec) {
    dec = dec === undefined ? 2 : dec;
    var key = LOCALE[S.lang] + ':' + dec;
    if (!nfCache[key]) { try { nfCache[key] = new Intl.NumberFormat(LOCALE[S.lang], { minimumFractionDigits: dec, maximumFractionDigits: dec }); } catch (e) { nfCache[key] = { format: function (x) { return Number(x).toFixed(dec); } }; } }
    return nfCache[key].format(n);
  }
  function hhmm(ms) { var d = new Date(ms); return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }
  function openExt(url) {
    var a = document.createElement('a');
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.style.position = 'absolute'; a.style.left = '-9999px';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { try { a.remove(); } catch (e) {} }, 0);
  }

  /* ───────────────────────── i18n 정적 적용 ───────────────────────── */
  function applyI18n() {
    document.documentElement.lang = HTML_LANG[S.lang] || S.lang;
    document.documentElement.dir = (S.lang === 'ar') ? 'rtl' : 'ltr';
    document.title = t('pTitle');
    var an = $('#appName'); if (an) an.textContent = (T[S.lang] && T[S.lang].appName) || '오늘한눈';
    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-ph]').forEach(function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-ph'))); });
    $$('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); });
    $$('[data-i18n-title]').forEach(function (el) { el.setAttribute('title', t(el.getAttribute('data-i18n-title'))); });
    var lb = $('#langBtn'); if (lb) lb.innerHTML = S.lang.toUpperCase() + ' <span class="caret" aria-hidden="true">▾</span>';
  }

  /* ───────────────────────── 메뉴(지역·언어) ───────────────────────── */
  function renderMenus() {
    var rm = $('#regionMenu');
    if (rm) {
      var h = '<button type="button" role="option" data-region="auto" class="' + (S.regionAuto ? 'active' : '') + '" aria-selected="' + (S.regionAuto ? 'true' : 'false') + '"><span class="rm-flag" aria-hidden="true">🌐</span><span>' + esc(t('pRegionAuto')) + '</span></button>';
      REGION_ORDER.forEach(function (code) {
        var r = REGIONS[code], on = !S.regionAuto && S.region === code;
        h += '<button type="button" role="option" data-region="' + code + '" class="' + (on ? 'active' : '') + '" aria-selected="' + (on ? 'true' : 'false') + '"><span class="rm-flag" aria-hidden="true">' + r.flag + '</span><span>' + esc(r.native) + '</span></button>';
      });
      rm.innerHTML = h;
    }
    var lm = $('#langMenu');
    if (lm) {
      lm.innerHTML = LANGS.map(function (code) {
        var on = code === S.lang;
        return '<button type="button" role="option" data-lang="' + code + '" class="' + (on ? 'active' : '') + '" aria-selected="' + (on ? 'true' : 'false') + '">' + esc(LANG_NAME[code]) + '</button>';
      }).join('');
    }
    var rb = $('#regionBtnTx');
    if (rb) {
      rb.textContent = S.regionAuto ? ('🌐 ' + t('pRegionAutoShort')) : (REGIONS[S.region].flag + ' ' + REGIONS[S.region].native);
    }
  }
  function closeMenus() {
    ['regionMenu', 'langMenu'].forEach(function (id) {
      var m = document.getElementById(id); if (m) m.hidden = true;
    });
    ['regionBtn', 'langBtn'].forEach(function (id) { var b = document.getElementById(id); if (b) b.setAttribute('aria-expanded', 'false'); });
  }
  function toggleMenu(id, btnId) {
    var m = document.getElementById(id), b = document.getElementById(btnId);
    var willOpen = m.hidden;
    closeMenus();
    if (willOpen) { m.hidden = false; b.setAttribute('aria-expanded', 'true'); }
  }

  function setLang(lang) {
    if (LANGS.indexOf(lang) < 0) return;
    closeMenus();
    S.lang = lang;
    LS.set('portal_lang', lang);
    if (REGIONS[S.region].langs.indexOf(lang) < 0) {
      S.region = LANG_REGION[lang] || 'us';
      S.regionAuto = false;
      LS.set('portal_region', S.region);
      clearGeo();
      loadWeather();
    }
    applyI18n();
    renderMenus();
    renderWeather();
    renderFortune();
    renderIndices();
    renderSearchDest();
    renderShopDest();
    renderNews();
  }
  function setRegion(code) {
    closeMenus();
    var d = detectLocale();
    if (code === 'auto') {
      LS.set('portal_region', null);
      S.regionAuto = true;
      S.region = d.region;
      if (!LS.get('portal_lang', null)) S.lang = d.lang;
      if (REGIONS[S.region].langs.indexOf(S.lang) < 0) S.lang = REGIONS[S.region].langs[0];
    } else {
      if (!REGIONS[code]) return;
      S.region = code;
      S.regionAuto = false;
      LS.set('portal_region', code);
      if (REGIONS[code].langs.indexOf(S.lang) < 0) { S.lang = REGIONS[code].lang; LS.set('portal_lang', S.lang); }
    }
    clearGeo();
    applyI18n();
    renderMenus();
    renderSearchDest();
    renderShopDest();
    loadWeather();
    renderIndices();
    renderNews();
    renderFortune();
  }
  function clearGeo() { S.geo = null; LS.set('portal_geo', null); }

  /* ───────────────────────── 날씨 (Open-Meteo · today/과 같은 소스) ───────────────────────── */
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
    var m = (T[S.lang] && T[S.lang].wmo) || (T.en && T.en.wmo) || (T.ko && T.ko.wmo) || {};
    return m[code] !== undefined ? m[code] : '—';
  }
  function snowWmo(code) { return (code >= 71 && code <= 77) || code === 85 || code === 86; }
  function precipIcon(pop, temp, code) {
    if (pop === null || pop === undefined) return '';
    if (snowWmo(code) || (typeof temp === 'number' && temp <= 0)) return '❄️';
    if (pop >= 50) return '🌧️';
    if (pop >= 20) return '🌦️';
    return '💧';
  }
  function currentCity() {
    if (S.geo && typeof S.geo.lat === 'number') return { id: 'geo', geo: true, lat: S.geo.lat, lon: S.geo.lon, names: null };
    var cid = REGIONS[S.region].city;
    for (var i = 0; i < CITIES.length; i++) if (CITIES[i].id === cid) return CITIES[i];
    return CITIES[0];
  }
  async function loadWeather() {
    var c = currentCity();
    S.weatherKey = c.id + '|' + c.lat + '|' + c.lon;
    renderWeather(); // 로딩 표시(도시 바뀐 경우 바로 반영)
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + c.lat + '&longitude=' + c.lon +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset' +
      '&forecast_days=2&timezone=auto&wind_speed_unit=ms';
    try {
      var res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var data = await res.json();
      if (!data.current || !data.daily) throw new Error('bad payload');
      S.weather = data; S.weatherAt = Date.now(); S.fromCache = false; S.weatherErr = false;
      LS.set('portal_wx_cache', { key: S.weatherKey, at: S.weatherAt, data: data });
    } catch (e) {
      var cache = LS.get('portal_wx_cache', null);
      if (cache && cache.key === S.weatherKey && cache.data) {
        S.weather = cache.data; S.weatherAt = cache.at; S.fromCache = true; S.weatherErr = false;
      } else {
        S.weather = null; S.weatherAt = 0; S.weatherErr = true; S.fromCache = false;
      }
    }
    renderWeather();
  }
  function renderWeather() {
    var el = $('#wxBody'); if (!el) return;
    var pill = $('#wxPill');
    var c = currentCity();
    if (!S.weather || S.weatherKey.indexOf(c.id + '|') !== 0) {
      el.innerHTML = '<span class="wx-empty">' + esc(S.weatherErr ? t('weatherFailShort') : t('loading')) + '</span>';
      if (pill) { pill.textContent = ''; pill.hidden = true; }
      return;
    }
    var d = S.weather, cur = d.current, code = cur.weather_code, isDay = cur.is_day !== 0;
    var place = c.geo ? t('myLocation') : nm(c.names);
    var hi = Math.round(d.daily.temperature_2m_max[0]), lo = Math.round(d.daily.temperature_2m_min[0]);
    var temp = Math.round(cur.temperature_2m), feels = Math.round(cur.apparent_temperature);
    var pop = (d.daily.precipitation_probability_max && d.daily.precipitation_probability_max[0] != null) ? Math.round(d.daily.precipitation_probability_max[0]) : null;
    el.innerHTML =
      '<span class="wx-emoji" aria-hidden="true">' + wmoEmoji(code, isDay) + '</span>' +
      '<span class="wx-temp">' + temp + '<span class="deg">°</span></span>' +
      '<span class="wx-info">' +
        '<span class="wx-place"><span class="wx-place-t">' + esc(place) + '</span>' +
          (pop !== null ? '<span class="wx-pop" aria-label="' + esc(t('rain')) + ' ' + pop + '%">' + precipIcon(pop, hi, d.daily.weather_code[0]) + ' ' + pop + '%</span>' : '') +
        '</span>' +
        '<span class="wx-desc">' + esc(wmoText(code)) + ' · ' + esc(t('feels')) + ' ' + feels + '°</span>' +
      '</span>' +
      '<span class="wx-hl"><span class="hi">' + esc(t('high')) + ' ' + hi + '°</span><span class="lo">' + esc(t('low')) + ' ' + lo + '°</span></span>';
    if (pill) {
      if (S.fromCache) { pill.hidden = false; pill.textContent = t('cachedNote', { time: hhmm(S.weatherAt) }); }
      else { pill.hidden = true; pill.textContent = ''; }
    }
    var gb = $('#geoBtn'); if (gb) gb.classList.toggle('on', !!(S.geo && c.geo));
  }
  function geoFail() {
    var el = $('#wxPill');
    if (el) { el.hidden = false; el.textContent = t('locDenied'); }
  }
  function useGeoPosition(pos) {
    S.geo = { lat: pos.coords.latitude, lon: pos.coords.longitude };
    LS.set('portal_geo', S.geo);
    loadWeather();
  }
  function requestGeo() {
    if (S.geo) { clearGeo(); loadWeather(); return; } // 한 번 더 누르면 대표 도시로
    if (!navigator.geolocation) { geoFail(); return; }
    var pill = $('#wxPill'); if (pill) { pill.hidden = false; pill.textContent = t('loading'); }
    navigator.geolocation.getCurrentPosition(useGeoPosition, geoFail, { timeout: 8000, maximumAge: 600000 });
  }
  function autoGeoIfGranted() {
    if (!S.regionAuto || S.geo) return;
    try {
      if (!navigator.geolocation || !navigator.permissions || !navigator.permissions.query) return;
      navigator.permissions.query({ name: 'geolocation' }).then(function (p) {
        if (p.state === 'granted') navigator.geolocation.getCurrentPosition(useGeoPosition, function () {}, { timeout: 8000, maximumAge: 600000 });
      }).catch(function () {});
    } catch (e) {}
  }

  /* ───────────────────────── 운세 (today/ fortune.js 엔진 그대로) ───────────────────────── */
  function zodiacObj(id) { for (var i = 0; i < F.ZODIACS.length; i++) if (F.ZODIACS[i].id === id) return F.ZODIACS[i]; return F.ZODIACS[9]; }
  function animalObj(id) { for (var i = 0; i < F.ANIMALS.length; i++) if (F.ANIMALS[i].id === id) return F.ANIMALS[i]; return F.ANIMALS[10]; }
  function fortuneItem() {
    var list = S.kind === 'zodiac' ? F.ZODIACS : F.ANIMALS;
    for (var i = 0; i < list.length; i++) if (list[i].id === S.fid[S.kind]) return list[i];
    return list[0];
  }
  function animalLabel(id) { return nm(animalObj(id).name) + (t('animalSuffix') || ''); }
  function ringSvg(score) {
    var R = 26, C = 2 * Math.PI * R, off = C * (1 - Math.max(0, Math.min(100, score)) / 100);
    return '<svg viewBox="0 0 64 64" aria-hidden="true">' +
      '<defs><linearGradient id="fxg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34D399"/><stop offset=".55" stop-color="#A3E635"/><stop offset="1" stop-color="#FBBF24"/></linearGradient></defs>' +
      '<circle cx="32" cy="32" r="' + R + '" fill="none" stroke="rgba(148,197,222,.20)" stroke-width="6"/>' +
      '<circle cx="32" cy="32" r="' + R + '" fill="none" stroke="url(#fxg)" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 32 32)"/>' +
      '</svg>';
  }
  function renderFortune() {
    var el = $('#fxBody'); if (!el) return;
    if (!F) { el.innerHTML = ''; return; }
    var kind = S.profile ? 'zodiac' : S.kind;
    var item = S.profile ? zodiacObj(S.profile.zodiac) : fortuneItem();
    var dateKey = F.dateKeyOf(new Date());
    var r = S.profile ? F.compute(dateKey, 'zodiac', S.profile.zodiac, S.birthdate) : F.compute(dateKey, S.kind, item.id);
    var g = F.grade(r.total);
    var signHtml = S.profile
      ? (zodiacObj(S.profile.zodiac).emoji + ' ' + esc(nm(zodiacObj(S.profile.zodiac).name)) + ' · ' + animalObj(S.profile.animal).emoji + ' ' + esc(animalLabel(S.profile.animal)))
      : (item.emoji + ' ' + esc(nm(item.name)));
    var thirdKey = r.third === 'health' ? 'health' : 'love';
    var lines = [
      { k: 'total', label: t('total'), text: nm(r.lines.total) },
      { k: 'money', label: t('money'), text: nm(r.lines.money) },
      { k: thirdKey, label: t(thirdKey), text: nm(r.lines[thirdKey]) }
    ].map(function (b) {
      return '<span class="fx-line ' + b.k + '"><span class="k">' + esc(b.label) + '</span><span class="v">' + esc(b.text) + '</span></span>';
    }).join('');
    el.innerHTML =
      '<span class="fx-ring" role="img" aria-label="' + esc(t('scoreLabel') + ' ' + r.total + t('scoreUnit').trim()) + '">' +
        ringSvg(r.total) +
        '<span class="fx-score"><span class="fx-n">' + r.total + '</span><span class="fx-u">' + esc(t('scoreUnit')) + '</span></span>' +
      '</span>' +
      '<span class="fx-main">' +
        '<span class="fx-sign-row"><span class="fx-sign">' + signHtml + '</span><span class="fx-grade">' + esc(nm(g.label)) + '</span></span>' +
        '<span class="fx-lines">' + lines + '</span>' +
      '</span>';
  }

  /* ───────────────────────── 뉴스 (../today/data/news.json · 제목 + 원문 링크만) ───────────────────────── */
  var NEWS_SRC = ['../today/data/news.json', 'https://jangh0232-oss.github.io/Smartcalcs/today/data/news.json'];
  var NEWS_CACHE_KEY = 'portal_news_cache';
  var NEWS_STALE_MS = 8 * 60 * 60 * 1000;
  var NEWS_SECTIONS = ['top', 'nation', 'business', 'world', 'tech', 'sports', 'ent'];
  function newsLangData() {
    var d = S.news; if (!d || !d.items) return null;
    function cnt(secMap) { var n = 0; if (!secMap) return 0; Object.keys(secMap).forEach(function (k) { if (Array.isArray(secMap[k])) n += secMap[k].length; }); return n; }
    var have = Object.keys(d.items).filter(function (l) { return cnt(d.items[l]) > 0; });
    if (!have.length) return null;
    var lang = (S.region === 'ph' && S.lang === 'en') ? 'en-ph' : S.lang, fb = false;
    if (have.indexOf(lang) < 0) { var alt = ['en', 'ko'].filter(function (l) { return have.indexOf(l) >= 0; }); lang = alt.length ? alt[0] : have[0]; fb = true; }
    return { lang: lang, fb: fb, bySec: d.items[lang] || {} };
  }
  function newsAllItems(d) {
    var out = [], seen = {};
    var secs = (S.news && Array.isArray(S.news.sections) && S.news.sections.length) ? S.news.sections : NEWS_SECTIONS;
    secs.forEach(function (sec) {
      (d.bySec[sec] || []).forEach(function (it) {
        if (!it || !it.t || !/^https?:\/\//i.test(String(it.u || ''))) return;
        var k = String(it.t).toLowerCase(); if (seen[k]) return; seen[k] = 1; out.push(it);
      });
    });
    out.sort(function (a, b) { return (Date.parse(b.p) || 0) - (Date.parse(a.p) || 0); });
    return out;
  }
  function newsGeneratedAt() { var d = S.news; var t0 = (d && d.generatedAt) ? Date.parse(d.generatedAt) : 0; return isNaN(t0) ? 0 : t0; }
  function newsIsOld() { var g = newsGeneratedAt(); return !g || (Date.now() - g > NEWS_STALE_MS); }
  async function loadNews(manual) {
    if (S.newsBusy) return;
    S.newsBusy = true;
    if (manual) renderNews();
    var data = null;
    for (var i = 0; i < NEWS_SRC.length && !data; i++) {
      try {
        var res = await fetch(NEWS_SRC[i], { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var j = await res.json();
        if (!j || !j.items || typeof j.items !== 'object' || !Object.keys(j.items).length) throw new Error('bad payload');
        data = j;
      } catch (e) { /* try next */ }
    }
    if (data) { S.news = data; S.newsAt = Date.now(); S.newsErr = false; S.newsFromCache = false; LS.set(NEWS_CACHE_KEY, { at: S.newsAt, data: data }); }
    else {
      var cache = LS.get(NEWS_CACHE_KEY, null);
      if (cache && cache.data && cache.data.items) { S.news = cache.data; S.newsAt = cache.at || 0; S.newsErr = false; S.newsFromCache = true; }
      else { S.news = null; S.newsAt = 0; S.newsErr = true; S.newsFromCache = false; }
    }
    S.newsBusy = false;
    renderNews();
  }
  /* ───────────────────────── 인기 검색어 자동 갱신 (매일 05:30) ─────────────────────────
   * ../data/shop_keywords.json — 매일 05:30 스케줄 작업이 갱신·푸시하는 파일(라이브: /Smartcalcs/data/shop_keywords.json).
   * 성공하면 REGIONS.kr.keywords 를 그 값으로 바꾸고, 지금 kr 판이면 인기 검색어 칩을 다시 그린다.
   * 실패·형식 오류(region!=='kr' · 4개 아님 · 길이 2~12 아님)면 portal.js 에 적힌 기본 keywords 를 그대로 둔다.
   * KR 판 위치 기준으로 상대 경로는 portal/ 의 한 단계 위 ../data/ . */
  async function loadShopKeywords() {
    try {
      var res = await fetch('../data/shop_keywords.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var data = await res.json();
      if (data && data.region === 'kr' && Array.isArray(data.keywords) && data.keywords.length === 4 &&
          data.keywords.every(function (k) { return typeof k === 'string' && k.trim().length >= 2 && k.trim().length <= 12; })) {
        REGIONS.kr.keywords = data.keywords.map(function (k) { return k.trim(); }).slice(0, 4);
        if (S.region === 'kr') renderShopDest();
      }
    } catch (e) { /* 실패하면 기본 keywords 4개를 그대로 둔다 */ }
  }
  function renderNews() {
    var ul = $('#newsList'); if (!ul) return;
    var pill = $('#newsPill');
    var d = newsLangData();
    if (!d) {
      ul.innerHTML = '<li class="news-empty">' + esc(S.newsErr ? t('newsFailShort') : t('loading')) + '</li>';
      if (pill) { pill.textContent = ''; pill.hidden = true; }
      return;
    }
    var items = newsAllItems(d).slice(0, 3);
    if (!items.length) {
      ul.innerHTML = '<li class="news-empty">' + esc(t('newsEmpty')) + '</li>';
      if (pill) pill.hidden = true;
      return;
    }
    ul.innerHTML = items.map(function (it) {
      return '<li class="news-li"><a class="news-a" href="' + esc(it.u) + '" target="_blank" rel="noopener noreferrer"' + (it.s ? ' title="' + esc(it.s) + '"' : '') + '>' +
        '<span class="ndot" aria-hidden="true"></span><span class="nt">' + esc(it.t) + '</span></a></li>';
    }).join('');
    if (pill) {
      var txt = '', cls = 'ch-pill';
      if (S.newsFromCache) { txt = t('newsCached'); cls += ' muted'; }
      else if (newsIsOld()) { txt = t('newsOld'); cls += ' muted'; }
      else { txt = t('updated') + ' ' + hhmm(newsGeneratedAt() || S.newsAt); }
      pill.className = cls; pill.textContent = txt;
      pill.hidden = false;
    }
  }

  /* ───────────────────────── 지수 (../today/data/indices.json + data/indices-extra.json) ───────────────────────── */
  var IDX_CACHE_KEY = 'portal_idx_cache';
  async function fetchJson(url) {
    var res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }
  async function loadIndices() {
    var base = null, extra = null;
    try { base = await fetchJson('../today/data/indices.json'); } catch (e) {}
    try { extra = await fetchJson('data/indices-extra.json'); } catch (e) {}
    if (base || extra) {
      var merged = [];
      var seen = {};
      [base, extra].forEach(function (src) {
        ((src && src.items) || []).forEach(function (it) {
          if (!it || !it.key || seen[it.key]) return;
          seen[it.key] = 1; merged.push(it);
        });
      });
      S.indices = merged; S.indicesAt = Date.now(); S.indicesErr = false;
      LS.set(IDX_CACHE_KEY, { at: S.indicesAt, items: merged });
    } else {
      var cache = LS.get(IDX_CACHE_KEY, null);
      if (cache && cache.items && cache.items.length) { S.indices = cache.items; S.indicesAt = cache.at || 0; S.indicesErr = false; }
      else { S.indices = null; S.indicesAt = 0; S.indicesErr = true; }
    }
    renderIndices();
  }
  function sparkSvg(vals, dir) {
    if (!vals || vals.length < 2) return '';
    var w = 46, h = 18, pad = 2;
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), span = (max - min) || 1;
    var pts = vals.map(function (v, i) { return [pad + (i / (vals.length - 1)) * (w - pad * 2), (h - pad) - ((v - min) / span) * (h - pad * 2)]; });
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var col = dir > 0 ? '#FF8C8C' : (dir < 0 ? '#7CC0FF' : '#94A3B8');
    var last = pts[pts.length - 1];
    return '<svg class="idx-spark-svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
      '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="2.1" fill="' + col + '"/></svg>';
  }
  function renderIndices() {
    var grid = $('#idxGrid'); if (!grid) return;
    if (!S.indices || !S.indices.length) {
      grid.innerHTML = '<span class="idx-empty">' + esc(S.indicesErr ? t('indicesFailShort') : t('loading')) + '</span>';
      return;
    }
    var map = {};
    S.indices.forEach(function (it) { map[it.key] = it; });
    var keys = (REGIONS[S.region].indices || []).slice();
    var picked = [];
    keys.forEach(function (k) { if (map[k] && picked.indexOf(map[k]) < 0) picked.push(map[k]); });
    S.indices.forEach(function (it) { if (picked.length < 4 && picked.indexOf(it) < 0) picked.push(it); });
    picked = picked.slice(0, 4);
    grid.innerHTML = picked.map(function (it) {
      var pct = Number(it.changePct) || 0;
      var dir = pct > 0.0001 ? 1 : (pct < -0.0001 ? -1 : 0);
      var cls = dir > 0 ? 'up' : (dir < 0 ? 'down' : 'flat');
      var arrow = dir > 0 ? '▲' : (dir < 0 ? '▼' : '–');
      var sign = dir > 0 ? '+' : '';
      var nameObj = INDEX_NAME[it.key] || { ko: it.name, en: it.name };
      var cc = it.cc || (it.flag ? '' : '');
      var flag = it.flag && it.flag.length <= 5 ? it.flag : flagOf(cc);
      return '<span class="idx-tile" data-key="' + esc(it.key) + '">' +
        '<span class="idx-top"><span class="idx-flag" aria-hidden="true">' + flag + '</span><span class="idx-name">' + esc(nm(nameObj)) + '</span>' +
          '<span class="idx-pct ' + cls + '">' + arrow + ' ' + sign + Math.abs(pct).toFixed(2) + '%</span></span>' +
        '<span class="idx-mid"><span class="idx-val">' + fmtNum(it.price) + '</span>' + sparkSvg(it.spark, dir) + '</span>' +
      '</span>';
    }).join('');
  }

  /* ───────────────────────── 검색 카드 ───────────────────────── */
  function renderSearchDest() {
    var row = $('#engineRow'); if (!row) return;
    var engines = REGIONS[S.region].engines || ['google'];
    row.innerHTML = engines.map(function (key, i) {
      var d = DEST[key];
      return '<button class="dst' + (i === 0 ? ' dst-main-ghost' : '') + '" type="button" data-dest="' + key + '">' +
        '<span class="d-badge ' + d.cls + '" aria-hidden="true">' + d.badge + '</span><span>' + esc(destName(key)) + '</span></button>';
    }).join('');
  }
  function runSearch(destKey, inputId) {
    var inp = document.getElementById(inputId);
    var q = inp ? String(inp.value || '').trim() : '';
    if (!q) { if (inp) inp.focus(); return; }
    openExt(DEST[destKey].url(q));
  }

  /* ───────────────────────── 쇼핑 카드 ───────────────────────── */
  function renderShopDest() {
    var r = REGIONS[S.region];
    var main = r.shop, alt = r.shopAlt;
    var mtx = $('#shopMainTx'), atx = $('#shopAltTx');
    if (mtx) mtx.textContent = '🛒 ' + t('pShopGo', { store: destName(main) });
    if (atx) atx.textContent = '🛍 ' + destName(alt);
    var mb = $('#shopMainBtn'), ab = $('#shopAltBtn');
    if (mb) mb.setAttribute('data-dest', main);
    if (ab) ab.setAttribute('data-dest', alt);
    /* '인기 검색어' 문구는 카드 헤더가 없어져 #kwRow 의 aria-label(data-i18n-aria="pPopular")로만 남긴다. */
    var kw = $('#kwRow');
    if (kw) {
      kw.innerHTML = (r.keywords || []).map(function (k) {
        return '<button class="kw" type="button" data-kw="' + esc(k) + '">' + esc(k) + '</button>';
      }).join('');
    }
  }

  /* ───────────────────────── 일괄 렌더 ───────────────────────── */
  function renderAll() {
    applyI18n();
    renderMenus();
    renderWeather();
    renderFortune();
    renderIndices();
    renderSearchDest();
    renderShopDest();
    renderNews();
  }

  /* ───────────────────────── 이벤트 ───────────────────────── */
  function bindEvents() {
    var rb = $('#regionBtn'), lb = $('#langBtn');
    if (rb) rb.addEventListener('click', function (e) { e.stopPropagation(); toggleMenu('regionMenu', 'regionBtn'); });
    if (lb) lb.addEventListener('click', function (e) { e.stopPropagation(); toggleMenu('langMenu', 'langBtn'); });
    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('.menu-wrap')) closeMenus();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenus(); });

    var rm = $('#regionMenu');
    if (rm) rm.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-region]');
      if (b) setRegion(b.getAttribute('data-region'));
    });
    var lm = $('#langMenu');
    if (lm) lm.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-lang]');
      if (b) setLang(b.getAttribute('data-lang'));
    });

    var sf = $('#searchForm');
    if (sf) sf.addEventListener('submit', function (e) { e.preventDefault(); runSearch((REGIONS[S.region].engines || ['google'])[0], 'searchInput'); });
    var er = $('#engineRow');
    if (er) er.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-dest]');
      if (b) runSearch(b.getAttribute('data-dest'), 'searchInput');
    });

    var shf = $('#shopForm');
    if (shf) shf.addEventListener('submit', function (e) { e.preventDefault(); runSearch(REGIONS[S.region].shop, 'shopInput'); });
    var mb = $('#shopMainBtn'), ab = $('#shopAltBtn');
    if (mb) mb.addEventListener('click', function () { runSearch(mb.getAttribute('data-dest') || REGIONS[S.region].shop, 'shopInput'); });
    if (ab) ab.addEventListener('click', function () { runSearch(ab.getAttribute('data-dest') || REGIONS[S.region].shopAlt, 'shopInput'); });
    var kw = $('#kwRow');
    if (kw) kw.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-kw]');
      if (!b) return;
      var inp = $('#shopInput');
      if (inp) inp.value = b.getAttribute('data-kw');
      runSearch(REGIONS[S.region].shop, 'shopInput');
    });

    var gb = $('#geoBtn'); if (gb) gb.addEventListener('click', requestGeo);
    var np = $('#newsPill'); if (np) np.addEventListener('click', function () { loadNews(true); });
  }

  function registerSW() {
    var okProto = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if ('serviceWorker' in navigator && okProto) {
      var doReg = function () { navigator.serviceWorker.register('sw.js').catch(function () {}); };
      if (document.readyState === 'complete') doReg(); else window.addEventListener('load', doReg);
    }
  }

  function init() {
    bindEvents();
    renderAll();
    loadNews();
    loadShopKeywords();
    loadWeather();
    loadIndices();
    autoGeoIfGranted();
    setInterval(function () {
      if (document.visibilityState !== 'visible') return;
      loadWeather();
      loadIndices();
      if (Date.now() - S.newsAt > 30 * 60 * 1000) loadNews();
    }, 10 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - S.weatherAt > 10 * 60 * 1000) loadWeather();
      if (Date.now() - S.newsAt > 30 * 60 * 1000) loadNews();
    });
    registerSW();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
