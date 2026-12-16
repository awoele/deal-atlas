#!/usr/bin/env python3
"""Fill missing covers for every catalog offer, in parallel, saving progress as it goes.

Same rule as fetch_covers.py: only the share image the official page itself declares
(og:image / twitter:image). Pages are de-duplicated, community-check og:image URLs are reused,
and server/data/covers.json is written every few results so an interruption loses little.
Usage: python3 scripts/fill_covers.py [--workers 8]
"""
import argparse, concurrent.futures, io, json, re, sys, threading, urllib.parse
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import fetch_covers as fc  # noqa: E402

CATALOG = ROOT / "server" / "data" / "catalog.json"
OUT = ROOT / "server" / "data" / "covers.json"
KNOWN = Path("/home/ubuntu/black-friday-planning/expansion/community-covers.json")
lock = threading.Lock()

def now(): return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")

def resolve(page, known_image):
    """Return (finalPage, imageUrl, alt) for one official page."""
    if known_image:
        return page, known_image.replace("&#x26;", "&").replace("&amp;", "&"), ""
    final, image, img, alt = fc.cover_for(page)
    return final, image, alt

def process(page, known_image):
    final, image, alt = resolve(page, known_image)
    if not image.startswith("https://"): raise ValueError("cover is not HTTPS")
    _, _, data = fc.get(image, "image/avif,image/webp,image/png,image/jpeg,*/*", referer=final)
    img = Image.open(io.BytesIO(data)); img.load()
    if img.width < 300 or img.height < 150: raise ValueError(f"image too small {img.width}x{img.height}")
    if " " not in alt.strip() or len(alt.strip()) < 8: alt = ""
    p = urllib.parse.urlparse(final)
    key = re.sub(r"[^a-z0-9]+", "-", (p.netloc + p.path).lower())[:70].strip("-")
    src, w, h = fc.upload(img, key)
    return {"src": src, "width": w, "height": h, "pageUrl": final, "imageUrl": image, "alt": alt, "fetchedAt": now()}

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--workers", type=int, default=8); a = ap.parse_args()
    offers = json.loads(CATALOG.read_text())["offers"]
    data = json.loads(OUT.read_text()); covers = data.setdefault("covers", {}); failures = {}
    known = {k["offerId"]: k["ogImage"] for k in json.loads(KNOWN.read_text())} if KNOWN.exists() else {}
    todo = [o for o in offers if o["id"] not in covers]
    pages = {}
    for o in todo:
        pages.setdefault(o["sourceUrl"], {"offers": [], "known": known.get(o["id"], "")})["offers"].append(o["id"])
    print(f"{len(todo)} offers without cover across {len(pages)} official pages", flush=True)
    done = 0
    def save():
        data["covers"], data["failures"] = covers, failures
        data["note"] = "Official og:image/twitter:image covers declared by each merchant page; stored copies for display with the page link as attribution. Missing entries mean no usable declared image was retrievable."
        OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    with concurrent.futures.ThreadPoolExecutor(a.workers) as pool:
        futs = {pool.submit(process, page, info["known"]): (page, info) for page, info in pages.items()}
        for fut in concurrent.futures.as_completed(futs):
            page, info = futs[fut]
            with lock:
                try:
                    cover = fut.result()
                    for oid in info["offers"]: covers[oid] = dict(cover, fromCampaignPage=True)
                except Exception as e:
                    for oid in info["offers"]: failures[oid] = [f"{page}: {str(e)[:120]}"]
                done += 1
                if done % 10 == 0: save(); print(f"{done}/{len(pages)} pages, covers {len(covers)}", flush=True)
    save()
    print(f"done: covers {len(covers)}/{len(offers)}, failures {len(failures)}", flush=True)

if __name__ == "__main__":
    main()
