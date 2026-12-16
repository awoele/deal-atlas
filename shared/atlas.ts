export type OfferStatus = "live" | "upcoming" | "unconfirmed" | "expired";
export type OfferKind = "black-friday" | "promotion" | "event" | "watch";

export interface HistoricalOffer {
  year: number;
  title: string;
  discountLabel: string;
  priceLabel: string;
  price: number | null;
  currency: string | null;
  billing: string;
  conditions: string;
  sourceUrl: string;
  verifiedAt: string;
  comparable: boolean;
  comparabilityNote: string;
}
export interface RegionalPrice {
  region: string;
  currency: string;
  price: number | null;
  priceLabel: string;
  plan: string;
  billing: string;
  tax: string;
  eligibility: string;
  sourceUrl: string;
  verifiedAt: string;
  comparabilityNote: string;
  status?: string;
  normalizationNotes?: string;
  priceBasis?: string;
}
export interface Offer {
  id: string;
  brandId: string;
  brand: string;
  category: string;
  color: string;
  website: string;
  tagline: string;
  title: string;
  description: string;
  year: number;
  kind: OfferKind;
  status: OfferStatus;
  discountLabel: string;
  priceLabel: string;
  price: number | null;
  currency: string | null;
  billing: string;
  term: string;
  renewal: string;
  regions: string[];
  code: string | null;
  sourceUrl: string;
  termsUrl: string | null;
  verifiedAt: string;
  verificationNotes: string;
  startDate: string | null;
  endDate: string | null;
  datePrecision: string;
  endDateLabel?: string;
  normalizationNotes?: string;
  priceBasis?: string;
  tags: string[];
  /** Both language editions; used only for keyword matching. */
  searchText?: string;
  /** Share image declared by the merchant's official page, stored for display with attribution. */
  cover?: {
    src: string;
    width: number;
    height: number;
    pageUrl: string;
    alt: string;
    fetchedAt: string;
    fromCampaignPage: boolean;
  };
  history: HistoricalOffer[];
  regionalPrices: RegionalPrice[];
  limitations: string[];
}
export interface CatalogChange {
  id: string;
  offerId: string;
  kind: "added" | "changed" | "verification" | "removed";
  at: string;
  sourceUrl: string;
  fields: { field: string; oldValue: string; newValue: string }[];
}
export interface Catalog {
  checkedDate: string;
  version: string;
  offers: Offer[];
  notices: string[];
  changes?: CatalogChange[];
}
export interface TrackObservation {
  id: string;
  type: "catalog" | "manual";
  amount: number | null;
  currency: string;
  priceLabel: string;
  note: string;
  sourceUrl: string;
  observedAt: string;
  catalogFingerprint?: string;
}
export interface Track {
  id: string;
  offerId: string | null;
  url: string;
  label: string;
  targetPrice: number | null;
  currency: string;
  provider: "catalog" | "amazon" | "shopify" | "other";
  mode: "catalog" | "manual";
  status: "catalog_following" | "manual_only" | "needs_authorization";
  reason: string;
  createdAt: string;
  updatedAt: string;
  lastCheckedAt: string | null;
  lastAttemptAt: string | null;
  observations: TrackObservation[];
  currentOffer?: Offer;
}
export interface SavedSearch {
  id: string;
  label: string;
  query: string;
  filters: Record<string, string>;
  createdAt: string;
}
export interface Capability {
  id: string;
  title: string;
  status: string;
  detail: string;
  documentationUrl: string;
}

export function effectiveStatus(
  offer: Pick<
    Offer,
    "status" | "startDate" | "endDate" | "datePrecision" | "year"
  >,
  now = new Date()
): OfferStatus {
  if (offer.year < now.getUTCFullYear()) return "expired";
  if (
    offer.endDate &&
    offer.datePrecision === "instant" &&
    new Date(offer.endDate).getTime() < now.getTime()
  )
    return "expired";
  // A date without a merchant timezone must not be invented as a precise instant.
  if (offer.endDate && /^\d{4}-\d{2}-\d{2}$/.test(offer.endDate)) {
    const safeUpperBound = new Date(
      offer.endDate + "T23:59:59-12:00"
    ).getTime();
    if (now.getTime() > safeUpperBound) return "expired";
  }
  return offer.status;
}
