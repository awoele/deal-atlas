#!/usr/bin/env python3
"""Upload official share images already found while checking community leads.

Reuses scripts/fetch_covers.py helpers (download, size check, WebP, project storage upload) and
merges results into server/data/covers.json without touching existing entries.
"""
import concurrent.futures, io, json, re, sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse
from PIL import Image

PROJECT = Path("/home/ubuntu/dealatlas")
sys.path.insert(0, str(PROJECT / "scripts"))
import fetch_covers as fc  # noqa: E402

LEADS = Path(__file__).resolve().parent / "community-covers.json"
OUT = PROJECT / "server" / "data" / "covers.json"

def one(item):
    try:
        url = item["ogImage"].replace("&#x26;", "&").replace("&amp;", "&")
        if not url.startswith("https://"): return item["offerId"], None, "not https"
        _, _, data = fc.get(url, "image/avif,image/webp,image/png,image/jpeg,*/*")
        img = Image.open(io.BytesIO(data)); img.load()
        if img.width < 300 or img.height < 150: return item["offerId"], None, f"too small {img.width}x{img.height}"
        key = re.sub(r"[^a-z0-9]+", "-", urlparse(item["page"]).netloc + urlparse(item["page"]).path.lower())[:70].strip("-") or item["offerId"]
        src, w, h = fc.upload(img, key)
        return item["offerId"], {"src": src, "width": w, "height": h, "pageUrl": item["page"], "imageUrl": url, "alt": "",
                                 "fetchedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
                                 "fromCampaignPage": True}, ""
    except Exception as e:
        return item["offerId"], None, str(e)[:120]

def main():
    items = json.loads(LEADS.read_text())
    data = json.loads(OUT.read_text())
    todo = [i for i in items if i["offerId"] not in data["covers"]]
    ok = fail = 0
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        for oid, cover, err in pool.map(one, todo):
            if cover: data["covers"][oid] = cover; ok += 1
            else: data.setdefault("failures", {})[oid] = [err]; fail += 1
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    print(f"community covers uploaded {ok}, failed {fail}, total covers {len(data['covers'])}")

if __name__ == "__main__":
    main()
