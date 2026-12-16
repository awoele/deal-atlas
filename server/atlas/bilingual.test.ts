import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { getCatalog } from "./catalog";
import { renderAtlasHtml } from "./seo";
import { filterOffers } from "../../shared/catalog-query";
import { localePath, splitLocalePath } from "../../shared/i18n";

const zh = getCatalog("zh");
const en = getCatalog("en");
const facts = (c: typeof zh) =>
  c.offers.map(o => ({
    id: o.id,
    price: o.price,
    currency: o.currency,
    year: o.year,
    status: o.status,
    kind: o.kind,
    category: o.category,
    regions: o.regions,
    code: o.code,
    sourceUrl: o.sourceUrl,
    termsUrl: o.termsUrl,
    startDate: o.startDate,
    endDate: o.endDate,
    verifiedAt: o.verifiedAt,
    cover: o.cover?.src ?? null,
    history: o.history.map(h => [
      h.year,
      h.price,
      h.currency,
      h.comparable,
      h.sourceUrl,
      h.verifiedAt,
    ]),
    regional: o.regionalPrices.map(r => [
      r.region,
      r.price,
      r.currency,
      r.sourceUrl,
      r.verifiedAt,
    ]),
  }));

describe("one site, two synchronized editions", () => {
  it("keeps every price, currency, date, source and comparability fact identical across languages", () => {
    expect(facts(zh)).toEqual(facts(en));
  });
  it("actually shows Chinese copy in the Chinese edition", () => {
    const hostinger = zh.offers.find(
      o => o.id === "hostinger-premium-bf-2026"
    )!;
    expect(hostinger.priceLabel).toMatch(/[\u4e00-\u9fff]/);
    expect(hostinger.priceLabel).toContain("95.52");
  });
  it("finds the same offer with Chinese or English keywords in either edition", () => {
    for (const q of ["主机", "hosting"]) {
      for (const catalog of [zh, en]) {
        const ids = filterOffers(
          catalog.offers,
          new URLSearchParams(`q=${encodeURIComponent(q)}&status=all`)
        ).map(o => o.id);
        expect(ids).toContain("hostinger-premium-bf-2026");
      }
    }
  });
  it("routes /zh and /en to the same page while preserving the path", () => {
    expect(splitLocalePath("/zh/regions")).toEqual({
      locale: "zh",
      path: "/regions",
      explicit: true,
    });
    expect(localePath("en", "/zh/deals/x?view=list")).toBe(
      "/en/deals/x?view=list"
    );
    const zhHtml = renderAtlasHtml(
      '<html lang="en"><head></head><div id="root"></div>',
      "/zh/compare"
    ).html;
    const enHtml = renderAtlasHtml(
      '<html lang="en"><head></head><div id="root"></div>',
      "/en/compare"
    ).html;
    expect(zhHtml).toContain('<html lang="zh-CN"');
    expect(zhHtml).toContain("历年对照");
    expect(enHtml).toContain('<html lang="en"');
    expect(enHtml).toContain("Compare Black Friday offers across the years");
  });
  it("returns a real 404 in each language", () => {
    expect(
      renderAtlasHtml('<head></head><div id="root"></div>', "/zh/deals/missing")
        .status
    ).toBe(404);
    expect(
      renderAtlasHtml('<head></head><div id="root"></div>', "/en/deals/missing")
        .status
    ).toBe(404);
  });
  it("has no missing, unsynchronized or number-losing translation pairs", () => {
    const result = spawnSync("python3", ["scripts/i18n_sync.py", "--check"], {
      encoding: "utf8",
    });
    expect(result.stdout + result.stderr).toContain("bilingual check passed");
  });
});
