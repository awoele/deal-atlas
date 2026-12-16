#!/usr/bin/env python3
"""Lightweight official-page check for community-listed 2026 Black Friday deals.

Input: mRs-/Black-Friday-Deals (MIT) deals/2026/*/*.yml, a community list submitted by makers.
For every entry we open the listed official URL and ask a model whether the page itself shows the
discount. A model answer only counts when its verbatim evidence quote is found in the page text,
and a price is kept only when that exact amount appears on the page. Everything else stays
"unconfirmed" with the community listing shown as a lead. Output: verified-community.json.
"""
import concurrent.futures, glob, html, json, re, subprocess, sys, urllib.parse, urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
import yaml
from openai import OpenAI

HERE = Path(__file__).resolve().parent
SRC = HERE / "mrs" / "deals" / "2026"
OUT = HERE / "verified-community.json"
CACHE = HERE / "page-cache"; CACHE.mkdir(exist_ok=True)
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
TODAY = "2026-11-16"
MODEL, FALLBACK = "gpt-6-luna", "gpt-6.1-sol"
client = OpenAI()

class Text(HTMLParser):
    def __init__(self):
        super().__init__(); self.skip = 0; self.parts = []; self.meta = {}; self.title = ""; self._t = False
    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or "") for k, v in attrs}
        if tag in ("script", "style", "noscript", "svg", "template"): self.skip += 1
        if tag == "title": self._t = True
        if tag == "meta":
            k = (a.get("property") or a.get("name") or "").lower()
            if k in ("og:image", "og:image:secure_url", "twitter:image", "description", "og:description") and a.get("content"):
                self.meta.setdefault(k, a["content"].strip())
        if tag in ("p", "div", "li", "br", "h1", "h2", "h3", "h4", "tr", "section", "span", "td", "button", "a"):
            self.parts.append(" ")
    def handle_endtag(self, tag):
        if tag in ("script", "style", "noscript", "svg", "template") and self.skip: self.skip -= 1
        if tag == "title": self._t = False
    def handle_data(self, data):
        if self._t: self.title += data
        if not self.skip: self.parts.append(data)

def norm(s): return re.sub(r"\s+", " ", html.unescape(s or "")).strip()

def fetch(url):
    key = re.sub(r"[^a-zA-Z0-9]+", "_", url)[:150]
    p = CACHE / key
    if p.exists():
        d = json.loads(p.read_text()); return d["final"], d["body"]
    final, body = url, ""
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/xhtml+xml", "Accept-Language": "en-US,en;q=0.9"})
        with urllib.request.urlopen(req, timeout=25) as r:
            final, body = r.geturl(), r.read(6_000_000).decode("utf-8", "ignore")
    except Exception:
        out = subprocess.run(["curl", "-sL", "--compressed", "--max-time", "30", "-A", UA, "-H", "Accept-Language: en-US,en;q=0.9", "-o", "-", "-w", "\n%{http_code} %{url_effective}", url], capture_output=True, timeout=45)
        raw, _, meta = out.stdout.rpartition(b"\n")
        code, _, eff = meta.decode(errors="ignore").partition(" ")
        if code == "200": final, body = eff or url, raw.decode("utf-8", "ignore")
    p.write_text(json.dumps({"final": final, "body": body}))
    return final, body

KEYS = re.compile(r"black\s*friday|cyber\s*monday|bfcm|% ?off|discount|sale|save|deal|code|coupon|\$|€|£|lifetime|price", re.I)
def focus(text, listing, limit=14000):
    if len(text) <= limit: return text
    windows, needles = [], [listing.get("code") or "", str(listing.get("percent") or "")]
    for m in KEYS.finditer(text):
        windows.append((max(0, m.start() - 300), min(len(text), m.end() + 300)))
    for n in needles:
        if n:
            for m in re.finditer(re.escape(n), text): windows.append((max(0, m.start() - 400), min(len(text), m.end() + 400)))
    windows.sort(); merged = []
    for a, b in windows:
        if merged and a <= merged[-1][1]: merged[-1] = (merged[-1][0], max(b, merged[-1][1]))
        else: merged.append((a, b))
    out, size = [text[:2500]], 2500
    for a, b in merged:
        if size > limit: break
        out.append(text[a:b]); size += b - a
    return " … ".join(out)[:limit]

SCHEMA = {"type": "object", "additionalProperties": False, "required": ["verdict", "evidence_quote", "page_discount", "price_text", "price", "currency", "billing", "page_code", "page_dates", "note"],
          "properties": {
              "verdict": {"type": "string", "enum": ["confirmed", "different_offer", "not_shown", "unreadable"]},
              "evidence_quote": {"type": "string"}, "page_discount": {"type": "string"}, "price_text": {"type": "string"},
              "price": {"anyOf": [{"type": "number"}, {"type": "null"}]}, "currency": {"anyOf": [{"type": "string"}, {"type": "null"}]}, "billing": {"type": "string"},
              "page_code": {"type": "string"}, "page_dates": {"type": "string"}, "note": {"type": "string"}}}
SYSTEM = ("You check whether an official product page itself shows a specific community-listed Black Friday 2026 deal. "
          "Answer only from the page text provided. verdict: 'confirmed' if the page explicitly shows this discount (same percentage or amount, or same code, or an explicit Black Friday / Cyber Monday 2026 sale for this product); "
          "'different_offer' if the page shows a sale or discount but with materially different terms; 'not_shown' if the readable text does not show the deal; 'unreadable' if the text is empty, a bot wall, an error page or unrelated. "
          "evidence_quote: copy 10-200 characters VERBATIM from the page text proving your verdict (empty string if not_shown/unreadable). "
          "price_text: the deal price exactly as written on the page (e.g. '$29.99/year'), else ''. price/currency: numeric value and ISO code of that deal price, else null. "
          "billing: e.g. 'One-time purchase', 'Annual subscription', 'Lifetime license', else 'Not confirmed'. page_code: promo code shown on the page, else ''. page_dates: sale dates as written on the page, else ''. "
          "note: one short English sentence. Never infer anything not in the text.")

def ask(listing, url, text):
    user = json.dumps({"listing": {k: listing.get(k) for k in ("name", "discount", "percent", "code", "terms", "starts", "ends")}, "official_url": url, "page_text": text}, ensure_ascii=False)
    for model in (MODEL, FALLBACK):
        try:
            r = client.chat.completions.create(model=model, messages=[{"role": "system", "content": SYSTEM}, {"role": "user", "content": user}],
                response_format={"type": "json_schema", "json_schema": {"name": "check", "strict": True, "schema": SCHEMA}},
                max_completion_tokens=1500, extra_body={"reasoning": {"effort": "low"}})
            if not getattr(r, "choices", None): raise RuntimeError(str(getattr(r, "error", "empty response")))
            return json.loads(r.choices[0].message.content), model
        except Exception as e:
            err = str(e)
    return {"verdict": "unreadable", "evidence_quote": "", "page_discount": "", "price_text": "", "price": None, "currency": None, "billing": "Not confirmed", "page_code": "", "page_dates": "", "note": "Automated check failed: " + err[:120]}, None

def money_on_page(price, text):
    if price is None: return False
    s = f"{price:.2f}"; t = text.replace(",", "")
    return s in t or (s.endswith(".00") and re.search(r"[$€£]\s?" + re.escape(s[:-3]) + r"(?![\d.])", t) is not None)

def clean(url):
    u = urllib.parse.urlsplit(url)
    q = [(k, v) for k, v in urllib.parse.parse_qsl(u.query, keep_blank_values=True) if not re.match(r"^(utm_|ref$|source$|via$|aff|fbclid|gclid)", k, re.I)]
    return urllib.parse.urlunsplit((u.scheme, u.netloc, u.path, urllib.parse.urlencode(q), ""))

def check(path):
    listing = yaml.safe_load(open(path)) or {}
    slug, cat = Path(path).stem, Path(path).parent.name
    url = clean(listing["url"])
    final, body = fetch(listing["url"])
    parser = Text()
    try: parser.feed(body)
    except Exception: pass
    text = norm(" ".join(parser.parts))
    verdict, model = ask(listing, final, focus(text, listing)) if len(text) > 200 else ({"verdict": "unreadable", "evidence_quote": "", "page_discount": "", "price_text": "", "price": None, "currency": None, "billing": "Not confirmed", "page_code": "", "page_dates": "", "note": "No readable page text (script-rendered page or blocked)."}, None)
    quote = norm(verdict.get("evidence_quote"))
    quote_ok = bool(quote) and len(quote) >= 8 and quote.lower() in text.lower()
    if verdict["verdict"] in ("confirmed", "different_offer") and not quote_ok:
        verdict["note"] = "Model evidence could not be matched verbatim on the page; treated as not confirmed. " + verdict.get("note", "")
        verdict["verdict"] = "not_shown"
    price_ok = verdict["verdict"] == "confirmed" and money_on_page(verdict.get("price"), text) and bool(re.fullmatch(r"[A-Z]{3}", verdict.get("currency") or ""))
    og = parser.meta.get("og:image:secure_url") or parser.meta.get("og:image") or parser.meta.get("twitter:image") or ""
    return {"slug": slug, "category": cat, "listing": listing, "officialUrl": url, "finalUrl": final, "verdict": verdict["verdict"],
            "evidenceQuote": quote if quote_ok else "", "pageDiscount": verdict.get("page_discount", ""), "priceText": verdict.get("price_text", "") if price_ok else "",
            "price": verdict.get("price") if price_ok else None, "currency": verdict.get("currency") if price_ok else None,
            "billing": verdict.get("billing") or "Not confirmed", "pageCode": verdict.get("page_code", ""), "pageDates": verdict.get("page_dates", ""),
            "note": verdict.get("note", ""), "model": model, "ogImage": urllib.parse.urljoin(final, og) if og else "",
            "checkedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")}

def main():
    files = sorted(glob.glob(str(SRC / "*" / "*.yml")))
    if len(sys.argv) > 1: files = files[: int(sys.argv[1])]
    out = []
    with concurrent.futures.ThreadPoolExecutor(8) as pool:
        for i, r in enumerate(pool.map(check, files), 1):
            out.append(r)
            print(f"{i:3d}/{len(files)} {r['verdict']:16s} {r['slug']}", flush=True)
    OUT.write_text(json.dumps({"source": "https://github.com/mRs-/Black-Friday-Deals (MIT)", "sourceCommit": sys.argv[2] if len(sys.argv) > 2 else "", "checkedDate": TODAY, "entries": out}, ensure_ascii=False, indent=2) + "\n")
    from collections import Counter
    print(Counter(r["verdict"] for r in out), "prices kept:", sum(1 for r in out if r["price"] is not None))

if __name__ == "__main__":
    main()
