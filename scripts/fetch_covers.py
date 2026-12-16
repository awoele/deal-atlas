#!/usr/bin/env python3
"""Fetch official share covers (og:image / twitter:image) for catalog offers.

Only images declared by the merchant's own official page are used. Each cover keeps the page it
came from and the fetch time; nothing is generated or substituted when a page declares no image or
blocks automated requests. Output: server/data/covers.json (paths are uploaded to project storage).
"""
import io, json, re, subprocess, sys, urllib.request, urllib.parse
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "server" / "data" / "catalog.json"
OUT = ROOT / "server" / "data" / "covers.json"
WORK = Path("/tmp/dealatlas-covers"); WORK.mkdir(exist_ok=True)
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"

class Meta(HTMLParser):
    def __init__(self):
        super().__init__(); self.found = {}
    def handle_starttag(self, tag, attrs):
        if tag != "meta": return
        a = {k.lower(): (v or "") for k, v in attrs}
        key = (a.get("property") or a.get("name") or "").lower()
        if key in ("og:image", "og:image:secure_url", "twitter:image", "twitter:image:src", "og:image:alt", "twitter:image:alt") and a.get("content"):
            self.found.setdefault(key, a["content"].strip())

def get(url, accept="text/html,application/xhtml+xml", force_curl=False, referer=None):
    headers = {"User-Agent": UA, "Accept": accept, "Accept-Language": "en-US,en;q=0.9"}
    if referer: headers["Referer"] = referer
    req = urllib.request.Request(url, headers=headers)
    try:
        if force_curl: raise RuntimeError("curl requested")
        with urllib.request.urlopen(req, timeout=25) as r:
            return r.geturl(), r.headers.get("Content-Type", ""), r.read(12_000_000)
    except Exception as first:
        # Some official sites reject Python's TLS/client fingerprint but serve the same public page to curl.
        extra = ["-e", referer] if referer else []
        out = subprocess.run(["curl", "-sL", "--compressed", "--max-time", "30", "-A", UA, "-H", f"Accept: {accept}", *extra,
                              "-H", "Accept-Language: en-US,en;q=0.9", "-o", "-", "-w", "\n%{http_code} %{content_type} %{url_effective}", url],
                             capture_output=True, timeout=45)
        body, _, meta = out.stdout.rpartition(b"\n")
        code, _, rest = meta.decode(errors="ignore").partition(" ")
        ctype, _, final = rest.rpartition(" ")
        if code != "200" or not body: raise first
        return final or url, ctype, body

def cover_for(page):
    image = None
    for force in (False, True):
        final, ctype, body = get(page, force_curl=force)
        if "html" not in ctype: raise ValueError(f"not HTML ({ctype})")
        parser = Meta(); parser.feed(body.decode("utf-8", "ignore"))
        image = next((parser.found.get(k) for k in ("og:image:secure_url", "og:image", "twitter:image", "twitter:image:src") if parser.found.get(k)), None)
        if image: break
    if not image: raise ValueError("page declares no og:image/twitter:image")
    image = image.replace("&#x26;", "&").replace("&amp;", "&")
    image = urllib.parse.urljoin(final, image)
    if not image.startswith("https://"): raise ValueError("cover is not HTTPS")
    _, itype, data = get(image, "image/avif,image/webp,image/png,image/jpeg,*/*")
    img = Image.open(io.BytesIO(data)); img.load()
    if img.width < 300 or img.height < 150: raise ValueError(f"image too small {img.width}x{img.height}")
    alt = parser.found.get("og:image:alt") or parser.found.get("twitter:image:alt") or ""
    if " " not in alt.strip() or len(alt.strip()) < 8: alt = ""  # slugs like "bf" are not useful alt text
    return final, image, img, alt

def upload(img, name):
    img = img.convert("RGB") if img.mode not in ("RGB", "RGBA") else img
    if img.width > 1200: img = img.resize((1200, round(img.height * 1200 / img.width)), Image.LANCZOS)
    path = WORK / f"{name}.webp"; img.save(path, "WEBP", quality=82, method=6)
    # --webdev uploads must run inside the project directory to resolve the project's storage.
    out = subprocess.run(["manus-upload-file", "--webdev", str(path)], capture_output=True, text=True, timeout=180, cwd=str(ROOT))
    m = re.search(r"(/manus-storage/\S+)", out.stdout + out.stderr)
    if not m: raise RuntimeError("upload failed: " + (out.stdout + out.stderr)[-300:])
    return m.group(1), img.width, img.height

def main():
    catalog = json.loads(CATALOG.read_text())
    previous = json.loads(OUT.read_text()) if OUT.exists() else {"covers": {}, "failures": {}}
    covers, failures, cache = {}, {}, {}
    only = set(sys.argv[1:])
    for offer in catalog["offers"]:
        if only and offer["id"] not in only and offer["brandId"] not in only:
            if offer["id"] in previous["covers"]: covers[offer["id"]] = previous["covers"][offer["id"]]
            continue
        candidates = [offer["sourceUrl"]] + ([offer["website"]] if offer.get("website") and offer["website"] != offer["sourceUrl"] else [])
        home = "{0.scheme}://{0.netloc}/".format(urllib.parse.urlparse(offer["website"] or offer["sourceUrl"]))
        if home not in candidates: candidates.append(home)
        errors = []
        for page in candidates:
            try:
                if page not in cache:
                    final, image, img, alt = cover_for(page)
                    key = re.sub(r"[^a-z0-9]+", "-", urllib.parse.urlparse(final).netloc + urllib.parse.urlparse(final).path.lower())[:70].strip("-")
                    src, w, h = upload(img, key)
                    cache[page] = {"src": src, "width": w, "height": h, "pageUrl": final, "imageUrl": image, "alt": alt,
                                   "fetchedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
                                   "fromCampaignPage": page == offer["sourceUrl"]}
                covers[offer["id"]] = dict(cache[page], fromCampaignPage=page == offer["sourceUrl"])
                break
            except Exception as e:
                errors.append(f"{page}: {e}")
        if offer["id"] not in covers: failures[offer["id"]] = errors
        print(("OK  " if offer["id"] in covers else "MISS") + f" {offer['id']} " + (covers.get(offer["id"], {}).get("pageUrl") or "; ".join(errors))[:200], flush=True)
    OUT.write_text(json.dumps({"note": "Official og:image/twitter:image covers declared by each merchant page; stored copies for display with the page link as attribution. Missing entries mean no usable declared image was retrievable.", "covers": covers, "failures": failures}, ensure_ascii=False, indent=2) + "\n")
    print(f"covers {len(covers)}/{len(catalog['offers'])}")

if __name__ == "__main__":
    main()
