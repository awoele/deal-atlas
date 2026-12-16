#!/usr/bin/env python3
"""Merge verified sources into one importer input (English canonical text).

1. Existing deeply verified brands (site-data/verified-brands.json).
2. Merchant/software official-page checks (merchants.json, one research agent per merchant).
3. Community leads from mRs-/Black-Friday-Deals (MIT), each opened on its official page
   (verified-community.json). Only verbatim-matched official evidence marks an entry live.
"""
import hashlib, json, re
from pathlib import Path
from urllib.parse import urlparse

HERE = Path(__file__).resolve().parent
EXISTING = HERE.parent / "site-data" / "verified-brands.json"
OUT = HERE / "verified-brands-merged.json"
TODAY = "2026-11-16"

CATEGORY = {
    "development-software": "Developer", "ai-tools": "AI & Creative", "video-software": "AI & Creative",
    "graphic-software": "AI & Creative", "creative-content": "AI & Creative", "security-software": "Security",
    "utility-software": "Productivity", "productivity-software": "Productivity", "bundles": "Productivity",
    "marketing-software": "Business & Marketing", "seo": "Business & Marketing", "business-software": "Business & Marketing",
    "social": "Business & Marketing", "finance": "Business & Marketing", "courses-and-videos": "Learning",
    "reference-education": "Learning", "books": "Learning", "health-fitness-software": "Lifestyle", "lifestyle": "Lifestyle",
    "navigation": "Lifestyle", "games": "Gaming", "home-automation": "Lifestyle",
}
PALETTE = ["#1f6f5c", "#2d5b8a", "#8a4b2d", "#5b3f8a", "#a0453a", "#2f7a8a", "#7a6a1f", "#3f6b2d", "#8a2d5b", "#4a5560"]
def color(key): return PALETTE[int(hashlib.sha1(key.encode()).hexdigest(), 16) % len(PALETTE)]
def slug(s): return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s.lower())).strip("-")
def domain(u): return re.sub(r"^www\.", "", urlparse(u).netloc.lower())
def iso_date(v):
    v = str(v or "").strip()[:10]
    return v if re.fullmatch(r"2026-\d\d-\d\d", v) else None
def norm(s): return re.sub(r"\s+", " ", str(s or "")).strip()

COMMUNITY_LIMITS = [
    "Lead from the community-maintained mRs-/Black-Friday-Deals list (MIT licence). Deals there are submitted by makers and contributors and are not tested at checkout.",
    "Deal Atlas only checked the readable text of the official page. Prices, taxes, regional availability and renewal terms can differ at checkout.",
]
UNCONFIRMED_NOTE = {
    "different_offer": "The official page showed a different offer from the community listing when checked; the listed terms are not confirmed.",
    "not_shown": "The readable official page text did not show this offer when checked; it may only appear at checkout, in-app or later.",
    "unreadable": "The official page could not be read automatically when checked (script-rendered or blocked); the offer is not confirmed.",
}

def community_brands(existing_domains, used_ids):
    data = json.loads((HERE / "verified-community.json").read_text())
    brands = []
    for e in data["entries"]:
        L, verdict = e["listing"], e["verdict"]
        dom = domain(e["officialUrl"])
        if dom in existing_domains and dom not in ("apps.apple.com", "apple.co"):
            continue  # already covered by a deeper official check
        bid = slug(e["slug"])
        if bid in used_ids: bid = "app-" + bid
        oid = f"{bid}-bf-2026"
        used_ids.add(bid)
        start, end = iso_date(L.get("starts")), iso_date(L.get("ends"))
        confirmed = verdict == "confirmed"
        status = ("upcoming" if start and start > TODAY else "live") if confirmed else "unconfirmed"
        price = e["price"] if confirmed else None
        quote = norm(e["evidenceQuote"])
        if confirmed:
            notes = f'Official page check on {TODAY}: the page shows this offer — "{quote}". Community-listed dates and code come from the mRs- list. No purchase was made.'
        elif verdict == "different_offer":
            notes = f'Official page check on {TODAY} found a different offer — "{quote}". Treat the community-listed terms as unconfirmed.'
        else:
            notes = f"Official page check on {TODAY}: {UNCONFIRMED_NOTE[verdict]}"
        terms = norm(L.get("terms"))
        offer = {
            "id": oid, "title": f"{norm(L['name'])}: {norm(L['discount'])}", "description": norm(L.get("description")) or norm(L["name"]),
            "kind": "black-friday", "status": status, "discountLabel": norm(L["discount"]),
            "priceLabel": f"{norm(e['priceText'])} (as shown on the official page)" if price is not None else "Price not stated — check the official page",
            "price": price, "currency": e["currency"] if price is not None else None,
            "billing": norm(e["billing"]) if confirmed and e["billing"] else "Not confirmed",
            "term": f"Community-listed terms: {terms}" if terms else "Not confirmed", "renewal": "Not confirmed",
            "regions": ["Worldwide online (eligibility not confirmed)"], "code": norm(L.get("code")) or None,
            "sourceUrl": e["officialUrl"], "termsUrl": None, "startDate": start, "endDate": end,
            "datePrecision": "date" if (start or end) else "Not confirmed", "verificationNotes": notes,
            "verifiedAt": e["checkedAt"], "year": 2026,
            "priceBasis": "community-listed" if price is None else "as-shown-official-page",
            "tags": ["Community lead", "Official page confirmed" if confirmed else "Not yet confirmed", "Promo code" if L.get("code") else "No code listed"],
        }
        if not confirmed: offer["normalizationNotes"] = UNCONFIRMED_NOTE[verdict]
        brands.append({"id": bid, "brand": norm(L["name"]), "category": CATEGORY.get(e["category"], "Productivity"), "color": color(bid),
                       "website": f"{urlparse(e['officialUrl']).scheme}://{urlparse(e['officialUrl']).netloc}/", "tagline": norm(L.get("description")),
                       "history": [], "regionalPrices": [], "limitations": COMMUNITY_LIMITS, "offers": [offer], "_ogImage": e.get("ogImage", ""), "_page": e["finalUrl"]})
    return brands

OFFICIAL_ALIASES = {"macpaw": ["setapp.com", "cleanmymac.com"]}

def merchant_brands(used_ids):
    data = json.loads((HERE / "merchants.json").read_text())
    brands, dropped = [], []
    for m in data["merchants"]:
        site = domain(m["website"]).split("/")[0]
        root = ".".join(site.split(".")[-2:]) if not site.endswith((".co.uk",)) else ".".join(site.split(".")[-3:])
        offers = []
        for o in m["offers"]:
            official = {root, *OFFICIAL_ALIASES.get(m["brandId"], [])}
            if not o["sourceUrl"].startswith("https://") or not any(r in domain(o["sourceUrl"]) for r in official):
                dropped.append((o["id"], o["sourceUrl"])); continue
            o = dict(o)
            q = norm(o.pop("evidenceQuote", ""))
            if q: o["verificationNotes"] = norm(o["verificationNotes"]) + f' Official page text: "{q}".'
            o["year"] = 2026
            o["priceBasis"] = "per-item-event-no-single-price" if o["price"] is None else ("initial-term-total" if m["brandId"] in ("surfshark", "expressvpn", "babbel") else "one-time-purchase")
            for k in ("startDate", "endDate"): o[k] = iso_date(o[k])
            if o["status"] == "unconfirmed" and not o.get("normalizationNotes"):
                o["normalizationNotes"] = "The official pages checked did not yet show a confirmed 2026 Black Friday offer with prices."
            offers.append(o)
        if not offers: continue
        used_ids.add(m["brandId"])
        brands.append({"id": m["brandId"], "brand": m["brand"], "category": m["category"], "color": color(m["brandId"]), "website": m["website"],
                       "tagline": m["tagline"], "history": [], "regionalPrices": [],
                       "limitations": ["Prices were read on the merchant's official pages on 16 November 2026, not at checkout. Stock, membership, shipping and taxes can change the final price.",
                                       ("Blocker noted during the check: " + norm(m["blocker"])) if m["blocker"] else "Item-level sale dates are often not published; offers can end without notice."],
                       "offers": offers})
    return brands, dropped

def main():
    existing = json.loads(EXISTING.read_text())
    used = {b["id"] for b in existing["brands"]}
    existing_domains = {domain(o["sourceUrl"]) for b in existing["brands"] for o in b["offers"]} | {domain(b["website"]) for b in existing["brands"]}
    merchants, dropped = merchant_brands(used)
    existing_domains |= {domain(b["website"]) for b in merchants}
    community = community_brands(existing_domains, used)
    covers = [{"offerId": b["offers"][0]["id"], "ogImage": b.pop("_ogImage"), "page": b.pop("_page")} for b in community]
    (HERE / "community-covers.json").write_text(json.dumps([c for c in covers if c["ogImage"]], indent=1))
    merged = {"checkedDate": TODAY, "brands": existing["brands"] + merchants + community}
    OUT.write_text(json.dumps(merged, ensure_ascii=False, indent=2) + "\n")
    offers = [o for b in merged["brands"] for o in b["offers"]]
    from collections import Counter
    print("brands", len(merged["brands"]), "offers", len(offers), Counter(o["status"] for o in offers))
    print("dropped (non-official source)", dropped)

if __name__ == "__main__":
    main()
