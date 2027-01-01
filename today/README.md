# 오늘한눈 · DaySnap · HoyEnUno · 今日ひとめ · 今日一览 — 웹 PWA

날씨 + 오늘의 뉴스 + 오늘의 나의 운세 + 세계 종합주가지수 대시보드. 순수 HTML/CSS/JS(외부 CDN 없음), 9개 언어(KO·EN·ES·JA·ZH·FR·DE·RU·HI), PWA(manifest + service worker).

## 구성 (v9 — 강수 확률(%) 표시 · 종목 차트 · 상단 고정 종목 바 · 전체 종목 목록 · 단일 종목 검색 · 내 관심종목)
- `index.html` — 앱 셸 (언어 메뉴 `KO ▾`, 한눈에 요약 카드 3장(각 카드에 ▲/▼ 순서 이동 버튼) + 전체 화면 상세 3개: 날씨·운세·지수, 하단 탭바 `한눈에/날씨/운세/지수`, AdSense 자리)
- `css/style.css` — 딥네이비·에메랄드·골드, 모바일 퍼스트(390×844: 3장 카드가 1:1:1 동일 높이로 첫 화면을 채움) / 데스크톱 1024px+(3열 그리드, 같은 너비·높이)
- `js/app.js` — 해시 라우팅(`#weather`·`#fortune`·`#indices`), 한눈에 카드 렌더(큰 글씨·점수 배지·운세 세 줄), ▲/▼ 순서 이동(`localStorage` `morning_pulse_card_order`), 카드 높이 균등 맞춤, 날씨(Open-Meteo)·지수(스냅샷+선택적 실시간 키)·**종목 검색·관심종목(v6)**·언어 전환
- `js/fortune.js` — 날짜 시드 결정론 운세 엔진(FNV-1a + LCG), 총운·금전운·애정운·건강운 각 12개 × 5개 언어(점 보는 사람 말투), Android `FortuneEngine.kt` 와 같은 문장
- `js/i18n.js` — 5개 언어 문자열(브랜드명: 오늘한눈 / DaySnap / HoyEnUno / 今日ひとめ / 今日一览)
- `data/indices.json` — 마지막으로 확인한 종가 스냅샷(2027-01-01 08:xx KST 생성, Yahoo Finance chart API)
- `data/stocks.json` — **v6 신규**: 인기 종목 47개(한국 18 · 미국·글로벌 29) 스냅샷. 종목별 한/영/일/중 이름 + 별칭(aliases) + 최근 12회 종가 스파크 + 기준 시각(KST)
- `sw.js`, `manifest.json`, `icons/` — PWA 자산 (v7 캐시 `morning-pulse-v7`, `./data/stocks.json` 포함)
- `privacy.html` — 개인정보처리방침

## 로컬 실행
```bash
cd work/morning_pulse/web
python3 -m http.server 8080
# http://localhost:8080/index.html
```

## 배포
모든 경로가 상대경로라 하위 폴더(`/Smartcalcs/today/`)에서 그대로 동작합니다.
`work/morning_pulse/web/` 내용을 `work/smartcalcs/today/`에 복사하거나
`downloads/morning_pulse/MorningPulse_Web_PWA.zip`을 그 폴더에 풀면 됩니다.

## 화면 구조
- 기본 화면 **한눈에**: 오늘 날씨 · 오늘의 나의 운세 · 세계 지수 3장이 모바일에서 **똑같은 높이(1:1:1)**로 첫 화면을 채웁니다. 카드를 누르면 해당 섹션이 전체 화면 상세(`#weather` / `#fortune` / `#indices`)로 열립니다. 상세 상단의 `‹ 한눈에` 버튼이나 브라우저 뒤로 가기로 돌아옵니다.
- 각 카드 오른쪽 위 **▲ / ▼** 로 순서를 바꿀 수 있고, 바꾼 순서는 기기에 저장(`localStorage`)되어 새로고침·재방문에도 유지됩니다(기본: 날씨 → 운세 → 지수).
- 운세 카드: 점수 원형 배지(`오늘 운세 94점`) + **총운 · 금전운 · 애정운(또는 건강운)** 세 줄. 상세에서는 총운·금전운·애정운·건강운 네 마디를 모두 보여 줍니다.
- 하단 탭바: `한눈에 / 날씨 / 운세 / 지수` (4탭).
- 기존 `?tab=weather` 링크도 `#weather`로 자동 정리됩니다.

## 세계 지수 데이터
- 기본: `data/indices.json` 스냅샷(지연 참고용 표기).
- 실시간 옵션: 지수 패널의 "실시간 시세 연동"에 Twelve Data / Finnhub 무료 API 키 입력(기기 localStorage 저장).
- 자세한 조사·근거는 `downloads/morning_pulse/README_BUILD_KO.md` 참고.

## v6: 단일 종목 검색 · 내 관심종목 · 실시간 링크
- **검색창**(`#indices` 상단 `#stockSearch`): 목록에 있는 47종목을 한글(`삼성`, `애플`, `엔비디아`, `파가야`), 영문(`apple`, `nvidia`, `pagaya`), 티커(`005930`, `AAPL`, `PGY`), 일·중 별칭(`トヨタ`, `苹果`) 어느 쪽으로 쳐도 입력하는 즉시 자동완성(최대 8개, 상위 일치 강조).
- **목록에 없는 종목**: 입력한 검색어로 `실시간 시세·차트 보기` 링크 3종 — TradingView 차트 · Yahoo Finance · 네이버 증권(한국 종목은 종목 페이지 직행). 모두 새 창.
- **내 관심종목**(`localStorage['morning_pulse_watchlist']`, 서버 전송 없음): 검색 결과의 `[+ 관심종목]` / `[삭제]` 버튼으로 추가·제거, 최대 10개, 새로고침 후 유지. 기본값은 비어 있고 인기 추천 칩(삼성전자·애플·엔비디아·테슬라)을 보여 줍니다.
- **실시간 업그레이드**: Twelve Data / Finnhub 무료 키가 이미 저장돼 있으면 관심종목 티커도 실시간 조회를 시도하고, 성공한 종목만 `실시간` 배지, 실패하면 기존 스냅샷(`참고`)으로 정직하게 표시합니다.
- 종목 스냅샷은 `_gen_stocks_v6.py`로 다시 만들 수 있습니다: `python3 work/morning_pulse/_gen_stocks_v6.py`.

## v7: 상단 고정 종목 바 · 전체 종목 목록
- 지수 화면(`#indices`) 맨 위에 **`position: sticky` 종목 바**(`#stockBar`): 시장 필터 칩(`전체 47` · `한국 18` · `미국·글로벌 29`) + 47종목 가로 스크롤 티커 스트립(종목명/티커 · 가격 · ▲/▼ 등락률). 스크롤해도 헤더 아래에 고정됩니다.
- 티커 칩을 탭하면 아래 **전체 종목 목록**(`#allStocks`)의 해당 카드로 스크롤 + 골드 하이라이트. 목록 행에는 국기 · 종목명 · 티커 · 거래소 · 가격 · 등락률 · `참고` 배지 · 기준 시각 · `[+ 관심종목]`/`[삭제]` · TradingView 차트 링크가 있습니다.
## v9: 시간별·주간 강수 확률(%) 표시
- 날씨 화면(`#weather`)의 **시간별 카드**(지금부터 12시간)마다 기온 아래에 **아이콘 + 강수 확률 %** 를 표시합니다. 값은 Open-Meteo `hourly.precipitation_probability` 실측값 그대로이며, `❄️` 영하(<= 0°C) 또는 눈 WMO 코드(71~77·85~86) · `🌧️` 50%↑ · `🌦️` 20~49% · `💧` 0~19% 로 구분합니다.
- **주간 예보**(오늘~7일) 각 행에도 강수 확률 배지(`💧 0%` / `🌦️ 25%` / `🌧️ 70%` / `❄️ 60%`)를 표시합니다(Open-Meteo `daily.precipitation_probability_max`).
- 현재 날씨 **히어로**에는 **오늘 최대 강수 확률** 칩을 추가했습니다.
- API가 특정 시간·날짜의 강수 확률을 `null` 로 줄 때만 `—` 를 표시하며, 없는 숫자를 지어내지 않습니다.
- 5개 언어 번역 완비(`강수확률` / `Precip` / `Lluvia` / `降水確率` / `降水概率`, `오늘 최대 강수확률` / `Max rain chance today` / `Prob. máx. de lluvia hoy` / `今日の最大降水確率` / `今日最大降水概率`). 서비스워커 캐시 `morning-pulse-v9`.

## v10: 오늘의 뉴스 카드 + 전체 화면 · 9개 언어 · 기기 언어 자동 선택
- **한눈에 카드 4장**: 날씨 → **오늘의 뉴스**(`#ovCardNews`) → 운세 → 지수. 뉴스 카드는 헤드라인 **1~2줄만**(한 줄씩, 넘치면 말줄임) 미리보기로 보여 주고 `더 보기 ›` — 목록 전체는 카드를 눌러 열리는 전체 화면이 맡습니다. ▲/▼ 순서 이동에도 자동으로 끼어듭니다(`morning_pulse_card_order`, 기존 3장 순서 저장값은 기본 순서로 정리됨).
- **뉴스 전체 화면 `#view-news`**(해시 `#news`, `?tab=news` 딥링크): 분야 칩 `전체 · 정치·사회 · 경제 · 국제 · 기술 · 스포츠 · 연예`, 새로고침 버튼, 헤드라인 카드 목록(제목 · 출처 · 분야 · 상대 시각 · ↗), 하단 출처 안내. 항목을 누르면 새 창(Android 앱은 시스템 브라우저)으로 기사가 열립니다.
- **데이터**: `data/news.json` 하나 — Google News RSS(무료·키 없음)에서 9개 언어별 헤드라인을 모은 정적 JSON(언어별 30건 = 종합 6 + 분야 6×4, 제목·출처·링크·시각만; 본문 없음). 빌더 `work/morning_pulse/build_news_json.py`. API 키·CORS 프록시·요금 없음(0원).
- **갱신**: `Smartcalcs` 저장소의 GitHub Actions `.github/workflows/update-news.yml` 이 2시간마다 `today/data/news.json` 을 다시 만들고 main·gh-pages 에 커밋합니다. 앱은 같은 출처의 JSON을 받아 SW가 네트워크 우선으로 캐시하고, 6시간 넘게 새 소식이 없으면 `오래된 뉴스` 배지, 통신 실패로 저장본을 보여 줄 때는 `캐시` 배지와 함께 기준 시각을 표시합니다. 통신도 캐시도 없으면 오류 상자 + `다시 시도`.
- **Android 앱(WebView)** 은 자산(`appassets.androidplatform.net`)이 빌드 시점에 묶여 있어서, 앱에서는 GitHub Pages의 최신 `data/news.json`(CORS 허용)을 먼저 받고 실패하면 번들 자산 → localStorage 캐시 순으로 내려갑니다.
- **9개 언어**: `js/i18n.js` 211키(+WMO 28) × 9개 언어, `js/fortune.js`·`js/fortune5.js` 의 모든 문장(총 250개 리터럴 + 오행 상색 배열)에 fr/de/ru/hi 추가. 언어 메뉴 `KO ▾` 는 한국어·English·Español·日本語·中文·Français·Deutsch·Русский·हिन्दी.
- **기기 언어 자동 선택**: 저장된 선택(`localStorage['mp_lang']`)이 없을 때만 `navigator.languages` → `navigator.language` 로 9개 언어 중 첫 일치를 고르고, 맞는 것이 없으면 `en`. 사용자가 `KO ▾` 에서 한 번이라도 고르면 그 선택이 계속 우선합니다.
- **뉴스 언어**: 앱 언어의 뉴스를 보여 주고, 그 언어 데이터가 없으면 영어 → 한국어 → 있는 언어 순으로 대체하며 하단에 `(영어 뉴스로 대신 보여요)` 처럼 표시합니다.
- 서비스워커 캐시 `morning-pulse-v10`.
