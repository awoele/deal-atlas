import { useLocation, useSearch } from "wouter";
import { FILTER_KEYS } from "@shared/catalog-query";
import { getBrowserLocale } from "@shared/i18n";
export { FILTER_KEYS, filterOffers } from "@shared/catalog-query";

export const CURRENT_YEAR = new Date().getUTCFullYear();
export const CATEGORIES = [
  "AI & Creative",
  "Productivity",
  "Developer",
  "Security",
  "Business & Marketing",
  "Learning",
  "Lifestyle",
  "Electronics",
  "Retail & Home",
  "Gaming",
];
const zh = () => getBrowserLocale() === "zh";
export function dateLabel(value: string | null | undefined, time = false) {
  if (!value) return zh() ? "未公布" : "Not published";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()))
    return zh() ? "未公布" : "Not published";
  return new Intl.DateTimeFormat(zh() ? "zh-CN" : "en-GB", {
    day: "numeric",
    month: zh() ? "long" : "short",
    year: "numeric",
    timeZone: "UTC",
    ...(time && value.includes("T")
      ? ({ hour: "2-digit", minute: "2-digit", timeZoneName: "short" } as const)
      : {}),
  }).format(date);
}
export function money(
  amount: number | null | undefined,
  currency?: string | null
) {
  if (amount == null || !Number.isFinite(amount) || !currency)
    return zh() ? "价格未公布" : "Price not published";
  try {
    // Keep the original currency code visible; no conversion happens here.
    return new Intl.NumberFormat(zh() ? "zh-CN" : "en-US", {
      style: "currency",
      currency,
      currencyDisplay: zh() ? "code" : "symbol",
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}
export function safeUrl(value: string | undefined | null): string | undefined {
  if (!value) return undefined;
  try {
    const u = new URL(value);
    return /^https?:$/.test(u.protocol) ? u.href : undefined;
  } catch {
    return undefined;
  }
}
export function hostname(value: string) {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return zh() ? "来源不可用" : "Source unavailable";
  }
}
export function useUrlState() {
  const [pathname, navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value);
    else next.delete(key);
    navigate(`${pathname}${next.size ? `?${next}` : ""}`, { replace: true });
  };
  return { params, update, clear: () => navigate(pathname, { replace: true }) };
}
export function searchHref(query: string, filters: Record<string, string>) {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = key === "q" ? query : filters[key];
    if (value) params.set(key, value);
  }
  return `/search${params.size ? `?${params}` : ""}`;
}
