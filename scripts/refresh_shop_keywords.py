#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""데이스냅 포털(portal/) '인기 검색어' 칩 4개를 매일 자동으로 고친다.

데이터 원천 (모두 무료·키 없음, 2027-01-01 이 환경에서 실측 확인)
  1) 네이버 데이터랩 쇼핑인사이트 '분야별 인기 검색어' (비공식 내부 엔드포인트)
     POST https://datalab.naver.com/shoppingInsight/getCategoryKeywordRank.naver
       cid=<분야코드>&timeUnit=date&startDate=YYYY-MM-DD&endDate=YYYY-MM-DD
       &age=&gender=&device=&pageType=total&page=<n>&count=20
     - 분야 코드 10개는 GET getCategory.naver?cid=<cid> 로 이름을 확인했다(아래 CATEGORIES).
     - 한 번에 최대 20개, page 로 21위~ 계속 받을 수 있다(여기서는 분야별 100위까지).
  2) 네이버 통합검색 '네이버 가격비교' 영역 (검색 결과 HTML 안에 상품명·가격이 들어 있음)
     GET https://search.naver.com/search.naver?query=<키워드>
     - Chrome 헤더 + Referer https://www.naver.com/ 이 있어야 200 이 온다(curl 기본 UA 는 403).
     - 화면에는 가격비교 상품 5개 + 네이버플러스 스토어 4개 정도가 실린다. 그 가격들의
       중앙값을 '그 검색어의 대표 단가'로 쓴다. 표본이 작고 광고·고가 상품이 섞이므로
       절대 시세가 아니라 '어느 가격대인지' 판단용 근거다.
  3) 쿠팡파트너스 수수료율: 공식(별도 정한 상품이 아니면 결제금액의 3%, 삼성·애플 스마트폰 1%,
     기프트카드·유상 보증서비스 실적 제외) + 2026년 공개 자료들의 카테고리별 표(참고).
     => CATEGORY_RATE 참고. 실제 정산 요율은 쿠팡파트너스 화면에서 확인해야 한다.

실패한 원천(이 환경): 쿠팡 페이지 403(브라우저 포함), 다나와/지마켓 403, 11번가 타임아웃,
네이버 검색 OpenAPI·쿠팡파트너스 API 는 키/승인 필요. 자세한 것은 handoff 보고 참고.

사용:
  python3 work/smartcalcs/scripts/refresh_shop_keywords.py \
      --out work/smartcalcs/data/shop_keywords.json
  옵션: --date 2027-01-01 (기준일, 기본 오늘 KST) --cache <가격캐시.json> --no-price
        --print (JSON 전체를 화면에 출력)
"""
import argparse
import datetime as dt
import json
import os
import re
import statistics
import sys
import time
import urllib.parse
import urllib.request

# ─────────────────────────── 규칙 상수 ───────────────────────────

# 네이버 쇼핑 분야(대분류) 10개: (cid, 이름, 쿠팡파트너스 기대 수수료율, 비고)
#   요율 근거: 공식 기본 3%(별도 정한 상품 제외) + 2026년 공개 정리표
#     패션·잡화·뷰티·스포츠·출산/육아·가구 3% / 식품·생활·건강 2% / 가전·디지털 1%
#   ※ 표에 따라 가구 2% 로 적은 곳도 있어 가구는 3% 로 두되 실제 정산과 다를 수 있다.
CATEGORIES = [
    ("50000000", "패션의류",      0.03),
    ("50000001", "패션잡화",      0.03),
    ("50000002", "화장품/미용",   0.03),
    ("50000003", "디지털/가전",   0.01),
    ("50000004", "가구/인테리어", 0.03),
    ("50000005", "출산/육아",     0.03),
    ("50000006", "식품",          0.02),
    ("50000007", "스포츠/레저",   0.03),
    ("50000008", "생활/건강",     0.02),
    ("50000009", "여가/생활편의", 0.02),
]
# 주 후보 풀에서 빼는 분야: 상품권(0%)·배편·렌트·연극 등 서비스가 대부분이라
# '상품' 검색어가 거의 없다. (급상승 감시용으로만 남긴다 → MAIN_POOL_SKIP)
MAIN_POOL_SKIP = {"50000009"}

# 늘 잘 나가는 스테디셀러(형민님: "이어폰 같은 건 늘 잘 나가고").
# 이 목록 중 '최근 7일 100위 + 28일 100위' 안에 든 것 중 점수가 가장 높은 1개를 고정 1자리로 쓴다.
STEADY_WHITELIST = [
    "무선이어폰", "블루투스이어폰", "보조배터리", "텀블러", "에어프라이어", "핸드크림",
    "마스크팩", "샴푸", "바디로션", "바디워시", "립밤", "선크림", "치약", "칫솔",
    "전기면도기", "전동칫솔", "닭가슴살", "물티슈", "수건", "멀티탭", "빨래건조대",
    "운동화", "백팩", "키보드", "마우스", "모니터", "수저세트", "프라이팬",
    "냄비", "전기포트", "오메가3", "유산균", "영양제", "커피", "생수", "화장지",
    "주방세제", "세제", "건전지", "요가매트",
]
# ※ 등산화처럼 겨울에만 급등하는 품목은 스테디 목록에서 뺐다(계절 상품으로 따로 잡히게).

# 계절·시즌 키워드 사전 (형민님: "요즘은 계절 상품(난로·가습기 등)도 많이 나간다")
#   최근 7일 순위가 아니라 '지금 달(계절)'에 팔리는 품목인지를 판단하는 데만 쓴다.
SEASON_BY_MONTH = {12: "winter", 1: "winter", 2: "winter", 3: "spring", 4: "spring", 5: "spring",
                   6: "summer", 7: "summer", 8: "summer", 9: "autumn", 10: "autumn", 11: "autumn"}
SEASON_TOKENS = {
    "winter": ["가습기", "난로", "히터", "온풍기", "전기장판", "전기요", "온수매트", "전기매트",
               "난방텐트", "핫팩", "패딩", "무스탕", "퍼자켓", "코트", "방한화", "방한장갑",
               "방한모자", "방한마스크", "어그", "목도리", "머플러", "스카프", "기모", "내복",
               "발열조끼", "발열장갑", "스노우체인", "아이젠", "스키", "겨울장갑", "라디에이터",
               "극세사", "담요", "전기담요", "털슬리퍼", "넥워머", "귀마개", "보일러", "전기방석",
               "제설", "염화칼슘", "빙판", "보온"],
    "spring": ["책가방", "신학기", "가디건", "바람막이", "벚꽃", "꽃다발", "졸업", "입학",
               "등산", "캠핑", "텐트", "자전거", "황사", "미세먼지", "식목", "봄나들이", "유모차"],
    "summer": ["선풍기", "에어컨", "냉풍기", "제습기", "쿨매트", "수영복", "모기", "선크림",
               "자외선", "쿨링", "아이스", "여름이불", "냉감", "서큘레이터", "물놀이", "튜브",
               "아쿠아슈즈", "반팔", "샌들", "냉장고", "제빙기", "우산", "장마", "양산"],
    "autumn": ["추석", "벌초", "김장", "김치냉장고", "글램핑", "가을", "니트", "환절기", "독감",
               "홍삼", "비염", "전기요", "가습기", "난로", "핫팩"],
}
# 달마다 따로 도는 이벤트 키워드(연말·새해·신학기 등)
MONTH_TOKENS = {
    12: ["크리스마스", "트리", "산타", "연말", "송년", "선물"],
    1: ["새해", "다이어리", "달력", "떡국", "설", "책가방", "신학기", "해맞이"],
    2: ["졸업", "입학", "책가방", "신학기", "설", "수능"],
    3: ["신학기", "입학", "책가방"],
    5: ["어버이날", "가정의달", "선물"],
    11: ["수능", "빼빼로", "김장"],
}

def seasonal_hit(keyword, month):
    """지금 달이 속한 계절·이벤트의 키워드인가."""
    keys = list(SEASON_TOKENS.get(SEASON_BY_MONTH.get(month, "winter"), [])) + list(MONTH_TOKENS.get(month, []))
    return any(t in keyword for t in keys)

# 상품이 아니거나(서비스·예약), 수수료가 0%/1% 예외인 것.
BANNED_RE = re.compile(
    r"(배편|항공|호텔|숙소|리조트|펜션|렌트|리스|여행|티켓|연극|공연|예약|보험|대출|이심|유심|로밍|환전"
    r"|상품권|기프트카드|기프티콘|쿠폰|포인트|안심케어|구독|멤버십|케이크|팝콘|상장|주식|코인|환율"
    r"|은행|세금|보조금|지원금|병원|약국|학원|과외|인강|자격증|운전면허|부동산|아파트|전세|월세"
    r"|로또|복권|아이폰|갤럭시|스마트폰|폴드|플립|아이패드|맥북|버즈|에어팟|갤럭시탭|임대|렌탈|설치비|가입)"
)

# 브랜드·모델 이름이 들어간 검색어(가격은 높아도 '품목'이 아니라 제외).
# 새 브랜드가 자주 보이면 여기에 한 줄 추가한다. 모두 소문자로 비교한다.
BRAND_TOKENS = [
    # 패션·잡화·아웃도어
    "몽클레어", "에르노", "막스마라", "버버리", "뉴발란스", "에고이스트", "잇미샤", "올리비아로렌",
    "노스페이스", "아크테릭스", "몽벨", "밀레", "아이더", "코오롱", "스노우피크", "디스커버리", "네파",
    "k2", "아이스비스킷", "베베드피노", "셀린느", "구찌", "프라다", "쿠론", "롱샴", "잔스포츠",
    "까르띠에", "반클리프", "로이드", "카시오", "베어파우", "크록스", "호카", "스케쳐스", "아디다스",
    "나이키", "어그", "프로스펙스", "휠라", "리복", "챔피온", "챔피언", "게스", "리바이스", "컨버스",
    "닥스", "헤지스", "쉬즈미스", "미샤", "보브", "마인", "오리온", "겟잇",
    # 뷰티
    "ahc", "세포랩", "록시땅", "마데카", "디올", "톰포드", "아모스", "설화수", "샤넬", "달바",
    "세타필", "조말론", "라로슈포제", "에스티로더", "아토베리어", "일리윤", "도브", "입생로랑",
    "카밀", "이지듀", "닥터지", "이솝", "키엘", "정샘물", "헤라", "유리아쥬", "바세린", "메디힐",
    "토리든", "라네즈", "넘버즈인", "에뛰드", "클리오", "페리페라", "롬앤", "바닐라코", "라운드랩",
    "닥터자르트", "닥터에이지", "셀퓨전씨", "벤튼", "브링그린", "스킨1004", "구달", "라비오뜨",
    # 디지털·가전·가구
    "다이슨", "쿠쿠", "삼성", "애플", "닌텐도", "엘지", "lg", "소니", "보스", "젠하이저", "앤커",
    "샤오미", "로지텍", "필립스", "브라운", "테팔", "한일", "신일", "오아", "루메나", "캐리어",
    "위니아", "하이얼", "시디즈", "일룸", "한샘", "에몬스", "에이스침대", "씽크빅", "이케아",
    "버넘", "리바트", "데코라인", "보네르", "유니크", "깔끔대장", "리빙스타",
    # 식품·기타
    "명가삼대", "스타벅스", "농심", "오뚜기", "cj", "비비고", "하림", "동원", "풀무원", "남양",
    "매일", "서울우유", "코스트코", "컬리", "정관장", "종근당", "고려은단", "종근당건강",
]
BRAND_TOKENS = [b.lower() for b in BRAND_TOKENS]

# 단가 하한(형민님: "몇 천 원짜리 팔리면 아무런 의미 없다", "최소 2~3만 원 이상")
MIN_PRICE = 20000
# 건당 기대 수수료(=단가×요율) 하한. 2만원×2%=400원 같은 것은 뺀다.
MIN_EXPECTED_COMMISSION = 600
# 주 후보 풀: 최근 7일 순위 이 안쪽만
POOL_MAX_RANK = 30
# 순위 → 인기도: 1/sqrt(rank) (1위=1.0, 5위=0.447, 10위=0.316, 30위=0.183)
# 기대 수수료 → 점수: sqrt(min(expected, CAP)/1000)
#   3,000원이면 '단가×요율'이 충분히 좋은 것으로 보고 그 위(쇼파 1.8만원, 냉장고 1만원대)는
#   더 키우지 않는다(고가 1건이 전체를 지배하지 않게). 소파·냉장고·노트북이 늘 1등이 되는 것을 막는다.
EXPECTED_CAP = 3000
# 가격 조회 캐시 유효기간(일)
PRICE_TTL_DAYS = 7

# ─────────────────────────── 네트워크 ───────────────────────────

DL_URL = "https://datalab.naver.com/shoppingInsight/getCategoryKeywordRank.naver"
DL_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
    "Referer": "https://datalab.naver.com/shoppingInsight/sCategory.naver",
}
NAVER_SEARCH_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,"
              "image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
    "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
    "sec-ch-ua": '"Chromium";v="143", "Google Chrome";v="143", "Not-A.Brand";v="99"',
    "sec-ch-ua-mobile": "?0",
    "sec-ch-ua-platform": '"Windows"',
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "same-site",
    "Sec-Fetch-User": "?1",
    "Upgrade-Insecure-Requests": "1",
    "Referer": "https://www.naver.com/",
}


def _get(url, headers, timeout=25, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 * (i + 1))
    raise RuntimeError("GET 실패 %s: %r" % (url, last))


def datalab_rank(cid, start, end, max_rank=100):
    """분야별 인기 검색어 1..max_rank. [{rank, keyword}] 반환."""
    out, page = [], 1
    while len(out) < max_rank:
        data = urllib.parse.urlencode({
            "cid": cid, "timeUnit": "date", "startDate": start, "endDate": end,
            "age": "", "gender": "", "device": "", "pageType": "total",
            "page": page, "count": 20,
        }).encode()
        req = urllib.request.Request(DL_URL, data=data, headers=DL_HEADERS)
        with urllib.request.urlopen(req, timeout=30) as r:
            d = json.load(r)
        ranks = d.get("ranks") or []
        if not ranks:
            break
        out.extend({"rank": int(x["rank"]), "keyword": x["keyword"]} for x in ranks)
        page += 1
        if page > 10:
            break
        time.sleep(0.12)
    return out[:max_rank]


PRICE_RE = re.compile(r">([\d,]{3,})</span>\s*<span[^>]*>원</span>")


def naver_price_compare(keyword):
    """네이버 통합검색 '가격비교'+'네이버플러스 스토어'에 뜬 상품 가격 목록(원)."""
    url = "https://search.naver.com/search.naver?query=" + urllib.parse.quote(keyword)
    html = _get(url, NAVER_SEARCH_HEADERS, timeout=25, tries=2)
    i = html.find("네이버 가격비교")
    j = html.find("네이버플러스 스토어", max(i, 0))
    k = html.find("관련 검색어", max(j, 0))
    if i < 0:
        return []
    segs = []
    if j > i:
        segs.append(html[i:j])
        if k > j:
            segs.append(html[j:k])
    else:
        segs.append(html[i:i + 400000])
    prices = []
    for seg in segs:
        for chunk in seg.split("<li "):
            if "FHDg6Zu2" not in chunk and "K70iQ12A" not in chunk:
                continue
            vals = [int(x.replace(",", "")) for x in PRICE_RE.findall(chunk)]
            vals = [v for v in vals if 1000 <= v <= 50000000]
            if vals:
                prices.append(min(vals))  # 쿠폰할인가 등 최종가
    return prices


# ─────────────────────────── 선별 ───────────────────────────

def kst_today():
    return (dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=9)).date()


def parse_date(s):
    return dt.datetime.strptime(s, "%Y-%m-%d").date()


def clean_keyword(k):
    if not k:
        return False
    if len(k) < 2 or len(k) > 12:
        return False
    if " " in k:
        return False
    if re.search(r"[\[\]\(\)<>{}·/\\,]", k):
        return False
    if BANNED_RE.search(k):
        return False
    low = k.lower()
    for b in BRAND_TOKENS:
        if b and b in low:
            return False
    return True


def price_factor(expected):
    return (min(expected, EXPECTED_CAP) / 1000.0) ** 0.5


def momentum_of(rank_recent, rank_prev):
    """직전 7일 대비 순위 변화. 신규 진입 1.25, 상승 최대 +25%, 하락 최대 -25%."""
    if rank_prev is None:
        return 1.25, "new"
    delta = (rank_prev - rank_recent) / float(max(rank_prev, 1))
    m = 1.0 + max(-0.5, min(0.5, delta)) * 0.5
    return round(m, 3), ("up" if delta > 0.05 else ("down" if delta < -0.05 else "flat"))


def load_json(path, default):
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:  # noqa: BLE001
        return default


def save_json(path, obj):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)
        f.write("\n")
    os.replace(tmp, path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="work/smartcalcs/data/shop_keywords.json")
    ap.add_argument("--date", default=None, help="기준일 YYYY-MM-DD (기본 오늘 KST)")
    ap.add_argument("--cache", default="work/shop_keyword_refresh/price_cache.json")
    ap.add_argument("--no-price", action="store_true", help="가격 조회 없이(캐시만) 실행")
    ap.add_argument("--print", action="store_true")
    args = ap.parse_args()

    today = parse_date(args.date) if args.date else kst_today()
    ws = (today - dt.timedelta(days=6)).isoformat()
    we = today.isoformat()
    ps = (today - dt.timedelta(days=13)).isoformat()
    pe = (today - dt.timedelta(days=7)).isoformat()
    bs = (today - dt.timedelta(days=27)).isoformat()
    be = today.isoformat()

    cat_name = {c[0]: c[1] for c in CATEGORIES}
    cat_rate = {c[0]: c[2] for c in CATEGORIES}

    # 1) 세 기간의 분야별 순위 수집
    recent, prev, base = {}, {}, {}
    for cid, name, _rate in CATEGORIES:
        r = datalab_rank(cid, ws, we, 100)
        recent[cid] = r
        prev[cid] = datalab_rank(cid, ps, pe, 100)
        base[cid] = datalab_rank(cid, bs, be, 100)
        print("[datalab] %s recent=%d prev=%d base=%d" % (name, len(r), len(prev[cid]), len(base[cid])),
              file=sys.stderr)
        time.sleep(0.15)

    prev_pos = {cid: {x["keyword"]: x["rank"] for x in rows} for cid, rows in prev.items()}
    base_pos = {cid: {x["keyword"]: x["rank"] for x in rows} for cid, rows in base.items()}
    recent_pos = {cid: {x["keyword"]: x["rank"] for x in rows} for cid, rows in recent.items()}

    # 2) 후보 풀 (최근 7일, 분야별 30위 안, 상품성 필터)
    pool = []
    for cid, name, rate in CATEGORIES:
        if cid in MAIN_POOL_SKIP:
            continue
        for x in recent[cid]:
            if x["rank"] > POOL_MAX_RANK:
                break
            k = x["keyword"]
            if not clean_keyword(k):
                continue
            pool.append({
                "keyword": k, "cid": cid, "category": name, "rate": rate,
                "rankRecent": x["rank"], "rankPrev": prev_pos[cid].get(k),
                "rankBase": base_pos[cid].get(k),
            })

    # 3) 스테디셀러 후보 (화이트리스트 ∩ 최근 100위 ∩ 28일 100위)
    steady = []
    for cid, name, rate in CATEGORIES:
        if cid in MAIN_POOL_SKIP:
            continue
        for k in STEADY_WHITELIST:
            rr = recent_pos[cid].get(k)
            br = base_pos[cid].get(k)
            if rr and br and clean_keyword(k):
                steady.append({"keyword": k, "cid": cid, "category": name, "rate": rate,
                               "rankRecent": rr, "rankPrev": prev_pos[cid].get(k), "rankBase": br})
    steady.sort(key=lambda c: c["rankRecent"])

    # 4) 가격 조회 대상(숏리스트): 점수 상위 + 분야별 1개 + 계절·급상승 상위 + 스테디 상위
    def pre_score(c):
        return (c["rankRecent"] ** -0.5) * (c["rate"] / 0.03)

    for c in pool:
        c["seasonal"] = seasonal_hit(c["keyword"], today.month)

    shortlist, seen = [], set()

    def add(c):
        if c["keyword"] in seen:
            return
        seen.add(c["keyword"])
        shortlist.append(dict(c))

    for c in sorted(pool, key=pre_score, reverse=True)[:22]:
        add(c)
    bycat = {}
    for c in sorted(pool, key=pre_score, reverse=True):
        bycat.setdefault(c["cid"], c)
    for c in bycat.values():
        add(c)
    seasonal_pool = [c for c in pool if c["seasonal"] and c["rankRecent"] <= 15]
    for c in sorted(seasonal_pool, key=pre_score, reverse=True)[:8]:
        add(c)
    for c in steady[:6]:
        c["seasonal"] = seasonal_hit(c["keyword"], today.month)
        add(c)

    # 5) 가격: 캐시(7일) 우선, 없으면 네이버 가격비교 조회
    cache = load_json(args.cache, {"items": {}})
    items = cache.setdefault("items", {})
    now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    fetched = 0
    for c in shortlist:
        k = c["keyword"]
        ent = items.get(k)
        fresh = False
        if ent:
            try:
                t = dt.datetime.strptime(ent["checkedAt"], "%Y-%m-%dT%H:%M:%SZ").replace(
                    tzinfo=dt.timezone.utc)
                fresh = (now - t).total_seconds() < PRICE_TTL_DAYS * 86400
            except Exception:  # noqa: BLE001
                fresh = False
        if not fresh and not args.no_price:
            try:
                prices = naver_price_compare(k)
                time.sleep(0.9)  # 검색 페이지 연속 요청 예절
            except Exception as e:  # noqa: BLE001
                print("[price] fail %s: %r" % (k, e), file=sys.stderr)
                prices = []
            if prices:
                ent = {
                    "medianPrice": int(statistics.median(prices)),
                    "minPrice": min(prices), "maxPrice": max(prices),
                    "sampleCount": len(prices), "samples": prices,
                    "checkedAt": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "source": "naver-search-price-compare",
                }
                items[k] = ent
                fetched += 1
        if ent and ent.get("medianPrice"):
            c["medianPrice"] = int(ent["medianPrice"])
            c["sampleCount"] = int(ent.get("sampleCount", 0))
    if fetched:
        save_json(args.cache, cache)
    print("[price] shortlist=%d newFetch=%d cached=%d" % (len(shortlist), fetched, len(shortlist) - fetched),
          file=sys.stderr)

    # 6) 점수: 인기도(1/√순위) × 기대수수료요인(√(min(단가×요율,1만)/1000)) × 추세
    scored, rejected = [], []
    for c in shortlist:
        price = c.get("medianPrice")
        if not price:
            rejected.append({**c, "why": "no-price"})
            continue
        if price < MIN_PRICE:
            rejected.append({**c, "why": "price<%d" % MIN_PRICE})
            continue
        expected = int(round(price * c["rate"]))
        if expected < MIN_EXPECTED_COMMISSION:
            rejected.append({**c, "why": "expected<%d" % MIN_EXPECTED_COMMISSION})
            continue
        m, trend = momentum_of(c["rankRecent"], c["rankPrev"])
        c = dict(c)
        c["expectedCommission"] = expected
        c["momentum"] = m
        c["trend"] = trend
        c["pop"] = round(c["rankRecent"] ** -0.5, 3)
        c["score"] = round((c["rankRecent"] ** -0.5) * price_factor(expected) * m, 3)
        tags = []
        if c["keyword"] in STEADY_WHITELIST:
            tags.append("steady")
        if c.get("seasonal"):
            tags.append("seasonal")
        if trend == "new" or (c["rankPrev"] and c["rankPrev"] - c["rankRecent"] >= 2):
            tags.append("rising")
        if c["rankRecent"] <= 3:
            tags.append("top3")
        c["tags"] = tags
        scored.append(c)

    def sort_key(c):
        return (c["score"], c["expectedCommission"], -c["rankRecent"])

    scored.sort(key=sort_key, reverse=True)

    # 7) 4자리 고르기
    picks = []

    def dupe(k):
        for p in picks:
            a, b = p["keyword"], k
            if a in b or b in a:
                return True
        return False

    def try_add(c, enforce_cat=True, tag=None):
        if any(p["keyword"] == c["keyword"] for p in picks):
            return False
        if enforce_cat and any(p["cid"] == c["cid"] for p in picks):
            return False
        if dupe(c["keyword"]):
            return False
        c = dict(c)
        if tag:
            c["slot"] = tag
        picks.append(c)
        return True

    # 자리1: 스테디셀러(화이트리스트) 최고점 — 늘 잘 나가는 것 1개 고정
    for c in sorted([x for x in scored if "steady" in x["tags"]], key=sort_key, reverse=True):
        if try_add(c, enforce_cat=False, tag="steady"):
            break
    # 자리2: 계절·시즌(이번 달 계절 사전에 걸린 것, 최근 15위 안) 최고점 — 난로·가습기·패딩 등
    for c in scored:
        if "seasonal" in c["tags"] and c["rankRecent"] <= 15:
            if try_add(c, tag="seasonal"):
                break
    # 자리3·4: 점수순, 분야 중복 금지
    for c in scored:
        if len(picks) >= 4:
            break
        try_add(c, enforce_cat=True, tag="top-score")
    # 자리3·4: 분야 중복 허용하고 점수순으로 채움
    if len(picks) < 4:
        for c in scored:
            if len(picks) >= 4:
                break
            try_add(c, enforce_cat=False, tag="top-score")

    if len(picks) < 4:
        print("[error] 후보가 %d개뿐이다. 출력 파일을 덮어쓰지 않는다." % len(picks), file=sys.stderr)
        sys.exit(2)

    picks.sort(key=sort_key, reverse=True)

    for i, p in enumerate(picks, 1):
        p["rank"] = i
        p.pop("pop", None)
        p.pop("seasonal", None)

    out = {
        "generatedAt": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "date": today.isoformat(),
        "region": "kr",
        "keywords": [p["keyword"] for p in picks],
        "picks": picks,
        "method": {
            "name": "shop-keywords-v1",
            "rankSource": "naver datalab shoppingInsight categoryKeywordRank "
                          "(recent %s~%s, prev %s~%s, base %s~%s)" % (ws, we, ps, pe, bs, be),
            "priceSource": "naver search price-compare (median of listed prices)",
            "commissionSource": "coupang partners: default 3%, samsung/apple phone 1%, gift card 0%; "
                                "category table (fashion/beauty/sports/kids/furniture 3%, food/living/health 2%, "
                                "digital/appliance 1%) per 2026 공개 자료 — 실제 정산 요율과 다를 수 있음",
            "minPrice": MIN_PRICE,
            "minExpectedCommission": MIN_EXPECTED_COMMISSION,
            "expectedCap": EXPECTED_CAP,
            "priceTtlDays": PRICE_TTL_DAYS,
            "slots": ["steady: 늘 잘 나가는 화이트리스트 1개", "seasonal: 이번 달 계절 사전 최고점 1개",
                      "top-score: 점수순 2개(분야 중복 금지)"],
            "score": "1/sqrt(rank_recent) * sqrt(min(price*rate, cap)/1000) * momentum",
        },
        "alternatives": [
            {k: c.get(k) for k in ("keyword", "category", "rankRecent", "rankPrev", "medianPrice",
                                   "expectedCommission", "score", "tags")}
            for c in scored if c["keyword"] not in [p["keyword"] for p in picks]
        ][:12],
    }
    save_json(args.out, out)
    print("[ok] wrote %s  keywords=%s" % (args.out, out["keywords"]), file=sys.stderr)
    if args.print:
        print(json.dumps(out, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
