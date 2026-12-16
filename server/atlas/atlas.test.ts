import { describe, expect, it } from "vitest";
import {
  cleanWebUrl,
  detectProvider,
  ownerHash,
  trackCreateSchema,
} from "./validation";
import { effectiveStatus } from "../../shared/atlas";
import { renderAtlasHtml } from "./seo";

const now = new Date("2026-11-16T12:00:00Z");
const base = {
  year: 2026,
  status: "live" as const,
  startDate: null,
  endDate: null,
  datePrecision: "unknown",
};
describe("source and workspace safety", () => {
  it("removes only tracking noise, preserving actual market and variant fields", () => {
    expect(
      cleanWebUrl(
        "https://shop.example.com/products/tool?variant=42&utm_source=test&currency=EUR#details"
      )
    ).toBe("https://shop.example.com/products/tool?variant=42&currency=EUR");
  });
  it("rejects private addresses, unsafe schemes, credentials and ports", () => {
    for (const url of [
      "javascript:alert(1)",
      "http://example.com",
      "https://127.0.0.1/a",
      "https://[::1]/",
      "https://localhost/a",
      "https://machine.local/a",
      "https://user:pass@example.com/a",
      "https://example.com:8443/a",
    ])
      expect(() => cleanWebUrl(url)).toThrow();
  });
  it("does not misclassify a deceptive amazon hostname", () => {
    expect(detectProvider("https://www.amazon.co.uk/dp/ABC")).toBe("amazon");
    expect(detectProvider("https://amazon.com.evil.example/item")).toBe(
      "other"
    );
    expect(detectProvider("https://shop.myshopify.com/products/a")).toBe(
      "shopify"
    );
  });
  it("hashes a valid browser capability but never accepts a fixed short identifier", () => {
    expect(ownerHash("a".repeat(64))).toHaveLength(64);
    expect(ownerHash("a".repeat(64))).not.toBe("a".repeat(64));
    expect(() => ownerHash("visitor")).toThrow();
    expect(ownerHash("a".repeat(64))).not.toBe(ownerHash("b".repeat(64)));
  });
  it("rejects negative and non-finite targets", () => {
    expect(
      trackCreateSchema.safeParse({
        url: "https://example.com",
        targetPrice: -5,
      }).success
    ).toBe(false);
    expect(
      trackCreateSchema.safeParse({
        url: "https://example.com",
        targetPrice: Infinity,
      }).success
    ).toBe(false);
  });
});
describe("honest date and page states", () => {
  it("does not invent a deadline when none is known", () =>
    expect(effectiveStatus(base, now)).toBe("live"));
  it("never presents an old annual offer as current", () =>
    expect(effectiveStatus({ ...base, year: 2025 }, now)).toBe("expired"));
  it("honors a precise expired instant", () =>
    expect(
      effectiveStatus(
        { ...base, endDate: "2026-11-15T22:00:00Z", datePrecision: "instant" },
        now
      )
    ).toBe("expired"));
  it("does not guess a merchant midnight for a date-only end", () =>
    expect(
      effectiveStatus(
        { ...base, endDate: "2026-11-16", datePrecision: "date" },
        now
      )
    ).toBe("live"));
  it("renders meaningful public HTML and a distinct title", () => {
    const html = renderAtlasHtml(
      '<html><head><title>App</title></head><body><div id="root"></div></body></html>',
      "/regions"
    );
    expect(html.status).toBe(200);
    expect(html.html).toContain("Compare software prices across US, UK and EU");
    expect(html.html).toContain("Tax and eligibility differences");
    expect(html.html.match(/<title>/g)).toHaveLength(1);
  });
  it("returns a real noindex 404 for an unknown offer", () => {
    const result = renderAtlasHtml(
      '<head></head><div id="root"></div>',
      "/deals/not-a-real-offer"
    );
    expect(result.status).toBe(404);
    expect(result.html).toContain("noindex,nofollow");
  });
  it("does not render any private workspace records in initial HTML", () => {
    const result = renderAtlasHtml(
      '<head></head><div id="root"></div>',
      "/watchlist"
    );
    expect(result.html).toContain("noindex,nofollow");
    expect(result.html).not.toContain("ownerHash");
  });
});
