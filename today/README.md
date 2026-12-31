# 오늘한눈 · DaySnap · HoyEnUno · 今日ひとめ · 今日一览 — 웹 PWA

날씨 + 오늘의 운세 + 세계 종합주가지수 대시보드. 순수 HTML/CSS/JS(외부 CDN 없음), 5개 언어(KO·EN·ES·JA·ZH), PWA(manifest + service worker).

## 구성
- `index.html` — 앱 셸 (언어 메뉴 `KO ▾`, 3개 패널, 하단 탭바, AdSense 자리)
- `css/style.css` — 딥네이비·에메랄드·골드, 모바일 퍼스트(390×844) / 데스크톱 3열(1024px+)
- `js/app.js` — 날씨(Open-Meteo)·운세 렌더·지수(스냅샷+선택적 실시간 키)·언어 전환
- `js/fortune.js` — 날짜 시드 결정론 운세 엔진(FNV-1a + LCG), 5개 언어 문장
- `js/i18n.js` — 5개 언어 문자열(브랜드명: 오늘한눈 / DaySnap / HoyEnUno / 今日ひとめ / 今日一览)
- `data/indices.json` — 마지막으로 확인한 종가 스냅샷(2027-01-01 08:xx KST 생성, Yahoo Finance chart API)
- `sw.js`, `manifest.json`, `icons/` — PWA 자산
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

## 세계 지수 데이터
- 기본: `data/indices.json` 스냅샷(지연 참고용 표기).
- 실시간 옵션: 지수 패널의 "실시간 시세 연동"에 Twelve Data / Finnhub 무료 API 키 입력(기기 localStorage 저장).
- 자세한 조사·근거는 `downloads/morning_pulse/README_BUILD_KO.md` 참고.
