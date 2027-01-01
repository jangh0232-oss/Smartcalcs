#!/usr/bin/env python3
"""오늘한눈 / DaySnap — 오늘의 뉴스 JSON 생성기 (v10)

Google News RSS(무료·키 없음)에서 9개 언어별 헤드라인을 받아
today/data/news.json 하나로 묶는다. 앱은 이 정적 JSON만 받으므로
브라우저 CORS·API 키·요금이 전혀 없다 (0원).

- 수집: 언어별 7개 피드(종합 top + 6개 분야 topic)
    ko en es ja zh fr de ru hi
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

LANGS = ["ko", "en", "es", "ja", "zh", "fr", "de", "ru", "hi"]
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

TAG_RE = re.compile(r"<[^>]+>")
ITEM_RE = re.compile(r"<item>(.*?)</item>", re.S)
TITLE_RE = re.compile(r"<title>(.*?)</title>", re.S)
LINK_RE = re.compile(r"<link>(.*?)</link>", re.S)
DATE_RE = re.compile(r"<pubDate>(.*?)</pubDate>", re.S)
SOURCE_RE = re.compile(r"<source[^>]*>(.*?)</source>", re.S)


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


def parse_items(xml):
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
        out.append({"t": title, "s": src, "u": link, "p": pub})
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
        result[sec] = picked
        time.sleep(0.35)
    return result, errors


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--old", default=None, help="기존 news.json (실패한 언어는 유지)")
    ap.add_argument("--langs", default=",".join(LANGS))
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
            got, errs = build_lang(lang)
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
            print("[news] %-2s %s" % (lang, status), file=sys.stderr)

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
        "source": "Google News RSS",
        "sections": SECTIONS,
        "langs": [l for l in LANGS if l in items],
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
