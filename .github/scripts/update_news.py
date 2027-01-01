#!/usr/bin/env python3
"""오늘한눈 / DaySnap — 오늘의 뉴스 JSON 생성기 (v15 · 15개 언어 + 필리핀 영어(en-ph))

Google News RSS(무료·키 없음)에서 언어별 헤드라인을 받아 today/data/news.json 하나로 묶는다.
앱은 이 정적 JSON만 받으므로 브라우저 CORS·API 키·요금이 전혀 없다 (0원).

- 수집: 언어별 7개 피드(종합 top + 6개 분야 topic)
    ko en es ja zh fr de ru hi   +   id ms th vi my fil   (+ 필리핀 영어 에디션 en-ph)
    · Google News 에 그 언어 에디션이 있는 언어는 Google News RSS 토픽 피드로 받는다.
    · 말레이시아(ms)는 TECHNOLOGY 토픽 피드가 비어 있어 'teknologi' 검색 피드로 채운다.
    · 미얀마(my)는 Google News 에 버마어 에디션이 없다 → 버마어 현지 매체 RSS
      (DVB Burmese · BBC Burmese · The Irrawaddy · RFA Burmese)를 분야별로 분류해 채운다.
    · 필리핀어(fil)는 필리핀 현지 필리핀어 매체 RSS(Bombo Radyo · Remate · Pang-Masa · Balita)를
      먼저 채우고, 모자라는 분야는 Google News 필리핀(fil) 에디션으로 채운다.
    · en-ph 는 필리핀 현지 영어 뉴스(Google News 필리핀 영어 에디션, hl=en-PH&gl=PH&ceid=PH:en).
- 저장: 제목(t) · 출처(s) · 링크(u) · 발행시각(p, ISO-8601 UTC) · 분야(c)
  본문/요약은 저장하지 않는다 (제목·출처·링크만 — 저작권 안전).
- 실패 처리: 어떤 언어의 피드가 실패하면 기존 news.json에 있던 그 언어
  데이터를 그대로 유지한다(마지막 성공본). 새 언어 데이터가 하나도 없으면
  기존 파일을 건드리지 않고 종료코드 1.

사용:
  python3 build_news_json.py --out work/morning_pulse/web/data/news.json
"""
import argparse
import datetime as dt
import html
import json
import re
import sys
import time
import urllib.request

LANGS = ["ko", "en", "es", "ja", "zh", "fr", "de", "ru", "hi", "id", "ms", "th", "vi", "my", "fil"]
# 필리핀 현지 영어 뉴스 — 필리핀(지역 PH)의 영어 기기에서 lang=en 일 때 앱이 이 데이터를 먼저 찾는다.
EXTRA_EDITIONS = ["en-ph"]
OUT_LANGS = LANGS + EXTRA_EDITIONS
EDITION = {
    "ko": "hl=ko&gl=KR&ceid=KR:ko",
    "en": "hl=en-US&gl=US&ceid=US:en",
    "es": "hl=es&gl=ES&ceid=ES:es",
    "ja": "hl=ja&gl=JP&ceid=JP:ja",
    "zh": "hl=zh-CN&gl=CN&ceid=CN:zh-Hans",
    "fr": "hl=fr&gl=FR&ceid=FR:fr",
    "de": "hl=de&gl=DE&ceid=DE:de",
    "ru": "hl=ru&gl=RU&ceid=RU:ru",
    "hi": "hl=hi&gl=IN&ceid=IN:hi",
    "id": "hl=id&gl=ID&ceid=ID:id",
    "ms": "hl=ms&gl=MY&ceid=MY:ms",
    "th": "hl=th&gl=TH&ceid=TH:th",
    "vi": "hl=vi&gl=VN&ceid=VN:vi",
    "my": "hl=my&gl=MM&ceid=MM:my",      # Google News 에 버마어 에디션 없음 → CUSTOM_FEEDS 사용
    "fil": "hl=fil&gl=PH&ceid=PH:fil",   # 필리핀 현지 매체 + 현지어 우선(CUSTOM_FEEDS) + Google 보충
    "en-ph": "hl=en-PH&gl=PH&ceid=PH:en",
}
# Google News 에 그 언어 에디션이 없거나 토픽 피드가 비는 경우의 보충용 검색어 (구글 뉴스 검색 피드)
SEARCH_FALLBACK = {
    "ms": {"tech": "teknologi"},
}
# 현지어 매체 RSS — (feed URL, 출처 표기)
CUSTOM_FEEDS = {
    "my": [
        ("https://burmese.dvb.no/feed", "DVB Burmese"),
        ("https://feeds.bbci.co.uk/burmese/rss.xml", "BBC Burmese"),
        ("https://burma.irrawaddy.com/feed", "The Irrawaddy"),
        ("https://www.rfa.org/burmese/rss", "RFA Burmese"),
    ],
    "fil": [
        ("https://www.bomboradyo.com/feed", "Bombo Radyo"),
        ("https://remate.ph/feed/", "Remate"),
        ("https://www.philstar.com/rss/pang-masa", "Pang-Masa"),
    ],
}
# 현지어 매체 RSS(CUSTOM_FEEDS)를 먼저 채우고, 모자라는 분야를 Google News 그 에디션의 토픽 피드로 보충할 언어
GOOGLE_FILL = ["fil"]
CAT_RULES = {
    "my": {
        "sports": ["အားကစား", "ဘောလုံး", "ဘတ်စကတ်", "ပြိုင်ပွဲ", "အားကစားသမား", "ချန်ပီယံ"],
        "business": ["စီးပွားရေး", "ဈေးကွက်", "ဘဏ်", "ကုန်ဈေး", "ငွေကြေး", "စီးပွား", "ရင်းနှီးမြှုပ်နှံ", "စီမံကိန်း"],
        "tech": ["နည်းပညာ", "အင်တာနက်", "ဖုန်း", "ကွန်ပျူတာ", "ဒစ်ဂျစ်တယ်", "AI", "အက်ပ်", "ဆော့ဖ်ဝဲ"],
        "ent": ["အနုပညာ", "ဖျော်ဖြေ", "ရုပ်ရှင်", "ဇာတ်ကား", "သီချင်း", "သရုပ်ဆောင်", "K-Pop", "ဂီတ"],
        "world": ["နိုင်ငံတကာ", "ကမ္ဘာ", "အမေရိကန်", "တရုတ်", "ထရမ့်", "ယူကရိန်း", "ရုရှား", "ဂျပန်", "ကိုရီးယား", "အိန္ဒိယ", "အစ္စရေး", "ပါလက်စတိုင်း", "ထိုင်း", "ပြင်သစ်", "ဗြိတိန်", "ဥရောပ"],
    },
    "fil": {
        "sports": ["basketbol", "boksing", "boxing", "pba", "nba", "palaro", "volleyball", "football", "soccer", "sports", "kampeon", "champion", "atleta", "athlete", "basketball", "fiba", "uaap", "ncaa", "league", "tournament", "games", "gilas"],
        "business": ["negosyo", "ekonomiya", "presyo", "merkado", "bangko", "buhis", "stock", "kumpanya", "industriya", "piso", "dolyar", "dollar", "import", "export", "taripa", "sahod", "gasolina", "diesel", "bilyon", "business", "economy", "economic", "inflation", "tariff", "tariffs", "prices", "market", "markets", "stocks", "peso", "bank", "bsp", "trade", "tax", "budget", "wages", "fuel", "oil", "gdp", "investors", "company"],
        "tech": ["teknolohiya", "gadget", "internet", "online", "smartphone", "cellphone", "facebook", "google", "tiktok", "digital", "artificial intelligence", "technology", "tech", "phone", "cyber", "social media", "samsung", "apple", "ai"],
        "ent": ["pelikula", "artista", "showbiz", "kanta", "musika", "teleserye", "celebrity", "aktor", "aktres", "concert", "album", "film", "series", "entertainment", "movie", "actor", "actress", "singer", "song", "music", "stars"],
        "world": ["mundo", "dayuhan", "amerika", "tsina", "china", "israel", "ukraine", "russia", "hapon", "japan", "korea", "europa", "europe", "world", "global", "gaza", "trump", "united nations", "foreign"],
    },
}
# 분야 id → Google News 토픽 (top은 토픽 피드가 아니라 주요 뉴스 피드)
SECTIONS = ["top", "nation", "business", "world", "tech", "sports", "ent"]
TOPIC = {
    "nation": "NATION",
    "business": "BUSINESS",
    "world": "WORLD",
    "tech": "TECHNOLOGY",
    "sports": "SPORTS",
    "ent": "ENTERTAINMENT",
}
LIMIT = {"top": 6, "nation": 4, "business": 4, "world": 4, "tech": 4, "sports": 4, "ent": 4}
UA = ("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36")

FEED_URL = "https://news.google.com/rss?{q}"
TOPIC_URL = "https://news.google.com/rss/headlines/section/topic/{topic}?{q}"
SEARCH_URL = "https://news.google.com/rss/search?q={query}&{q}"

TAG_RE = re.compile(r"<[^>]+>")
ITEM_RE = re.compile(r"<item>(.*?)</item>", re.S)
TITLE_RE = re.compile(r"<title>(.*?)</title>", re.S)
LINK_RE = re.compile(r"<link>(.*?)</link>", re.S)
DATE_RE = re.compile(r"<pubDate>(.*?)</pubDate>", re.S)
SOURCE_RE = re.compile(r"<source[^>]*>(.*?)</source>", re.S)
CATEGORY_RE = re.compile(r"<category[^>]*>(.*?)</category>", re.S)


def fetch(url, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/rss+xml, application/xml;q=0.9, */*;q=0.5"})
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read().decode("utf-8", "replace")
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.2 * (i + 1))
    raise last


def clean_text(s):
    s = html.unescape(html.unescape(s or ""))
    s = s.replace("<![CDATA[", "").replace("]]>", "")
    s = TAG_RE.sub("", s)
    s = s.replace("\u00a0", " ").replace("\u200b", "")
    return re.sub(r"\s+", " ", s).strip()


def iso_utc(pub_date):
    for fmt in ("%a, %d %b %Y %H:%M:%S %Z", "%a, %d %b %Y %H:%M:%S %z"):
        try:
            d = dt.datetime.strptime(pub_date.strip(), fmt)
            if d.tzinfo is None:
                d = d.replace(tzinfo=dt.timezone.utc)
            return d.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        except Exception:  # noqa: BLE001
            pass
    return ""


def parse_items(xml, with_cats=False):
    out = []
    for m in ITEM_RE.finditer(xml):
        it = m.group(1)
        t = TITLE_RE.search(it)
        l = LINK_RE.search(it)
        if not t or not l:
            continue
        title = clean_text(t.group(1))
        link = html.unescape(clean_text(l.group(1)))
        sm = SOURCE_RE.search(it)
        src = clean_text(sm.group(1)) if sm else ""
        if src.lower().startswith("http"):  # 일부 피드는 <source>에 URL이 온다 → 도메인만
            src = re.sub(r"^https?://(www\.)?", "", src, flags=re.I).split("/")[0]
        src = re.sub(r"\s[-|·]\s.*$", "", src).strip()
        dm = DATE_RE.search(it)
        pub = iso_utc(dm.group(1)) if dm else ""
        if src and title.endswith(" - " + src):
            title = title[: -(len(src) + 3)].strip()
        # 일부 피드는 제목 끝에 출처 URL 이 붙는다: "제목 - https://example.com/..." → 제거
        title = re.sub(r"\s+-\s+https?://\S+\s*$", "", title).strip()
        if not title or not link.startswith("http"):
            continue
        item = {"t": title, "s": src, "u": link, "p": pub}
        if with_cats:
            item["_cats"] = [clean_text(c) for c in CATEGORY_RE.findall(it)]
        out.append(item)
    out.sort(key=lambda x: x["p"], reverse=True)
    return out


def dedupe_key(title):
    return re.sub(r"[^0-9a-z\u00c0-\uffff]+", "", title.lower())[:60]


def build_lang(lang):
    q = EDITION[lang]
    seen = set()
    result = {}
    errors = []
    for sec in SECTIONS:
        url = FEED_URL.format(q=q) if sec == "top" else TOPIC_URL.format(topic=TOPIC[sec], q=q)
        try:
            xml = fetch(url)
        except Exception as e:  # noqa: BLE001
            errors.append("%s:%s" % (sec, e))
            continue
        picked = []
        for it in parse_items(xml):
            if len(picked) >= LIMIT[sec]:
                break
            k = dedupe_key(it["t"])
            if not k or k in seen:
                continue
            seen.add(k)
            it["c"] = sec
            picked.append(it)
        # 토픽 피드가 비거나 모자라는 언어(예: 말레이시아 기술) → 검색 피드로 보충
        fb = (SEARCH_FALLBACK.get(lang) or {}).get(sec)
        if len(picked) < LIMIT[sec] and fb:
            try:
                xml2 = fetch(SEARCH_URL.format(query=urllib_quote(fb), q=q))
                for it in parse_items(xml2):
                    if len(picked) >= LIMIT[sec]:
                        break
                    k = dedupe_key(it["t"])
                    if not k or k in seen:
                        continue
                    seen.add(k)
                    it["c"] = sec
                    picked.append(it)
            except Exception as e:  # noqa: BLE001
                errors.append("%s-search:%s" % (sec, e))
        result[sec] = picked
        time.sleep(0.35)
    return result, errors


def urllib_quote(s):
    import urllib.parse
    return urllib.parse.quote(s)


def kw_hit(kw, text):
    """라틴 문자 키워드는 단어 경계로(예: 'ai' 가 'rain' 에 걸리지 않게), 그 밖(버마어 등)은 부분 문자열로."""
    k = kw.lower()
    if re.match(r"^[a-z0-9 ]+$", k):
        return re.search(r"(?<![a-z0-9])" + re.escape(k) + r"(?![a-z0-9])", text) is not None
    return k in text


def classify(lang, it):
    text = ((it.get("t") or "") + " " + " ".join(it.get("_cats") or [])).lower()
    rules = CAT_RULES[lang]
    for sec in ("sports", "business", "tech", "ent", "world"):
        for kw in rules.get(sec, []):
            if kw_hit(kw, text):
                return sec
    return "nation"


def build_custom(lang, leftover_fill=True):
    """현지어 매체 RSS(CUSTOM_FEEDS)로 7개 분야를 채운다. 부족분은 최신순 나머지 기사로 채워 항상 30건."""
    pool = []
    errors = []
    for url, label in CUSTOM_FEEDS[lang]:
        try:
            xml = fetch(url)
        except Exception as e:  # noqa: BLE001
            errors.append("%s:%s" % (label, e))
            continue
        for it in parse_items(xml, with_cats=True):
            if not it["s"]:
                it["s"] = label
            it["_sec"] = classify(lang, it)
            pool.append(it)
        time.sleep(0.25)
    seen = set()
    uniq = []
    for it in pool:
        k = dedupe_key(it["t"])
        if not k or k in seen:
            continue
        seen.add(k)
        uniq.append(it)
    uniq.sort(key=lambda x: x["p"], reverse=True)
    result = {s: [] for s in SECTIONS}
    used = set()
    for it in uniq:
        if len(result["top"]) >= LIMIT["top"]:
            break
        used.add(id(it))
        result["top"].append(it)
    for sec in SECTIONS[1:]:
        for it in uniq:
            if len(result[sec]) >= LIMIT[sec]:
                break
            if id(it) in used or it["_sec"] != sec:
                continue
            used.add(id(it))
            result[sec].append(it)
    # 그래도 30건이 안 되면 남은 기사를 '종합/국내(nation)'에 붙인다(분야가 어긋난 기사를 다른 분야에 넣지 않는다).
    if leftover_fill:
        for it in uniq:
            if sum(len(v) for v in result.values()) >= sum(LIMIT.values()):
                break
            if id(it) in used:
                continue
            used.add(id(it))
            result["nation"].append(it)
    return result, errors


def fill_from_google(lang, got):
    """현지어 RSS 로 채운 뒤 모자라는 분야를 Google News 그 언어 에디션의 같은 분야 피드로 채운다."""
    g, errs = build_lang(lang)
    used_titles = set()
    for sec in SECTIONS:
        for it in got.get(sec, []):
            used_titles.add(dedupe_key(it["t"]))
    for sec in SECTIONS:
        for it in g.get(sec, []):
            if len(got[sec]) >= LIMIT[sec]:
                break
            k = dedupe_key(it["t"])
            if k in used_titles:
                continue
            used_titles.add(k)
            it["c"] = sec
            got[sec].append(it)
    # 그래도 30건이 안 되면 남은 Google 기사(최신순)를 'nation' 에 붙인다
    rest = []
    for sec in SECTIONS:
        for it in g.get(sec, []):
            k = dedupe_key(it["t"])
            if k in used_titles:
                continue
            used_titles.add(k)
            it["c"] = "nation"
            rest.append(it)
    rest.sort(key=lambda x: x["p"], reverse=True)
    for it in rest:
        if sum(len(v) for v in got.values()) >= sum(LIMIT.values()):
            break
        got["nation"].append(it)
    return got, errs


def finalize(result):
    clean = {}
    for sec in SECTIONS:
        rows = []
        for it in result.get(sec, []):
            it.pop("_cats", None)
            it.pop("_sec", None)
            it.pop("_pri", None)
            rows.append(it)
        clean[sec] = rows
    return clean


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--old", default=None, help="기존 news.json (실패한 언어는 유지)")
    ap.add_argument("--langs", default=",".join(OUT_LANGS))
    ap.add_argument("--quiet", action="store_true")
    a = ap.parse_args()
    langs = [x.strip() for x in a.langs.split(",") if x.strip() in EDITION]
    old_path = a.old or a.out
    old = {}
    try:
        with open(old_path, encoding="utf-8") as f:
            old = json.load(f)
    except Exception:  # noqa: BLE001
        old = {}

    now = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    items = {}
    langs_at = {}
    fresh_ok = 0
    for lang in langs:
        try:
            if lang in CUSTOM_FEEDS:
                got, errs = build_custom(lang, leftover_fill=(lang not in GOOGLE_FILL))
                if lang in GOOGLE_FILL:
                    got, errs2 = fill_from_google(lang, got)
                    errs = errs + errs2
            else:
                got, errs = build_lang(lang)
            got = finalize(got)
        except Exception as e:  # noqa: BLE001
            got, errs = {}, [str(e)]
        n = sum(len(v) for v in got.values())
        prev = (old.get("items") or {}).get(lang) or {}
        prev_n = sum(len(v) for v in prev.values()) if isinstance(prev, dict) else 0
        if n >= 8:  # 정상 수집
            items[lang] = {s: got.get(s, []) for s in SECTIONS}
            langs_at[lang] = now
            fresh_ok += 1
            status = "ok %d" % n
        elif prev_n:
            items[lang] = {s: prev.get(s, []) for s in SECTIONS}
            langs_at[lang] = (old.get("langsAt") or {}).get(lang, old.get("generatedAt", now))
            status = "keep previous %d (failed: %s)" % (prev_n, "; ".join(errs)[:120])
        else:
            status = "FAILED (%s)" % "; ".join(errs)[:160]
        if not a.quiet:
            print("[news] %-5s %s" % (lang, status), file=sys.stderr)

    if fresh_ok == 0:
        print("[news] no language fetched — keeping existing file", file=sys.stderr)
        return 1
    # 기존 파일에 있던 다른 언어(이번에 요청하지 않은 언어)도 보존
    for lang, v in (old.get("items") or {}).items():
        if lang not in items and isinstance(v, dict):
            items[lang] = v
            langs_at.setdefault(lang, (old.get("langsAt") or {}).get(lang, old.get("generatedAt", now)))

    doc = {
        "v": 1,
        "generatedAt": now,
        "source": "Google News RSS + local-language feeds (my, fil)",
        "sections": SECTIONS,
        "langs": [l for l in OUT_LANGS if l in items],
        "langsAt": langs_at,
        "items": items,
    }
    with open(a.out, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    total = sum(sum(len(v) for v in doc["items"][l].values()) for l in doc["langs"])
    print("[news] wrote %s · %d langs · %d items · %d bytes" % (a.out, len(doc["langs"]), total, len(json.dumps(doc, ensure_ascii=False))))
    return 0


if __name__ == "__main__":
    sys.exit(main())
