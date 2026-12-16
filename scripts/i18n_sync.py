#!/usr/bin/env python3
"""Deal Atlas bilingual sync.

Chinese is the editing baseline. Run after any copy or catalog change:
  python3 scripts/i18n_sync.py --apply   # fill missing zh, re-translate en where zh changed, refresh baseline
  python3 scripts/i18n_sync.py --check   # fail when a pair is missing, stale or loses numbers/codes
"""
import argparse, concurrent.futures, glob, hashlib, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
I18N = ROOT / "shared" / "i18n"
CATALOG = ROOT / "server" / "data" / "catalog.json"
CONTENT = I18N / "catalog-copy.json"
SERVER_MESSAGES = I18N / "server-messages.json"
BASELINE = I18N / "translation-baseline.json"
UI_FILES = sorted(p for p in I18N.glob("ui-*.json"))
MODEL, FALLBACK = "gpt-6-luna", "gpt-6.1-sol"
OFFER_FIELDS = ["title", "description", "tagline", "discountLabel", "priceLabel", "sourcePriceLabel", "billing", "term", "renewal", "verificationNotes", "normalizationNotes", "endDateLabel", "datePrecision"]
HISTORY_FIELDS = ["title", "discountLabel", "priceLabel", "billing", "conditions", "comparabilityNote"]
REGION_FIELDS = ["region", "priceLabel", "plan", "billing", "tax", "eligibility", "comparabilityNote", "normalizationNotes"]
MACHINE_VALUES = {"instant"}

def sha(text): return hashlib.sha256(text.encode()).hexdigest()[:16]
def load(path, default):
    return json.loads(path.read_text()) if path.exists() else default
def dump(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + "\n")

def server_sources():
    out = set()
    for f in sorted(glob.glob(str(ROOT / "server" / "atlas" / "*.ts"))):
        if f.endswith(".test.ts") or f.endswith("seo.ts"): continue
        for line in Path(f).read_text().splitlines():
            for m in re.finditer(r'"([A-Z][^"\n]{9,})"', line):
                s = m.group(1)
                if " " in s and "http" not in s and not s.startswith("Cache"): out.add(s)
    return out

def write_server_messages(content):
    """Derived browser subset: API strings returned verbatim plus canonical region names shown via regionLabel."""
    data = json.loads(CATALOG.read_text())
    regions = {r for o in data["offers"] for r in o.get("regions", [])} | {p["region"] for o in data["offers"] for p in o.get("regionalPrices", [])}
    subset = {k: content[k] for k in sorted(server_sources() | regions) if k in content}
    dump(SERVER_MESSAGES, subset)

def catalog_sources():
    data = json.loads(CATALOG.read_text())
    out = set()
    def add(v):
        if isinstance(v, str) and v.strip() and v not in MACHINE_VALUES: out.add(v)
    for o in data["offers"]:
        for f in OFFER_FIELDS: add(o.get(f))
        for v in o.get("tags", []) + o.get("limitations", []) + o.get("regions", []): add(v)
        for h in o.get("history", []):
            for f in HISTORY_FIELDS: add(h.get(f))
        for r in o.get("regionalPrices", []):
            for f in REGION_FIELDS: add(r.get(f))
    for n in data.get("notices", []): add(n)
    for s in server_sources(): add(s)
    return out

NUM = re.compile(r"\d+(?:[.,]\d+)*")
# Promo codes / SKUs: must end in a letter or digit (so "100-inch" is not read as code "100-").
CODE = re.compile(r"\b(?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{2,}[A-Z0-9]\b|\b[A-Z]{5,}\b")
# All-caps marketing words are translated normally; only non-dictionary tokens count as codes.
CAPS_WORDS = {"BLACK", "FRIDAY", "CYBER", "MONDAY", "EXTRA", "ACCESS", "PRICE", "PRICES", "BEFORE", "EARLY",
              "JANUARY", "FEBRUARY", "MARCH", "APRIL", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER",
              "MEMBER", "FOUNDING", "ANNUAL", "LIFETIME", "OFFER", "OFFERS", "DEALS", "SALES", "WEEK", "LIMITED",
              "TODAY", "ENDS", "ONLY", "FREE", "SAVE", "BONUS", "MONTHS", "YEARS", "PLANS", "ORDER", "SHOP", "WEEKEND"}
def numbers(text): return {n.replace(",", "") for n in NUM.findall(text)}
def codes(text): return {c for c in CODE.findall(text) if c not in CAPS_WORDS}
def preserved(source, target, direction):
    src, tgt = numbers(source), numbers(target)
    if direction == "zh2en":
        months = set(re.findall(r"(\d{1,2})月", source))
        src -= months
    missing = {n for n in src if n not in tgt}
    lost = {c for c in codes(source) if c not in target}
    return not missing and not lost, sorted(missing | lost)

PROMPTS = {
"en2zh": "You localize a careful Black Friday deal-evidence directory from English into natural, concise Simplified Chinese for mainland Chinese readers. Translate meaning exactly: never add, drop, soften or strengthen any condition, uncertainty, eligibility, tax or renewal term. Keep brand names, product and plan names (e.g. Creative Cloud Pro, Premium, Mail Plus), merchant codes, SKU codes, URLs, currency symbols and three-letter currency codes, and every number exactly. Dates may be written in Chinese order (2026年12月14日) but keep every digit. Glossary: Not confirmed=未确认; upfront=一次性预付; advertised equivalent / monthly equivalent=页面标示的折合月价; renewal=续费; first term=首期; eligibility=资格; storefront=站点; official source=官方来源; verified/reviewed=核验; Black Friday=黑五; Cyber Monday=网络星期一; not directly comparable=不可直接比较. Keep US/UK/EU market meanings precise. Do not translate into marketing language.",
 "zh2en": "You update the English edition of a careful Black Friday deal-evidence directory from its Chinese source, which is authoritative. Produce clear, concise, natural English with exactly the same meaning: never add, drop, soften or strengthen any condition. Keep brand, product and plan names, codes, URLs, currency symbols and codes and every number. Convert Chinese date order to English (December 14, 2026). '未确认' becomes 'Not confirmed'. Keep {placeholder} tokens unchanged.",
}

def translate_batch(client, items, direction, model):
    schema = {"type": "object", "additionalProperties": False, "required": ["items"], "properties": {"items": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["id", "text"], "properties": {"id": {"type": "integer"}, "text": {"type": "string"}}}}}}
    payload = [{"id": i, "text": t} for i, t in items]
    resp = client.chat.completions.create(
        model=model,
        messages=[{"role": "system", "content": PROMPTS[direction] + " Return JSON with one translated text for every id. Keep {placeholder} tokens unchanged."},
                  {"role": "user", "content": json.dumps(payload, ensure_ascii=False)}],
        response_format={"type": "json_schema", "json_schema": {"name": "translations", "strict": True, "schema": schema}},
        max_completion_tokens=16000,
        extra_body={"reasoning": {"effort": "low"}},
    )
    got = {x["id"]: x["text"].strip() for x in json.loads(resp.choices[0].message.content)["items"]}
    return got

def run_translation(texts, direction):
    from openai import OpenAI
    client = OpenAI()
    items = list(enumerate(texts))
    results, failed = {}, []
    batches = [items[i:i + 10] for i in range(0, len(items), 10)]
    def work(batch, model):
        try: return batch, translate_batch(client, batch, direction, model), None
        except Exception as e: return batch, {}, str(e)
    for model in (MODEL, FALLBACK):
        with concurrent.futures.ThreadPoolExecutor(6) as pool:
            outs = list(pool.map(lambda b: work(b, model), batches))
        failed = []
        for batch, got, err in outs:
            for i, text in batch:
                out = got.get(i)
                ok = bool(out) and preserved(text, out, direction)[0] and set(re.findall(r"\{[A-Za-z0-9_]+\}", text)) == set(re.findall(r"\{[A-Za-z0-9_]+\}", out))
                if ok: results[text] = out
                else: failed.append((i, text))
        if not failed: break
        batches = [failed[i:i + 4] for i in range(0, len(failed), 4)]
        print(f"{len(failed)} item(s) failed quality gate on {model}; retrying with fallback" if model == MODEL else f"{len(failed)} item(s) still failing", file=sys.stderr)
    return results, [t for _, t in failed]

def pairs():
    out = {}
    for path in UI_FILES:
        for k, v in load(path, {}).items(): out[f"{path.name}::{k}"] = v
    for k, v in load(CONTENT, {}).items(): out[f"{CONTENT.name}::{k}"] = v
    return out

def check():
    problems = []
    base = load(BASELINE, {})
    sources = catalog_sources()
    content = load(CONTENT, {})
    for s in sorted(sources - set(content)): problems.append(f"missing Chinese for catalog/server text: {s[:90]}")
    for key, pair in pairs().items():
        zh, en = (pair or {}).get("zh", ""), (pair or {}).get("en", "")
        if not zh.strip() or not en.strip(): problems.append(f"empty pair: {key}"); continue
        ok, lost = preserved(en, zh, "en2zh") if key.startswith(CONTENT.name) else (True, [])
        if not ok: problems.append(f"Chinese lost numbers/codes {lost}: {key[:100]}")
        b = base.get(key)
        if b and b["zh"] != sha(zh) and b["en"] == sha(en): problems.append(f"Chinese changed but English not synchronized: {key}")
        if not b: problems.append(f"pair not yet recorded in baseline (run --apply): {key[:100]}")
    return problems

def apply():
    content = load(CONTENT, {})
    sources = catalog_sources()
    missing = sorted(sources - set(content))
    if missing:
        done, failed = run_translation(missing, "en2zh")
        for s, zh in done.items(): content[s] = {"zh": zh, "en": s}
        if failed: print("Untranslated after fallback:\n" + "\n".join(failed), file=sys.stderr)
    content = {k: v for k, v in content.items() if k in sources}
    dump(CONTENT, content)
    base = load(BASELINE, {})
    stale = [(k, p) for k, p in pairs().items() if k in base and base[k]["zh"] != sha(p["zh"]) and base[k]["en"] == sha(p["en"])]
    unsynced = set()
    if stale:
        done, failed = run_translation([p["zh"] for _, p in stale], "zh2en")
        if failed: print("English not regenerated for:\n" + "\n".join(failed), file=sys.stderr)
        for key, p in stale:
            if p["zh"] in done:
                file, item = key.split("::", 1)
                path = I18N / file
                data = load(path, {}); data[item]["en"] = done[p["zh"]]; dump(path, data)
            else:
                unsynced.add(key)
    # A pair whose English could not be regenerated keeps its old baseline, so --check keeps failing.
    new_base = {}
    for k, p in pairs().items():
        if not (p.get("zh") and p.get("en")): continue
        new_base[k] = base[k] if k in unsynced else {"zh": sha(p["zh"]), "en": sha(p["en"])}
    dump(BASELINE, new_base)
    # Derived browser subset is written last, from the final synchronized English.
    write_server_messages(load(CONTENT, {}))

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--apply", action="store_true"); g.add_argument("--check", action="store_true")
    g.add_argument("--content-only", action="store_true", help="fill missing catalog/server Chinese without touching UI baseline")
    g.add_argument("--confirm", nargs="+", metavar="KEY", help="record that the existing English still matches the edited Chinese for these keys (file::key or key)")
    a = ap.parse_args()
    if a.confirm:
        base = load(BASELINE, {}); all_pairs = pairs()
        for wanted in a.confirm:
            matches = [k for k in all_pairs if k == wanted or k.split("::", 1)[1] == wanted]
            if not matches: print(f"unknown key: {wanted}"); sys.exit(1)
            for k in matches: base[k] = {"zh": sha(all_pairs[k]["zh"]), "en": sha(all_pairs[k]["en"])}; print(f"confirmed English for {k}: {all_pairs[k]['en']}")
        dump(BASELINE, base)
    if a.content_only:
        content = load(CONTENT, {}); sources = catalog_sources(); missing = sorted(sources - set(content))
        done, failed = run_translation(missing, "en2zh") if missing else ({}, [])
        for s, zh in done.items(): content[s] = {"zh": zh, "en": s}
        dump(CONTENT, {k: v for k, v in content.items() if k in sources})
        write_server_messages(content)
        print(f"content pairs: {len([k for k in content if k in sources])}/{len(sources)}; failed {len(failed)}")
        if failed: print("\n".join(failed)); sys.exit(1)
        sys.exit(0)
    if a.apply: apply()
    problems = check()
    if problems:
        print("\n".join(problems[:80])); print(f"{len(problems)} bilingual problem(s)"); sys.exit(1)
    print(f"bilingual check passed: {len(pairs())} zh/en pairs")
