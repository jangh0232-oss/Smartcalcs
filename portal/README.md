# 오늘한눈 포털 (시범판) — `portal/`

`https://jangh0232-oss.github.io/Smartcalcs/portal/`

오늘한눈(`today/`, 4카드)은 그대로 두고, **검색 · 쇼핑 · 뉴스 · 날씨 · 운세 · 세계 지수 6카드**(검색·쇼핑이 맨 위)를 한 화면(390×844)에
모은 별도 정적 페이지입니다. 0원 정적 호스팅(GitHub Pages), 서버 없음, 외부 요청은 기존과 같은 Open-Meteo(날씨)와
`../today/data/` 의 공용 JSON(뉴스·지수)뿐입니다.

## 구조

| 파일 | 역할 |
|---|---|
| `index.html` | 6카드 뼈대(검색→쇼핑→뉴스→날씨→운세→지수), 상단 지역/언어 메뉴. 검색은 `[🔎 검색][입력칸][Google][네이버]` 한 줄, 쇼핑은 `[🛒 쇼핑][⠶ 입력칸 + → 버튼이 한 테두리 상자 안에]` 한 줄 + 쇼핑몰 버튼·인기 검색어 칩 |
| `css/portal.css` | 오늘한눈 v14와 같은 어두운 진청(네이비) + 카드별 컬러 틴트 |
| `js/portal.js` | 지역/언어 자동 감지·전환, 날씨(Open-Meteo), 운세, 뉴스, 지수, 검색·쇼핑 링크, **AFFILIATE 상수** |
| `js/portal-i18n.js` | 포털 전용 9개 언어 문자열 |
| `js/fortune.js` · `js/fortune5.js` · `js/i18n.js` | `today/js/` 에서 복사한 운세 엔진·기본 9개 언어 문자열 |
| `data/indices-extra.json` | today 지수 7종 외 보충 스냅샷(다우·센섹스·니프티·FTSE·CAC·IBEX·유로스톡스·상하이) — 생성: `work/morning_pulse/build_portal_indices.py` |
| `manifest.json` · `sw.js` | PWA(설치·오프라인 셸). 캐시 이름 `today-portal-v8` |
| `icons/` | `today/icons/` 와 같은 아이콘 |

데이터: `../today/data/news.json`(9개 언어 헤드라인 — 제목·원문 링크만), `../today/data/indices.json` + `data/indices-extra.json`,
`../data/shop_keywords.json`(한국판 인기 검색어 4개 — 매일 05:30 스케줄 작업이 `scripts/refresh_shop_keywords.py` 로 갱신·푸시).
한국(`kr`) 판은 `js/portal.js` 의 `loadShopKeywords()` 가 이 JSON 을 `no-store` 로 읽어 인기 검색어 칩을 바꾸고,
실패하거나 형식이 맞지 않으면 `REGIONS.kr.keywords` 의 기본값 4개를 그대로 씁니다. 다른 지역판 인기 검색어는 아직 고정값입니다.
`today/` 폴더는 수정하지 않습니다. 카드의 "더 보기 ›" 는 `../today/#news|#weather|#fortune|#indices` 상세 화면으로 갑니다.

## 지역(나라)판

기기 언어·지역(`navigator.languages`)을 자동 감지해 그 나라 판이 뜹니다. 상단 지역 버튼(🌐)에서 직접 바꿀 수 있고,
언어 버튼(KO)으로 9개 언어를 바꿀 수 있습니다. 선택은 `localStorage`(`portal_region`·`portal_lang`)에만 저장됩니다.

| 지역 | 기본 언어 | 대표 지수(4) | 검색 | 쇼핑 기본 | 보조 |
|---|---|---|---|---|---|
| 🇰🇷 한국 `kr` | ko | 코스피·S&P500·나스닥·닛케이 | Google·네이버 | 쿠팡 | Google 쇼핑 |
| 🇺🇸 미국 `us` | en | S&P500·나스닥·다우·닛케이 | Google·Bing | Amazon.com | Google 쇼핑 |
| 🇬🇧 영국 `uk` | en | FTSE100·DAX·S&P500·닛케이 | Google·Bing | Amazon.co.uk | Google 쇼핑 |
| 🇯🇵 일본 `jp` | ja | 닛케이225·S&P500·나스닥·항셍 | Yahoo! JAPAN·Google | Amazon.co.jp | Google 쇼핑 |
| 🇮🇳 인도 `in` | hi | 센섹스·니프티50·S&P500·닛케이 | Google·Bing | Amazon.in | Google 쇼핑 |
| 🇩🇪 독일 `de` | de | DAX·유로스톡스50·FTSE100·CAC40 | Google·Bing | Amazon.de | Google 쇼핑 |
| 🇫🇷 프랑스 `fr` | fr | CAC40·DAX·유로스톡스50·FTSE100 | Google·Bing | Amazon.fr | Google 쇼핑 |
| 🇪🇸 스페인 `es` | es | IBEX35·유로스톡스50·DAX·S&P500 | Google·Bing | Amazon.es | Google 쇼핑 |
| 🇨🇳 중국 `cn` | zh | 항셍·상하이종합·S&P500·닛케이 | 바이두·Google | 타오바오 | Google 쇼핑 |
| 🇷🇺 러시아 `ru` | ru | 유로스톡스50·DAX·FTSE100·S&P500 | Yandex·Google | Ozon | Google 쇼핑 |

- 검색·쇼핑은 **앱 안에 결과·상품·본문을 싣지 않고**, 입력한 검색어만 해당 서비스의 검색·쇼핑 URL로 넘깁니다(새 탭).
- 날씨 대표 도시: kr 고양 일산 · us 뉴욕 · uk 런던 · jp 도쿄 · in 뉴델리 · de 베를린 · fr 파리 · es 마드리드 · cn 베이징 · ru 모스크바.
  위치 권한이 이미 허용돼 있으면(자동 지역일 때) 내 위치 날씨를 쓰고, 날씨 카드의 ◎ 버튼으로 내 위치 ↔ 대표 도시를 오갈 수 있습니다.

## 💰 제휴(어필리에이트) 코드 넣기

`js/portal.js` 맨 위 **`AFFILIATE` 상수 한 곳**만 채우면 됩니다.

```js
var AFFILIATE = {
  coupangPartnersCode: 'AF48049811',          // 쿠팡파트너스 추적 코드 → 쿠팡 링크에 &lptag=<코드>
  amazonAssociateTag: 'daysnap0c-20',         // 미국 아마존 어소시에이트 태그 → amazonTagHosts 도메인에만 &tag=<태그>
  amazonTagHosts: ['www.amazon.com']          // 태그가 유효한 도메인. 나라별 아마존은 계정도 따로라 다른 도메인엔 붙이지 않는다
};
```

한국(`kr`) 쿠팡 링크에는 `&lptag=AF48049811`이, 미국(`us`) Amazon.com 링크에만 `&tag=daysnap0c-20`이 붙고, 일본·독일·영국·인도 등 다른 나라 아마존 링크에는 붙지 않습니다.

참고 요율: 쿠팡파트너스 기본 3%(삼성·애플 스마트폰 1%, 기프트카드 0원), 미국 아마존 어소시에이트 카테고리별 3~4.5%(책 4.5%).

## 로컬 확인

```
python3 -m http.server 8000 --directory work/smartcalcs   # → http://localhost:8000/portal/
```
