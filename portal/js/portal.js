/* 데이스냅 포털 시범판 (portal/) — 바닐라 JS, 외부 라이브러리 없음
 * 데이스냅(today/)의 4가지(뉴스·날씨·운세·지수)에 검색·쇼핑 두 카드를 더한 6카드 포털.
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

  var LANGS = ['ko', 'en', 'es', 'ja', 'zh', 'fr', 'de', 'ru', 'hi', 'id', 'ms', 'th', 'vi', 'my', 'fil', 'pt', 'ar', 'sw', 'am', 'nl', 'it', 'pl', 'uk', 'ro', 'cs', 'el', 'sv'];
  var LOCALE = { ko: 'ko-KR', en: 'en-US', es: 'es-ES', ja: 'ja-JP', zh: 'zh-CN', fr: 'fr-FR', de: 'de-DE', ru: 'ru-RU', hi: 'hi-IN', id: 'id-ID', ms: 'ms-MY', th: 'th-TH', vi: 'vi-VN', my: 'my-MM', fil: 'fil-PH', pt: 'pt-BR', ar: 'ar-EG', sw: 'sw-KE', am: 'am-ET', nl: 'nl-NL', it: 'it-IT', pl: 'pl-PL', uk: 'uk-UA', ro: 'ro-RO', cs: 'cs-CZ', el: 'el-GR', sv: 'sv-SE' };
  var HTML_LANG = { ko: 'ko', en: 'en', es: 'es', ja: 'ja', zh: 'zh-CN', fr: 'fr', de: 'de', ru: 'ru', hi: 'hi', id: 'id', ms: 'ms', th: 'th', vi: 'vi', my: 'my', fil: 'fil', pt: 'pt', ar: 'ar', sw: 'sw', am: 'am', nl: 'nl', it: 'it', pl: 'pl', uk: 'uk', ro: 'ro', cs: 'cs', el: 'el', sv: 'sv' };
  var LANG_NAME = { ko: '한국어', en: 'English', es: 'Español', ja: '日本語', zh: '中文', fr: 'Français', de: 'Deutsch', ru: 'Русский', hi: 'हिन्दी', id: 'Bahasa Indonesia', ms: 'Bahasa Melayu', th: 'ไทย', vi: 'Tiếng Việt', my: 'မြန်မာ', fil: 'Filipino', pt: 'Português', ar: 'العربية', sw: 'Kiswahili', am: 'አማርኛ', nl: 'Nederlands', it: 'Italiano', pl: 'Polski', uk: 'Українська', ro: 'Română', cs: 'Čeština', el: 'Ελληνικά', sv: 'Svenska' };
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
    lazadaPH:      { name: { ko: 'Lazada Philippines', en: 'Lazada Philippines' }, badge: '🛒', cls: 'b-lazada', url: function (q) { return 'https://www.lazada.com.ph/catalog/?q=' + u(q); } },
    // ── v16: 아프리카·남미·유럽 현지 대표 쇼핑몰 (제휴 코드 없는 곳은 일반 링크) ──
    jumiaNG: { name: { ko: "Jumia Nigeria", en: "Jumia Nigeria" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.jumia.com.ng/catalog/?q=' + u(q); } },
    konga: { name: { ko: "Konga", en: "Konga" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.konga.com/search?search=' + u(q); } },
    jijiNG: { name: { ko: "Jiji Nigeria", en: "Jiji Nigeria" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://jiji.ng/search?query=' + u(q); } },
    jijiET: { name: { ko: "Jiji Ethiopia", en: "Jiji Ethiopia" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://jiji.com.et/search?query=' + u(q); } },
    jumiaEG: { name: { ko: "Jumia Egypt", en: "Jumia Egypt" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.jumia.com.eg/catalog/?q=' + u(q); } },
    amazonEG: { name: { ko: "Amazon.eg", en: "Amazon.eg" }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.eg/s?k=' + u(q); } },
    jijiTZ: { name: { ko: "Jiji Tanzania", en: "Jiji Tanzania" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://jiji.co.tz/search?query=' + u(q); } },
    takealot: { name: { ko: "Takealot", en: "Takealot" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.takealot.com/all?qsearch=' + u(q); } },
    jumiaKE: { name: { ko: "Jumia Kenya", en: "Jumia Kenya" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.jumia.co.ke/catalog/?q=' + u(q); } },
    jijiKE: { name: { ko: "Jiji Kenya", en: "Jiji Kenya" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://jiji.co.ke/search?query=' + u(q); } },
    jumiaUG: { name: { ko: "Jumia Uganda", en: "Jumia Uganda" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.jumia.ug/catalog/?q=' + u(q); } },
    jijiUG: { name: { ko: "Jiji Uganda", en: "Jiji Uganda" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://jiji.ug/search?query=' + u(q); } },
    jumiaDZ: { name: { ko: "Jumia Algérie", en: "Jumia Algérie" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.jumia.dz/catalog/?q=' + u(q); } },
    jumiaMA: { name: { ko: "Jumia Maroc", en: "Jumia Maroc" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.jumia.ma/catalog/?q=' + u(q); } },
    jumiaTN: { name: { ko: "Jumia Tunisie", en: "Jumia Tunisie" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.jumia.com.tn/catalog/?q=' + u(q); } },
    jumiaGH: { name: { ko: "Jumia Ghana", en: "Jumia Ghana" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.jumia.com.gh/catalog/?q=' + u(q); } },
    jijiGH: { name: { ko: "Jiji Ghana", en: "Jiji Ghana" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://jiji.com.gh/search?query=' + u(q); } },
    jumiaCI: { name: { ko: "Jumia Côte d'Ivoire", en: "Jumia Côte d'Ivoire" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.jumia.ci/catalog/?q=' + u(q); } },
    jumiaCM: { name: { ko: "Jumia Cameroun", en: "Jumia Cameroun" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.jumia.cm/catalog/?q=' + u(q); } },
    jumiaSN: { name: { ko: "Jumia Sénégal", en: "Jumia Sénégal" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.jumia.sn/catalog/?q=' + u(q); } },
    mercadoLivreBR: { name: { ko: "Mercado Livre", en: "Mercado Livre" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://lista.mercadolivre.com.br/' + u(q); } },
    amazonBR: { name: { ko: "Amazon.com.br", en: "Amazon.com.br" }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.com.br/s?k=' + u(q); } },
    shopeeBR: { name: { ko: "Shopee Brasil", en: "Shopee Brasil" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://shopee.com.br/search?keyword=' + u(q); } },
    mercadoLibreMX: { name: { ko: "Mercado Libre México", en: "Mercado Libre México" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://listado.mercadolibre.com.mx/' + u(q); } },
    amazonMX: { name: { ko: "Amazon.com.mx", en: "Amazon.com.mx" }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.com.mx/s?k=' + u(q); } },
    mercadoLibreAR: { name: { ko: "Mercado Libre Argentina", en: "Mercado Libre Argentina" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://listado.mercadolibre.com.ar/' + u(q); } },
    mercadoLibreCL: { name: { ko: "Mercado Libre Chile", en: "Mercado Libre Chile" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://listado.mercadolibre.cl/' + u(q); } },
    mercadoLibreCO: { name: { ko: "Mercado Libre Colombia", en: "Mercado Libre Colombia" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://listado.mercadolibre.com.co/' + u(q); } },
    mercadoLibrePE: { name: { ko: "Mercado Libre Perú", en: "Mercado Libre Perú" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://listado.mercadolibre.com.pe/' + u(q); } },
    mercadoLibreVE: { name: { ko: "Mercado Libre Venezuela", en: "Mercado Libre Venezuela" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://listado.mercadolibre.com.ve/' + u(q); } },
    mercadoLibreEC: { name: { ko: "Mercado Libre Ecuador", en: "Mercado Libre Ecuador" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://listado.mercadolibre.com.ec/' + u(q); } },
    mercadoLibreBO: { name: { ko: "Mercado Libre Bolivia", en: "Mercado Libre Bolivia" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://listado.mercadolibre.com.bo/' + u(q); } },
    mercadoLibrePY: { name: { ko: "Mercado Libre Paraguay", en: "Mercado Libre Paraguay" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://listado.mercadolibre.com.py/' + u(q); } },
    mercadoLibreUY: { name: { ko: "Mercado Libre Uruguay", en: "Mercado Libre Uruguay" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://listado.mercadolibre.com.uy/' + u(q); } },
    amazonIT: { name: { ko: "Amazon.it", en: "Amazon.it" }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.it/s?k=' + u(q); } },
    rozetka: { name: { ko: "Rozetka", en: "Rozetka" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://rozetka.com.ua/ua/search/?text=' + u(q); } },
    promUA: { name: { ko: "Prom.ua", en: "Prom.ua" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://prom.ua/ua/search?search_term=' + u(q); } },
    allegro: { name: { ko: "Allegro", en: "Allegro" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://allegro.pl/listing?string=' + u(q); } },
    emagRO: { name: { ko: "eMAG", en: "eMAG" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.emag.ro/search/' + u(q); } },
    altexRO: { name: { ko: "Altex", en: "Altex" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://altex.ro/cauta/?q=' + u(q); } },
    bolNL: { name: { ko: "bol", en: "bol" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.bol.com/nl/nl/s/?searchtext=' + u(q); } },
    amazonNL: { name: { ko: "Amazon.nl", en: "Amazon.nl" }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.nl/s?k=' + u(q); } },
    bolBE: { name: { ko: "bol", en: "bol" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.bol.com/be/nl/s/?searchtext=' + u(q); } },
    amazonBE: { name: { ko: "Amazon.com.be", en: "Amazon.com.be" }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.com.be/s?k=' + u(q); } },
    alzaCZ: { name: { ko: "Alza.cz", en: "Alza.cz" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.alza.cz/search.htm?exps=' + u(q); } },
    skroutzGR: { name: { ko: "Skroutz", en: "Skroutz" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.skroutz.gr/search?keyphrase=' + u(q); } },
    wortenPT: { name: { ko: "Worten", en: "Worten" }, badge: '🛒', cls: 'b-shopee', url: function (q) { return 'https://www.worten.pt/search?query=' + u(q); } },
    amazonSE: { name: { ko: "Amazon.se", en: "Amazon.se" }, badge: '🛒', cls: 'b-amazon', url: function (q) { return 'https://www.amazon.se/s?k=' + u(q); } }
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
          keywords: ['wireless earbuds', 'air fryer', 'power bank', 'yoga mat'] },
    // ── v16: 아프리카 32 · 남미+멕시코 14 · 유럽 10 ──
    ng: { flag: "🇳🇬", native: "Nigeria", cc: "NG", langs: ['en'], lang: "en", city: "lagos",
          indices: ['JSE', 'FTSE', 'SP500', 'DAX'], engines: ['google'], shop: "jumiaNG", shopAlt: "konga",
          keywords: ["wireless earbuds", "air fryer", "power bank", "running shoes"] },
    et: { flag: "🇪🇹", native: "ኢትዮጵያ", cc: "ET", langs: ['am', 'en'], lang: "am", city: "addisababa",
          indices: ['JSE', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "jijiET",
          keywords: ["wireless earbuds", "air fryer", "power bank", "running shoes"] },
    eg: { flag: "🇪🇬", native: "مصر", cc: "EG", langs: ['ar', 'en'], lang: "ar", city: "cairo",
          indices: ['EGX30', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "jumiaEG", shopAlt: "amazonEG",
          keywords: ["سماعات لاسلكية", "قلاية هوائية", "باور بانك", "حذاء رياضي"] },
    cd: { flag: "🇨🇩", native: "RD Congo", cc: "CD", langs: ['fr', 'en'], lang: "fr", city: "kinshasa",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["écouteurs sans fil", "airfryer", "batterie externe", "baskets de course"] },
    tz: { flag: "🇹🇿", native: "Tanzania", cc: "TZ", langs: ['sw', 'en'], lang: "sw", city: "daressalaam",
          indices: ['JSE', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "jijiTZ", shopAlt: "googleShopping",
          keywords: ["earphone bluetooth", "kikaangio cha hewa", "power bank", "viatu vya kukimbia"] },
    za: { flag: "🇿🇦", native: "South Africa", cc: "ZA", langs: ['en'], lang: "en", city: "johannesburg",
          indices: ['JSE', 'FTSE', 'SP500', 'DAX'], engines: ['google'], shop: "takealot", shopAlt: "googleShopping",
          keywords: ["wireless earbuds", "air fryer", "power bank", "sneakers"] },
    ke: { flag: "🇰🇪", native: "Kenya", cc: "KE", langs: ['sw', 'en'], lang: "sw", city: "nairobi",
          indices: ['JSE', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "jumiaKE", shopAlt: "jijiKE",
          keywords: ["earphone bluetooth", "kikaangio cha hewa", "power bank", "viatu vya kukimbia"] },
    sd: { flag: "🇸🇩", native: "السودان", cc: "SD", langs: ['ar', 'en'], lang: "ar", city: "khartoum",
          indices: ['EGX30', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["سماعات لاسلكية", "قلاية هوائية", "باور بانك", "حذاء رياضي"] },
    ug: { flag: "🇺🇬", native: "Uganda", cc: "UG", langs: ['en', 'sw'], lang: "en", city: "kampala",
          indices: ['JSE', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "jumiaUG", shopAlt: "jijiUG",
          keywords: ["wireless earbuds", "air fryer", "power bank", "running shoes"] },
    dz: { flag: "🇩🇿", native: "الجزائر", cc: "DZ", langs: ['ar', 'fr', 'en'], lang: "ar", city: "algiers",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "jumiaDZ", shopAlt: "googleShopping",
          keywords: ["سماعات لاسلكية", "قلاية هوائية", "باور بانك", "حذاء رياضي"] },
    ao: { flag: "🇦🇴", native: "Angola", cc: "AO", langs: ['pt', 'en'], lang: "pt", city: "luanda",
          indices: ['BVSP', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["fones de ouvido", "air fryer", "power bank", "tênis de corrida"] },
    ma: { flag: "🇲🇦", native: "المغرب", cc: "MA", langs: ['ar', 'fr', 'en'], lang: "ar", city: "casablanca",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "jumiaMA", shopAlt: "googleShopping",
          keywords: ["سماعات لاسلكية", "قلاية هوائية", "باور بانك", "حذاء رياضي"] },
    mz: { flag: "🇲🇿", native: "Moçambique", cc: "MZ", langs: ['pt', 'en'], lang: "pt", city: "maputo",
          indices: ['JSE', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["fones de ouvido", "air fryer", "power bank", "tênis de corrida"] },
    gh: { flag: "🇬🇭", native: "Ghana", cc: "GH", langs: ['en'], lang: "en", city: "accra",
          indices: ['JSE', 'FTSE', 'SP500', 'DAX'], engines: ['google'], shop: "jumiaGH", shopAlt: "jijiGH",
          keywords: ["wireless earbuds", "air fryer", "power bank", "running shoes"] },
    mg: { flag: "🇲🇬", native: "Madagasikara", cc: "MG", langs: ['fr', 'en'], lang: "fr", city: "antananarivo",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["écouteurs sans fil", "airfryer", "batterie externe", "baskets de course"] },
    ci: { flag: "🇨🇮", native: "Côte d'Ivoire", cc: "CI", langs: ['fr', 'en'], lang: "fr", city: "abidjan",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "jumiaCI", shopAlt: "googleShopping",
          keywords: ["écouteurs sans fil", "airfryer", "batterie externe", "baskets de course"] },
    cm: { flag: "🇨🇲", native: "Cameroun", cc: "CM", langs: ['fr', 'en'], lang: "fr", city: "douala",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "jumiaCM", shopAlt: "googleShopping",
          keywords: ["écouteurs sans fil", "airfryer", "batterie externe", "baskets de course"] },
    ne: { flag: "🇳🇪", native: "Niger", cc: "NE", langs: ['fr', 'en'], lang: "fr", city: "niamey",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["écouteurs sans fil", "airfryer", "batterie externe", "baskets de course"] },
    ml: { flag: "🇲🇱", native: "Mali", cc: "ML", langs: ['fr', 'en'], lang: "fr", city: "bamako",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["écouteurs sans fil", "airfryer", "batterie externe", "baskets de course"] },
    bf: { flag: "🇧🇫", native: "Burkina Faso", cc: "BF", langs: ['fr', 'en'], lang: "fr", city: "ouagadougou",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["écouteurs sans fil", "airfryer", "batterie externe", "baskets de course"] },
    mw: { flag: "🇲🇼", native: "Malawi", cc: "MW", langs: ['en'], lang: "en", city: "lilongwe",
          indices: ['JSE', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["wireless earbuds", "air fryer", "power bank", "running shoes"] },
    zm: { flag: "🇿🇲", native: "Zambia", cc: "ZM", langs: ['en'], lang: "en", city: "lusaka",
          indices: ['JSE', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["wireless earbuds", "air fryer", "power bank", "running shoes"] },
    td: { flag: "🇹🇩", native: "Tchad", cc: "TD", langs: ['fr', 'en'], lang: "fr", city: "ndjamena",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["écouteurs sans fil", "airfryer", "batterie externe", "baskets de course"] },
    so: { flag: "🇸🇴", native: "Soomaaliya", cc: "SO", langs: ['ar', 'en'], lang: "ar", city: "mogadishu",
          indices: ['EGX30', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["سماعات لاسلكية", "قلاية هوائية", "باور بانك", "حذاء رياضي"] },
    sn: { flag: "🇸🇳", native: "Sénégal", cc: "SN", langs: ['fr', 'en'], lang: "fr", city: "dakar",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "jumiaSN", shopAlt: "googleShopping",
          keywords: ["écouteurs sans fil", "airfryer", "batterie externe", "baskets de course"] },
    zw: { flag: "🇿🇼", native: "Zimbabwe", cc: "ZW", langs: ['en'], lang: "en", city: "harare",
          indices: ['JSE', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["wireless earbuds", "air fryer", "power bank", "running shoes"] },
    gn: { flag: "🇬🇳", native: "Guinée", cc: "GN", langs: ['fr', 'en'], lang: "fr", city: "conakry",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["écouteurs sans fil", "airfryer", "batterie externe", "baskets de course"] },
    bj: { flag: "🇧🇯", native: "Bénin", cc: "BJ", langs: ['fr', 'en'], lang: "fr", city: "cotonou",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["écouteurs sans fil", "airfryer", "batterie externe", "baskets de course"] },
    rw: { flag: "🇷🇼", native: "Rwanda", cc: "RW", langs: ['en', 'fr'], lang: "en", city: "kigali",
          indices: ['JSE', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["wireless earbuds", "air fryer", "power bank", "running shoes"] },
    bi: { flag: "🇧🇮", native: "Burundi", cc: "BI", langs: ['fr', 'en'], lang: "fr", city: "bujumbura",
          indices: ['JSE', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["écouteurs sans fil", "airfryer", "batterie externe", "baskets de course"] },
    ss: { flag: "🇸🇸", native: "South Sudan", cc: "SS", langs: ['en'], lang: "en", city: "juba",
          indices: ['JSE', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["wireless earbuds", "air fryer", "power bank", "running shoes"] },
    tn: { flag: "🇹🇳", native: "تونس", cc: "TN", langs: ['ar', 'fr', 'en'], lang: "ar", city: "tunis",
          indices: ['CAC', 'SP500', 'FTSE', 'DAX'], engines: ['google'], shop: "jumiaTN", shopAlt: "googleShopping",
          keywords: ["سماعات لاسلكية", "قلاية هوائية", "باور بانك", "حذاء رياضي"] },
    br: { flag: "🇧🇷", native: "Brasil", cc: "BR", langs: ['pt', 'en'], lang: "pt", city: "saopaulo",
          indices: ['BVSP', 'SP500', 'NASDAQ', 'DOW'], engines: ['google'], shop: "mercadoLivreBR", shopAlt: "amazonBR",
          keywords: ["fones de ouvido", "air fryer", "power bank", "tênis de corrida"] },
    mx: { flag: "🇲🇽", native: "México", cc: "MX", langs: ['es', 'en'], lang: "es", city: "mexicocity",
          indices: ['MXX', 'SP500', 'NASDAQ', 'DOW'], engines: ['google'], shop: "mercadoLibreMX", shopAlt: "amazonMX",
          keywords: ["auriculares inalámbricos", "freidora de aire", "batería externa", "tenis para correr"] },
    ar: { flag: "🇦🇷", native: "Argentina", cc: "AR", langs: ['es', 'en'], lang: "es", city: "buenosaires",
          indices: ['MERV', 'SP500', 'DOW', 'BVSP'], engines: ['google'], shop: "mercadoLibreAR", shopAlt: "googleShopping",
          keywords: ["auriculares inalámbricos", "freidora de aire", "batería externa", "zapatillas para correr"] },
    cl: { flag: "🇨🇱", native: "Chile", cc: "CL", langs: ['es', 'en'], lang: "es", city: "santiago",
          indices: ['SP500', 'DOW', 'BVSP', 'MXX'], engines: ['google'], shop: "mercadoLibreCL", shopAlt: "googleShopping",
          keywords: ["auriculares inalámbricos", "freidora de aire", "batería externa", "zapatillas para correr"] },
    co: { flag: "🇨🇴", native: "Colombia", cc: "CO", langs: ['es', 'en'], lang: "es", city: "bogota",
          indices: ['SP500', 'DOW', 'BVSP', 'MXX'], engines: ['google'], shop: "mercadoLibreCO", shopAlt: "googleShopping",
          keywords: ["auriculares inalámbricos", "freidora de aire", "batería externa", "zapatillas para correr"] },
    pe: { flag: "🇵🇪", native: "Perú", cc: "PE", langs: ['es', 'en'], lang: "es", city: "lima",
          indices: ['SP500', 'DOW', 'BVSP', 'MXX'], engines: ['google'], shop: "mercadoLibrePE", shopAlt: "googleShopping",
          keywords: ["auriculares inalámbricos", "freidora de aire", "batería externa", "zapatillas para correr"] },
    ve: { flag: "🇻🇪", native: "Venezuela", cc: "VE", langs: ['es', 'en'], lang: "es", city: "caracas",
          indices: ['SP500', 'DOW', 'BVSP', 'MXX'], engines: ['google'], shop: "mercadoLibreVE", shopAlt: "googleShopping",
          keywords: ["auriculares inalámbricos", "freidora de aire", "batería externa", "zapatillas para correr"] },
    ec: { flag: "🇪🇨", native: "Ecuador", cc: "EC", langs: ['es', 'en'], lang: "es", city: "quito",
          indices: ['SP500', 'DOW', 'BVSP', 'MXX'], engines: ['google'], shop: "mercadoLibreEC", shopAlt: "googleShopping",
          keywords: ["auriculares inalámbricos", "freidora de aire", "batería externa", "zapatillas para correr"] },
    bo: { flag: "🇧🇴", native: "Bolivia", cc: "BO", langs: ['es', 'en'], lang: "es", city: "lapaz",
          indices: ['SP500', 'DOW', 'BVSP', 'MXX'], engines: ['google'], shop: "mercadoLibreBO", shopAlt: "googleShopping",
          keywords: ["auriculares inalámbricos", "freidora de aire", "batería externa", "zapatillas para correr"] },
    py: { flag: "🇵🇾", native: "Paraguay", cc: "PY", langs: ['es', 'en'], lang: "es", city: "asuncion",
          indices: ['SP500', 'DOW', 'BVSP', 'MXX'], engines: ['google'], shop: "mercadoLibrePY", shopAlt: "googleShopping",
          keywords: ["auriculares inalámbricos", "freidora de aire", "batería externa", "zapatillas para correr"] },
    uy: { flag: "🇺🇾", native: "Uruguay", cc: "UY", langs: ['es', 'en'], lang: "es", city: "montevideo",
          indices: ['SP500', 'DOW', 'BVSP', 'MXX'], engines: ['google'], shop: "mercadoLibreUY", shopAlt: "googleShopping",
          keywords: ["auriculares inalámbricos", "freidora de aire", "batería externa", "zapatillas para correr"] },
    sr: { flag: "🇸🇷", native: "Suriname", cc: "SR", langs: ['nl', 'en'], lang: "nl", city: "paramaribo",
          indices: ['SP500', 'DOW', 'BVSP', 'MXX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["draadloze oordopjes", "airfryer", "powerbank", "loopschoenen"] },
    gy: { flag: "🇬🇾", native: "Guyana", cc: "GY", langs: ['en'], lang: "en", city: "georgetown",
          indices: ['SP500', 'DOW', 'BVSP', 'MXX'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["wireless earbuds", "air fryer", "power bank", "running shoes"] },
    gf: { flag: "🇬🇫", native: "Guyane", cc: "GF", langs: ['fr', 'en'], lang: "fr", city: "cayenne",
          indices: ['SP500', 'DOW', 'BVSP', 'CAC'], engines: ['google'], shop: "googleShopping", shopAlt: "googleShopping",
          keywords: ["écouteurs sans fil", "airfryer", "batterie externe", "baskets de course"] },
    it: { flag: "🇮🇹", native: "Italia", cc: "IT", langs: ['it', 'en'], lang: "it", city: "rome",
          indices: ['FTSEMIB', 'STOXX50E', 'DAX', 'SP500'], engines: ['google', 'bing'], shop: "amazonIT", shopAlt: "googleShopping",
          keywords: ["auricolari wireless", "friggitrice ad aria", "power bank", "scarpe da corsa"] },
    ua: { flag: "🇺🇦", native: "Україна", cc: "UA", langs: ['uk', 'en'], lang: "uk", city: "kyiv",
          indices: ['STOXX50E', 'DAX', 'SP500', 'FTSE'], engines: ['google'], shop: "rozetka", shopAlt: "promUA",
          keywords: ["бездротові навушники", "аерогриль", "павербанк", "кросівки для бігу"] },
    pl: { flag: "🇵🇱", native: "Polska", cc: "PL", langs: ['pl', 'en'], lang: "pl", city: "warsaw",
          indices: ['STOXX50E', 'DAX', 'SP500', 'FTSE'], engines: ['google', 'bing'], shop: "allegro", shopAlt: "googleShopping",
          keywords: ["słuchawki bezprzewodowe", "frytkownica beztłuszczowa", "powerbank", "buty do biegania"] },
    ro: { flag: "🇷🇴", native: "România", cc: "RO", langs: ['ro', 'en'], lang: "ro", city: "bucharest",
          indices: ['STOXX50E', 'DAX', 'SP500', 'FTSE'], engines: ['google', 'bing'], shop: "emagRO", shopAlt: "altexRO",
          keywords: ["căști wireless", "friteuză cu aer", "battery bank", "adidași de alergare"] },
    nl: { flag: "🇳🇱", native: "Nederland", cc: "NL", langs: ['nl', 'en'], lang: "nl", city: "amsterdam",
          indices: ['AEX', 'STOXX50E', 'DAX', 'SP500'], engines: ['google', 'bing'], shop: "bolNL", shopAlt: "amazonNL",
          keywords: ["draadloze oordopjes", "airfryer", "powerbank", "loopschoenen"] },
    be: { flag: "🇧🇪", native: "België", cc: "BE", langs: ['nl', 'fr', 'en'], lang: "nl", city: "brussels",
          indices: ['BEL20', 'STOXX50E', 'DAX', 'CAC'], engines: ['google', 'bing'], shop: "bolBE", shopAlt: "amazonBE",
          keywords: ["draadloze oordopjes", "airfryer", "powerbank", "loopschoenen"] },
    cz: { flag: "🇨🇿", native: "Česko", cc: "CZ", langs: ['cs', 'en'], lang: "cs", city: "prague",
          indices: ['STOXX50E', 'DAX', 'SP500', 'FTSE'], engines: ['google', 'bing'], shop: "alzaCZ", shopAlt: "googleShopping",
          keywords: ["bezdrátová sluchátka", "horkovzdušná fritéza", "powerbanka", "běžecké boty"] },
    gr: { flag: "🇬🇷", native: "Ελλάδα", cc: "GR", langs: ['el', 'en'], lang: "el", city: "athens",
          indices: ['STOXX50E', 'DAX', 'SP500', 'FTSE'], engines: ['google', 'bing'], shop: "skroutzGR", shopAlt: "googleShopping",
          keywords: ["ασύρματα ακουστικά", "φριτέζα αέρος", "power bank", "παπούτσια τρεξίματος"] },
    pt: { flag: "🇵🇹", native: "Portugal", cc: "PT", langs: ['pt', 'en'], lang: "pt", city: "lisbon",
          indices: ['STOXX50E', 'IBEX', 'DAX', 'SP500'], engines: ['google', 'bing'], shop: "wortenPT", shopAlt: "googleShopping",
          keywords: ["fones de ouvido", "air fryer", "power bank", "tênis de corrida"] },
    se: { flag: "🇸🇪", native: "Sverige", cc: "SE", langs: ['sv', 'en'], lang: "sv", city: "stockholm",
          indices: ['OMXS30', 'STOXX50E', 'DAX', 'SP500'], engines: ['google', 'bing'], shop: "amazonSE", shopAlt: "googleShopping",
          keywords: ["trådlösa hörlurar", "airfryer", "powerbank", "löparskor"] }
  };
  var REGION_ORDER = ['kr', 'us', 'jp', 'cn', 'in', 'uk', 'de', 'fr', 'es', 'ru', 'id', 'my', 'th', 'vi', 'mm', 'ph', 'ng', 'et', 'eg', 'cd', 'tz', 'za', 'ke', 'sd', 'ug', 'dz', 'ao', 'ma', 'mz', 'gh', 'mg', 'ci', 'cm', 'ne', 'ml', 'bf', 'mw', 'zm', 'td', 'so', 'sn', 'zw', 'gn', 'bj', 'rw', 'bi', 'ss', 'tn', 'br', 'mx', 'ar', 'cl', 'co', 'pe', 've', 'ec', 'bo', 'py', 'uy', 'sr', 'gy', 'gf', 'it', 'ua', 'pl', 'ro', 'nl', 'be', 'cz', 'gr', 'pt', 'se'];
  var LANG_REGION = { ko: 'kr', en: 'us', es: 'es', ja: 'jp', zh: 'cn', fr: 'fr', de: 'de', ru: 'ru', hi: 'in', id: 'id', ms: 'my', th: 'th', vi: 'vi', my: 'mm', fil: 'ph', pt: 'br', ar: 'eg', sw: 'ke', am: 'et', nl: 'nl', it: 'it', pl: 'pl', uk: 'ua', ro: 'ro', cs: 'cz', el: 'gr', sv: 'se' };
  var SUBREGION = {
    ko: { kr: 'kr' },
    en: { us: 'us', gb: 'uk', uk: 'uk', in: 'in', au: 'us', ca: 'us', nz: 'us', ie: 'uk', sg: 'us', ph: 'ph', my: 'my', za: 'za', ng: 'ng', gh: 'gh', ke: 'ke', ug: 'ug', mw: 'mw', zm: 'zm', zw: 'zw', rw: 'rw', ss: 'ss', gy: 'gy' },
    es: { es: 'es', mx: 'mx', ar: 'ar', cl: 'cl', co: 'co', pe: 'pe', ve: 've', ec: 'ec', bo: 'bo', py: 'py', uy: 'uy', us: 'us' },
    ja: { jp: 'jp' },
    zh: { cn: 'cn', tw: 'cn', hk: 'cn', sg: 'cn' },
    fr: { fr: 'fr', be: 'be', ca: 'fr', ch: 'fr', ci: 'ci', cm: 'cm', sn: 'sn', mg: 'mg', cd: 'cd', ne: 'ne', ml: 'ml', bf: 'bf', td: 'td', gn: 'gn', bj: 'bj', bi: 'bi', gf: 'gf' },
    de: { de: 'de', at: 'de', ch: 'de' },
    ru: { ru: 'ru', by: 'ru', kz: 'ru' },
    hi: { in: 'in' },
    id: { id: 'id' },
    ms: { ms: 'my', bn: 'my' },
    th: { th: 'th' },
    vi: { vi: 'vi' },
    my: { mm: 'mm' },
    fil: { ph: 'ph' },
    pt: { pt: 'pt', br: 'br', ao: 'ao', mz: 'mz' },
    ar: { eg: 'eg', sd: 'sd', dz: 'dz', ma: 'ma', tn: 'tn', so: 'so' },
    sw: { ke: 'ke', tz: 'tz', ug: 'ug' },
    am: { et: 'et' },
    nl: { nl: 'nl', be: 'be', sr: 'sr' },
    it: { it: 'it' },
    pl: { pl: 'pl' },
    uk: { ua: 'ua' },
    ro: { ro: 'ro' },
    cs: { cz: 'cz' },
    el: { gr: 'gr' },
    sv: { se: 'se' }
  };

  function c(id, lat, lon, n) { var o = {}; var L = ["ko", "en", "es", "ja", "zh", "fr", "de", "ru", "hi", "id", "ms", "th", "vi", "my", "fil", "pt", "ar", "sw", "am", "nl", "it", "pl", "uk", "ro", "cs", "el", "sv"]; for (var i = 0; i < L.length; i++) if (n[i] !== undefined) o[L[i]] = n[i]; return { id: id, lat: lat, lon: lon, names: o }; }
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
    c('manila', 14.5995, 120.9842, ["마닐라", "Manila", "Manila", "マニラ", "马尼拉", "Manille", "Manila", "Манила", "मनीला", "Manila", "Manila", "มะนิลา", "Manila", "မနီလာ", "Maynila"]),
    // v16 신규 도시
    c("lagos", 6.5244, 3.3792, ["라고스", "Lagos", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("addisababa", 9.025, 38.7469, ["아디스아바바", "Addis Ababa", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "አዲስ አበባ", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("cairo", 30.0444, 31.2357, ["카이로", "Cairo", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "القاهرة", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("kinshasa", -4.4419, 15.2663, ["킨샤사", "Kinshasa", undefined, undefined, undefined, "Kinshasa", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("daressalaam", -6.7924, 39.2083, ["다르에스살람", "Dar es Salaam", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Dar es Salaam", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("johannesburg", -26.2041, 28.0473, ["요하네스버그", "Johannesburg", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("nairobi", -1.2921, 36.8219, ["나이로비", "Nairobi", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Nairobi", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("khartoum", 15.5007, 32.5599, ["하르툼", "Khartoum", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "الخرطوم", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("kampala", 0.3476, 32.5825, ["캄팔라", "Kampala", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("algiers", 36.7538, 3.0588, ["알제", "Algiers", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "الجزائر", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("luanda", -8.839, 13.2894, ["루안다", "Luanda", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Luanda", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("casablanca", 33.5731, -7.5898, ["카사블랑카", "Casablanca", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "الدار البيضاء", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("maputo", -25.9692, 32.5732, ["마푸투", "Maputo", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Maputo", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("accra", 5.6037, -0.187, ["아크라", "Accra", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("antananarivo", -18.8792, 47.5079, ["안타나나리보", "Antananarivo", undefined, undefined, undefined, "Antananarivo", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("abidjan", 5.3599, -4.0083, ["아비장", "Abidjan", undefined, undefined, undefined, "Abidjan", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("douala", 4.0511, 9.7679, ["두알라", "Douala", undefined, undefined, undefined, "Douala", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("niamey", 13.5116, 2.1254, ["니아메", "Niamey", undefined, undefined, undefined, "Niamey", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("bamako", 12.6392, -8.0029, ["바마코", "Bamako", undefined, undefined, undefined, "Bamako", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("ouagadougou", 12.3714, -1.5197, ["와가두구", "Ouagadougou", undefined, undefined, undefined, "Ouagadougou", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("lilongwe", -13.9626, 33.7741, ["릴롱궤", "Lilongwe", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("lusaka", -15.3875, 28.3228, ["루사카", "Lusaka", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("ndjamena", 12.1348, 15.0557, ["은자메나", "N'Djamena", undefined, undefined, undefined, "N'Djamena", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("mogadishu", 2.0469, 45.3182, ["모가디슈", "Mogadishu", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "مقديشو", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("dakar", 14.7167, -17.4677, ["다카르", "Dakar", undefined, undefined, undefined, "Dakar", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("harare", -17.8252, 31.0335, ["하라레", "Harare", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("conakry", 9.6412, -13.5784, ["코나크리", "Conakry", undefined, undefined, undefined, "Conakry", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("cotonou", 6.3703, 2.3912, ["코토누", "Cotonou", undefined, undefined, undefined, "Cotonou", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("kigali", -1.9441, 30.0619, ["키갈리", "Kigali", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("bujumbura", -3.3614, 29.3599, ["부줌부라", "Bujumbura", undefined, undefined, undefined, "Bujumbura", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("juba", 4.8594, 31.5713, ["주바", "Juba", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("tunis", 36.8065, 10.1815, ["튀니스", "Tunis", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "تونس", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("saopaulo", -23.5505, -46.6333, ["상파울루", "São Paulo", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "São Paulo", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("mexicocity", 19.4326, -99.1332, ["멕시코시티", "Mexico City", "Ciudad de México", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("buenosaires", -34.6037, -58.3816, ["부에노스아이레스", "Buenos Aires", "Buenos Aires", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("santiago", -33.4489, -70.6693, ["산티아고", "Santiago", "Santiago", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("bogota", 4.711, -74.0721, ["보고타", "Bogotá", "Bogotá", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("lima", -12.0464, -77.0428, ["리마", "Lima", "Lima", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("caracas", 10.4806, -66.9036, ["카라카스", "Caracas", "Caracas", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("quito", -0.1807, -78.4678, ["키토", "Quito", "Quito", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("lapaz", -16.4897, -68.1193, ["라파스", "La Paz", "La Paz", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("asuncion", -25.2637, -57.5759, ["아순시온", "Asunción", "Asunción", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("montevideo", -34.9011, -56.1645, ["몬테비데오", "Montevideo", "Montevideo", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("paramaribo", 5.852, -55.2038, ["파라마리보", "Paramaribo", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Paramaribo", undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("georgetown", 6.8013, -58.1551, ["조지타운", "Georgetown", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("cayenne", 4.9224, -52.3135, ["카옌", "Cayenne", undefined, undefined, undefined, "Cayenne", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("rome", 41.9028, 12.4964, ["로마", "Rome", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Roma", undefined, undefined, undefined, undefined, undefined, undefined]),
    c("kyiv", 50.4501, 30.5234, ["키이우", "Kyiv", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Київ", undefined, undefined, undefined, undefined]),
    c("warsaw", 52.2297, 21.0122, ["바르샤바", "Warsaw", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Warszawa", undefined, undefined, undefined, undefined, undefined]),
    c("bucharest", 44.4268, 26.1025, ["부쿠레슈티", "Bucharest", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "București", undefined, undefined, undefined]),
    c("amsterdam", 52.3676, 4.9041, ["암스테르담", "Amsterdam", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Amsterdam", undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("brussels", 50.8503, 4.3517, ["브뤼셀", "Brussels", undefined, undefined, undefined, "Bruxelles", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Brussel", undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("prague", 50.0755, 14.4378, ["프라하", "Prague", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Praha", undefined, undefined]),
    c("athens", 37.9838, 23.7275, ["아테네", "Athens", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Αθήνα", undefined]),
    c("lisbon", 38.7223, -9.1393, ["리스본", "Lisbon", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Lisboa", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined]),
    c("stockholm", 59.3293, 18.0686, ["스톡홀름", "Stockholm", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, "Stockholm"])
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
    PSEI: { ko: '필리핀 PSEi', en: 'PSEi', fil: 'PSEi', zh: '菲律宾PSEi' },
    // v16 신규 지수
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
      var tzMap = { "Asia/Jakarta": 'id', "Asia/Makassar": 'id', "Asia/Jayapura": 'id', "Asia/Kuala_Lumpur": 'my', "Asia/Kuching": 'my', "Asia/Bangkok": 'th', "Asia/Ho_Chi_Minh": 'vi', "Asia/Saigon": 'vi', "Asia/Yangon": 'mm', "Asia/Rangoon": 'mm', "Asia/Manila": 'ph', "Africa/Lagos": 'ng', "Africa/Addis_Ababa": 'et', "Africa/Asmara": 'et', "Africa/Cairo": 'eg', "Africa/Kinshasa": 'cd', "Africa/Lubumbashi": 'cd', "Africa/Dar_es_Salaam": 'tz', "Africa/Johannesburg": 'za', "Africa/Nairobi": 'ke', "Africa/Khartoum": 'sd', "Africa/Kampala": 'ug', "Africa/Algiers": 'dz', "Africa/Luanda": 'ao', "Africa/Casablanca": 'ma', "Africa/El_Aaiun": 'ma', "Africa/Maputo": 'mz', "Africa/Accra": 'gh', "Indian/Antananarivo": 'mg', "Africa/Abidjan": 'ci', "Africa/Douala": 'cm', "Africa/Niamey": 'ne', "Africa/Bamako": 'ml', "Africa/Ouagadougou": 'bf', "Africa/Blantyre": 'mw', "Africa/Lusaka": 'zm', "Africa/Ndjamena": 'td', "Africa/Mogadishu": 'so', "Africa/Dakar": 'sn', "Africa/Harare": 'zw', "Africa/Conakry": 'gn', "Africa/Porto-Novo": 'bj', "Africa/Kigali": 'rw', "Africa/Bujumbura": 'bi', "Africa/Juba": 'ss', "Africa/Tunis": 'tn', "America/Sao_Paulo": 'br', "America/Bahia": 'br', "America/Fortaleza": 'br', "America/Manaus": 'br', "America/Recife": 'br', "America/Mexico_City": 'mx', "America/Monterrey": 'mx', "America/Cancun": 'mx', "America/Tijuana": 'mx', "America/Argentina/Buenos_Aires": 'ar', "America/Argentina/Cordoba": 'ar', "America/Santiago": 'cl', "America/Bogota": 'co', "America/Lima": 'pe', "America/Caracas": 've', "America/Guayaquil": 'ec', "America/La_Paz": 'bo', "America/Asuncion": 'py', "America/Montevideo": 'uy', "America/Paramaribo": 'sr', "America/Guyana": 'gy', "America/Cayenne": 'gf', "Europe/Rome": 'it', "Europe/Kyiv": 'ua', "Europe/Kiev": 'ua', "Europe/Warsaw": 'pl', "Europe/Bucharest": 'ro', "Europe/Amsterdam": 'nl', "Europe/Brussels": 'be', "Europe/Prague": 'cz', "Europe/Athens": 'gr', "Europe/Lisbon": 'pt', "Europe/Stockholm": 'se' };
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
      var nb = (bd && F5 && F5.normalizeBirth) ? F5.normalizeBirth(bd) : null;
      if (nb) { if (nb !== bd) localStorage.setItem('morning_pulse_birthdate', nb); S.birthdate = nb; S.profile = F5.profileOf(nb); }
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
    var an = $('#appName'); if (an) an.textContent = (T[S.lang] && T[S.lang].appName) || '데이스냅';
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
    var r = S.profile ? F.compute(dateKey, 'zodiac', S.profile.zodiac, F5.birthKey(S.birthdate)) : F.compute(dateKey, S.kind, item.id);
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
  // v16: 지역(나라)별 현지 뉴스 에디션 — 없으면 앱 언어 에디션 그대로
  var NEWS_EDITION = {"ng": {"en": "en-ng"}, "et": {"am": "am-et"}, "eg": {"ar": "ar-eg"}, "cd": {"fr": "fr-cd"}, "tz": {"sw": "sw-tz"}, "za": {"en": "en-za"}, "ke": {"sw": "sw-ke"}, "sd": {"ar": "ar-sd"}, "ug": {"en": "en-ug"}, "dz": {"ar": "ar-dz"}, "ao": {"pt": "pt-ao"}, "ma": {"ar": "ar-ma"}, "mz": {"pt": "pt-mz"}, "gh": {"en": "en-gh"}, "mg": {"fr": "fr-mg"}, "ci": {"fr": "fr-ci"}, "cm": {"fr": "fr-cm"}, "ne": {"fr": "fr-ne"}, "ml": {"fr": "fr-ml"}, "bf": {"fr": "fr-bf"}, "mw": {"en": "en-mw"}, "zm": {"en": "en-zm"}, "td": {"fr": "fr-td"}, "so": {"ar": "ar-so", "en": "en-so"}, "sn": {"fr": "fr-sn"}, "zw": {"en": "en-zw"}, "gn": {"fr": "fr-gn"}, "bj": {"fr": "fr-bj"}, "rw": {"en": "en-rw"}, "bi": {"fr": "fr-bi"}, "ss": {"en": "en-ss"}, "tn": {"ar": "ar-tn"}, "br": {"pt": "pt-br"}, "mx": {"es": "es-mx"}, "ar": {"es": "es-ar"}, "cl": {"es": "es-cl"}, "co": {"es": "es-co"}, "pe": {"es": "es-pe"}, "ve": {"es": "es-ve"}, "ec": {"es": "es-ec"}, "bo": {"es": "es-bo"}, "py": {"es": "es-py"}, "uy": {"es": "es-uy"}, "sr": {"nl": "nl-sr"}, "gy": {"en": "en-gy"}, "gf": {"fr": "fr-gf"}, "it": {"it": "it-it"}, "ua": {"uk": "uk-ua"}, "pl": {"pl": "pl-pl"}, "ro": {"ro": "ro-ro"}, "nl": {"nl": "nl-nl"}, "be": {"nl": "nl-be", "fr": "fr-be"}, "cz": {"cs": "cs-cz"}, "gr": {"el": "el-gr"}, "pt": {"pt": "pt-pt"}, "se": {"sv": "sv-se"}};
  function newsLangData() {
    var d = S.news; if (!d || !d.items) return null;
    function cnt(secMap) { var n = 0; if (!secMap) return 0; Object.keys(secMap).forEach(function (k) { if (Array.isArray(secMap[k])) n += secMap[k].length; }); return n; }
    var have = Object.keys(d.items).filter(function (l) { return cnt(d.items[l]) > 0; });
    if (!have.length) return null;
    var NEWS_LANG_DEFAULT = { pt: 'pt-br', ar: 'ar-eg', sw: 'sw-ke', am: 'am-et', nl: 'nl-nl', it: 'it-it', pl: 'pl-pl', uk: 'uk-ua', ro: 'ro-ro', cs: 'cs-cz', el: 'el-gr', sv: 'sv-se' };
    var lang = (NEWS_EDITION[S.region] && NEWS_EDITION[S.region][S.lang]) || ((S.region === 'ph' && S.lang === 'en') ? 'en-ph' : (NEWS_LANG_DEFAULT[S.lang] || S.lang)), fb = false;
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
