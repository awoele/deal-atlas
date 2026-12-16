import { describe, expect, it } from "vitest";
import { getCatalog } from "./catalog";
import { renderAtlasHtml } from "./seo";
import { filterOffers } from "../../shared/catalog-query";
import { assessTarget } from "../../shared/target-assessment";
import type { Track } from "../../shared/atlas";

const now = new Date("2026-11-16T06:00:00Z");
const catalog = getCatalog();
const offer = catalog.offers.find(
  o => o.id === "proton-2026-mail-plus-annual"
)!;
function fixture(patch: Partial<Track> = {}): Track {
  return {
    id: "unit-fixture",
    offerId: offer.id,
    url: offer.sourceUrl,
    label: "Unit fixture",
    targetPrice: offer.price,
    currency: "USD",
    provider: "catalog",
    mode: "catalog",
    status: "catalog_following",
    reason: "",
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    lastCheckedAt: null,
    lastAttemptAt: null,
    observations: [],
    currentOffer: offer,
    ...patch,
  };
}
describe("usable target-price outcomes", () => {
  it("shows met for the same payable amount and billing basis", () =>
    expect(assessTarget(fixture(), now).state).toBe("met"));
  it("shows above for a lower numeric target", () =>
    expect(assessTarget(fixture({ targetPrice: 1 }), now).state).toBe("above"));
  it("keeps an unset target distinct from zero", () =>
    expect(assessTarget(fixture({ targetPrice: null }), now).state).toBe(
      "unset"
    ));
  it("does not treat a null price as zero", () =>
    expect(
      assessTarget(fixture({ currentOffer: { ...offer, price: null } }), now)
        .state
    ).toBe("unavailable"));
  it("does not compare unlike currencies through an implied FX rate", () => {
    const result = assessTarget(fixture({ currency: "EUR" }), now);
    expect(result.state).toBe("unavailable");
    expect(result.explanation).toContain("No FX conversion");
  });
  it("does not treat a trial's zero due today as an ongoing purchase price", () => {
    const trial = catalog.offers.find(
      o => o.priceBasis === "due-today-trial-only"
    )!;
    expect(assessTarget(fixture({ currentOffer: trial }), now).state).toBe(
      "unavailable"
    );
  });
  it("does not claim a confirmed result for expired or unresolved offers", () => {
    expect(
      assessTarget(
        fixture({ currentOffer: { ...offer, status: "unconfirmed" } }),
        now
      ).state
    ).toBe("unavailable");
    expect(
      assessTarget(fixture({ currentOffer: { ...offer, year: 2025 } }), now)
        .state
    ).toBe("unavailable");
  });
  it("allows a clearly labelled comparison of a user's manual observation", () => {
    const result = assessTarget(
      fixture({
        mode: "manual",
        provider: "other",
        currentOffer: undefined,
        targetPrice: 25,
        observations: [
          {
            id: "test-note",
            type: "manual",
            amount: 24.99,
            currency: "USD",
            priceLabel: "USD 24.99",
            note: "User note",
            sourceUrl: "https://example.com/product",
            observedAt: now.toISOString(),
          },
        ],
      }),
      now
    );
    expect(result.state).toBe("met");
    expect(result.source).toBe("manual");
    expect(result.explanation).toContain("user-reported");
  });
});
describe("shareable filters before JavaScript", () => {
  const queries = [
    "status=unconfirmed",
    "q=Adobe&region=US&status=unconfirmed",
    "category=Developer&expiry=known&status=live",
    "year=2025&status=all",
    "q=BF2026NEW&status=all",
    "source=proton.me&status=all",
  ];
  for (const query of queries)
    it(`matches the browser's pure filter for ${query}`, () => {
      const expected = filterOffers(catalog.offers, new URLSearchParams(query))
        .map(o => o.id)
        .sort();
      const rendered = renderAtlasHtml(
        '<head></head><div id="root"></div>',
        `/deals?${query}`
      );
      const actual = Array.from(
        rendered.html.matchAll(/data-offer-id="([^"]+)"/g),
        m => m[1]
      ).sort();
      expect(actual).toEqual(expected);
    });
  it("recognizes a US storefront's full regional wording", () => {
    const result = filterOffers(
      catalog.offers,
      new URLSearchParams("region=US&status=all")
    );
    expect(result.some(o => o.id === "hostinger-premium-bf-2026")).toBe(true);
  });
});
