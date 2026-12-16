import { effectiveStatus, type Offer } from "./atlas";

export const FILTER_KEYS = [
  "q",
  "category",
  "region",
  "year",
  "status",
  "source",
  "expiry",
] as const;
function sourceHostname(value: string) {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return "Source unavailable";
  }
}
function matchesRegion(value: string, requested: string) {
  if (/global|worldwide|international/i.test(value)) return true;
  if (requested === "US")
    return /\b(us|usa|united states|north america)\b/i.test(value);
  if (requested === "UK")
    return /\b(uk|gb|united kingdom|britain|europe)\b/i.test(value);
  if (requested === "EU")
    return /\b(eu|europe|european union|france|ireland|germany|spain|italy|netherlands)\b/i.test(
      value
    );
  return value.toUpperCase() === requested.toUpperCase();
}
export function filterOffers(
  offers: Offer[],
  params: URLSearchParams,
  options: { ignoreStatus?: boolean; now?: Date } = {}
) {
  const now = options.now || new Date();
  const q = (params.get("q") || "").trim().toLowerCase();
  return offers.filter(offer => {
    const haystack = [
      offer.searchText ||
        [
          offer.title,
          offer.brand,
          offer.tagline,
          offer.description,
          offer.code,
          ...offer.tags,
        ].join(" "),
    ]
      .join(" ")
      .toLowerCase();
    if (q && !q.split(/\s+/).every(word => haystack.includes(word)))
      return false;
    const category = params.get("category");
    if (category && offer.category !== category) return false;
    const region = params.get("region");
    if (region && !offer.regions.some(r => matchesRegion(r, region)))
      return false;
    const year = params.get("year");
    if (year && String(offer.year) !== year) return false;
    const source = params.get("source");
    if (source && sourceHostname(offer.sourceUrl) !== source) return false;
    if (!options.ignoreStatus) {
      const status = params.get("status") || "active";
      const actual = effectiveStatus(offer, now);
      if (status === "active" && actual !== "live" && actual !== "upcoming")
        return false;
      if (!["all", "active"].includes(status) && actual !== status)
        return false;
    }
    const expiry = params.get("expiry");
    if (expiry === "known" && !offer.endDate) return false;
    if (expiry === "unknown" && offer.endDate) return false;
    if (expiry === "week") {
      if (!offer.endDate) return false;
      if (/^\d{4}-\d{2}-\d{2}$/.test(offer.endDate)) {
        const firstDay = now.toISOString().slice(0, 10);
        const lastDay = new Date(now.getTime() + 7 * 86400000)
          .toISOString()
          .slice(0, 10);
        if (offer.endDate < firstDay || offer.endDate > lastDay) return false;
      } else {
        const end = new Date(offer.endDate).getTime();
        if (end < now.getTime() || end > now.getTime() + 7 * 86400000)
          return false;
      }
    }
    return true;
  });
}
