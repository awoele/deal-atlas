import raw from "../data/catalog.json";
import coverData from "../data/covers.json";
import { effectiveStatus, type Catalog, type Offer } from "../../shared/atlas";
import { type Locale } from "../../shared/i18n";
import { contentMessages } from "../../shared/i18n/content";

export function asLocale(value: unknown): Locale {
  return value === "en" ? "en" : "zh";
}
const text = (locale: Locale, value: string | null | undefined) =>
  typeof value === "string"
    ? (contentMessages[value]?.[locale] ?? value)
    : value;

function localizeOffer(offer: Offer, locale: Locale): Offer {
  const l = (v: string) => text(locale, v) as string;
  const localized: Offer = {
    ...offer,
    title: l(offer.title),
    description: l(offer.description),
    tagline: l(offer.tagline),
    discountLabel: l(offer.discountLabel),
    priceLabel: l(offer.priceLabel),
    billing: l(offer.billing),
    term: l(offer.term),
    renewal: l(offer.renewal),
    verificationNotes: l(offer.verificationNotes),
    datePrecision:
      offer.datePrecision === "instant"
        ? offer.datePrecision
        : l(offer.datePrecision),
    endDateLabel: offer.endDateLabel
      ? l(offer.endDateLabel)
      : offer.endDateLabel,
    normalizationNotes: offer.normalizationNotes
      ? l(offer.normalizationNotes)
      : offer.normalizationNotes,
    tags: offer.tags.map(l),
    limitations: offer.limitations.map(l),
    // Region and category values stay canonical for filtering; the UI translates their labels.
    regions: offer.regions,
    history: offer.history.map(h => ({
      ...h,
      title: l(h.title),
      discountLabel: l(h.discountLabel),
      priceLabel: l(h.priceLabel),
      billing: l(h.billing),
      conditions: l(h.conditions),
      comparabilityNote: l(h.comparabilityNote),
    })),
    regionalPrices: offer.regionalPrices.map(r => ({
      ...r,
      priceLabel: l(r.priceLabel),
      plan: l(r.plan),
      billing: l(r.billing),
      tax: l(r.tax),
      eligibility: l(r.eligibility),
      comparabilityNote: l(r.comparabilityNote),
      normalizationNotes: r.normalizationNotes
        ? l(r.normalizationNotes)
        : r.normalizationNotes,
    })),
  };
  // Keyword search works in both languages regardless of the current edition.
  localized.searchText = [offer, localizeOffer.zh(offer)]
    .flatMap(o => [
      o.brand,
      o.title,
      o.tagline,
      o.description,
      o.discountLabel,
      o.code,
      o.category,
      ...o.tags,
      ...o.regions,
    ])
    .filter(Boolean)
    .join(" ");
  return localized;
}
localizeOffer.zh = (offer: Offer) => ({
  ...offer,
  title: text("zh", offer.title) as string,
  tagline: text("zh", offer.tagline) as string,
  description: text("zh", offer.description) as string,
  discountLabel: text("zh", offer.discountLabel) as string,
  category: offer.category,
  tags: offer.tags.map(t => text("zh", t) as string),
  regions: offer.regions.map(r => text("zh", r) as string),
});

const covers =
  (coverData as { covers: Record<string, Offer["cover"]> }).covers || {};

function canonicalCatalog(): Catalog {
  const data = raw as unknown as Catalog;
  return {
    ...data,
    offers: data.offers.map(o => ({
      ...o,
      status: effectiveStatus(o),
      ...(covers[o.id] ? { cover: covers[o.id] } : {}),
    })),
  };
}
export function getCatalog(locale?: Locale): Catalog {
  const data = canonicalCatalog();
  if (!locale) return data;
  return {
    ...data,
    offers: data.offers.map(o => localizeOffer(o, locale)),
    notices: data.notices.map(n => text(locale, n) as string),
    changes: (data.changes || []).map(c => ({
      ...c,
      fields: c.fields.map(f => ({
        ...f,
        oldValue: text(locale, f.oldValue) as string,
        newValue: text(locale, f.newValue) as string,
      })),
    })),
  };
}
/** Canonical (source-language) offer for persistence and fingerprints. */
export function findOffer(id: string): Offer | undefined {
  return canonicalCatalog().offers.find(o => o.id === id);
}
export function findLocalizedOffer(
  id: string,
  locale: Locale
): Offer | undefined {
  const offer = findOffer(id);
  return offer ? localizeOffer(offer, locale) : undefined;
}
