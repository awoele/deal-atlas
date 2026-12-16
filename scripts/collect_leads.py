#!/usr/bin/env python3
"""Collect public deal leads into a private editorial review queue.

Sources (public RSS feeds): Slickdeals front page (FeedBurner) and selected Reddit deal communities.
Leads are NOT published: posts are user-generated and their content belongs to those sites. An
editor (or the official-page check pipeline) must confirm each lead on the merchant's own page
before anything enters the public catalog. Output: data/leads-queue.json (not served by the app).

Usage: python3 scripts/collect_leads.py        # run once (e.g. daily)
"""
import json, re, subprocess, time, xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
QUEUE = ROOT / "data" / "leads-queue.json"
UA = "DealAtlasLeadQueue/0.1 (private editorial review; low frequency)"
FEEDS = [
    ("slickdeals-frontpage", "https://feeds.feedburner.com/SlickdealsnetFP"),
    ("reddit-buildapcsales", "https://www.reddit.com/r/buildapcsales/new/.rss"),
    ("reddit-apphookup", "https://www.reddit.com/r/AppHookup/new/.rss"),
    ("reddit-macapps", "https://www.reddit.com/r/macapps/new/.rss"),
]
NS = {"a": "http://www.w3.org/2005/Atom"}
STORE = re.compile(r"\b(?:at|@)\s+([A-Z][\w&.' -]{1,30})(?:\s*[+(]|$)")
KNOWN = re.compile(r"\b(Amazon|Walmart|Best Buy|Target|Costco|Newegg|B&H|Micro Center|Dell|Lenovo|HP|Samsung|Apple|Home Depot|Lowe's|Kohl's|Macy's|eBay|Steam|Woot|Adorama)\b")
PRICE = re.compile(r"[$€£]\s?\d[\d,]*(?:\.\d\d)?")

def fetch(url):
    out = subprocess.run(["curl", "-sL", "--max-time", "30", "-A", UA, url], capture_output=True, timeout=45)
    return out.stdout

def parse(source, body):
    root = ET.fromstring(body)
    rows = []
    for it in root.findall(".//item") or root.findall("a:entry", NS):
        title = (it.findtext("title") or it.findtext("a:title", namespaces=NS) or "").strip()
        link = it.findtext("link") or ""
        if not link:
            el = it.find("a:link", NS); link = el.get("href") if el is not None else ""
        when = it.findtext("pubDate") or it.findtext("a:updated", namespaces=NS) or ""
        store = STORE.search(title) or KNOWN.search(title)
        rows.append({"source": source, "title": title[:300], "postUrl": link.strip(), "postedAt": when.strip(),
                     "storeHint": store.group(1).strip() if store else "", "priceHint": (PRICE.findall(title) or [""])[0],
                     "status": "needs_official_check"})
    return rows

def main():
    QUEUE.parent.mkdir(exist_ok=True)
    queue = json.loads(QUEUE.read_text()) if QUEUE.exists() else {"leads": []}
    seen = {l["postUrl"] for l in queue["leads"]}
    added, report = 0, []
    for source, url in FEEDS:
        try:
            rows = parse(source, fetch(url))
            new = [r for r in rows if r["postUrl"] and r["postUrl"] not in seen]
            for r in new: r["collectedAt"] = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
            queue["leads"].extend(new); seen |= {r["postUrl"] for r in new}; added += len(new)
            report.append(f"{source}: {len(rows)} read, {len(new)} new")
        except Exception as e:
            report.append(f"{source}: unavailable ({str(e)[:80]})")
        time.sleep(3)
    queue["leads"] = queue["leads"][-3000:]
    queue["updatedAt"] = datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")
    QUEUE.write_text(json.dumps(queue, ensure_ascii=False, indent=1) + "\n")
    print("\n".join(report)); print(f"queue: {len(queue['leads'])} leads ({added} new)")

if __name__ == "__main__":
    main()
