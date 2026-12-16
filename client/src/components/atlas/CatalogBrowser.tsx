import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  Search,
  SlidersHorizontal,
  X,
  ArrowUpRight,
  Eye,
  ChevronDown,
  LayoutGrid,
  List,
} from "lucide-react";
import { effectiveStatus, type Offer } from "@shared/atlas";
import { useI18n } from "@/contexts/LocaleContext";
import {
  CATEGORIES,
  CURRENT_YEAR,
  FILTER_KEYS,
  dateLabel,
  filterOffers,
  hostname,
  useUrlState,
} from "@/lib/atlas-utils";
import OfferCard, { TrackOfferButton } from "./OfferCard";
import OfferQuickView from "./OfferQuickView";
import OfferCover from "./OfferCover";
import { CopyCode, EmptyState, ExternalLink, Status } from "./Primitives";
import { regionBucket } from "./CatalogOverview";
import "@/styles/overview.css";

const filterKeys: Record<string, string> = {
  q: "public.filter.keywords",
  category: "public.filter.category",
  region: "public.filter.region",
  year: "public.filter.year",
  status: "public.filter.status",
  source: "public.filter.source",
  expiry: "public.filter.expiry",
};
const statusKeys: Record<string, string> = {
  active: "public.status.active",
  all: "public.status.all",
  live: "public.status.live",
  upcoming: "public.status.upcoming",
  unconfirmed: "public.status.unconfirmed",
  expired: "public.status.expired",
};
const expiryKeys: Record<string, string> = {
  week: "public.expiry.week",
  known: "public.expiry.known",
  unknown: "public.expiry.unknown",
};
export function useFilterLabels() {
  const { t, categoryLabel, regionLabel } = useI18n();
  return {
    filterLabel: (key: string) => (filterKeys[key] ? t(filterKeys[key]) : key),
    filterValueLabel: (key: string, value: string) =>
      key === "category"
        ? categoryLabel(value)
        : key === "region"
          ? regionLabel(value)
          : key === "status" && statusKeys[value]
            ? t(statusKeys[value])
            : key === "expiry" && expiryKeys[value]
              ? t(expiryKeys[value])
              : value,
  };
}
export default function CatalogBrowser({
  offers,
  showWatch = true,
}: {
  offers: Offer[];
  showWatch?: boolean;
}) {
  const { t, categoryLabel, regionLabel } = useI18n();
  const { filterLabel, filterValueLabel } = useFilterLabels();
  const { params, update } = useUrlState();
  const [pathname, navigate] = useLocation();
  const [expanded, setExpanded] = useState(false);
  const [sort, setSort] = useState("verified");
  const PAGE = 40;
  const WATCH_PAGE = 12;
  const [limit, setLimit] = useState(PAGE);
  const [watchLimit, setWatchLimit] = useState(WATCH_PAGE);
  const view = params.get("view") === "grid" ? "grid" : "list";
  const openId = params.get("open") || "";
  const filterKey = FILTER_KEYS.map(k => `${k}=${params.get(k) || ""}`).join(
    "&"
  );
  const categories = [
    ...new Set([...CATEGORIES, ...offers.map(o => o.category)]),
  ];
  const years = [...new Set(offers.map(o => String(o.year)))].sort().reverse();
  const brandCount = new Set(offers.map(offer => offer.brandId)).size;
  const currentCount = offers.filter(
    offer => offer.year === CURRENT_YEAR
  ).length;
  const latestCheck = [...offers].sort(
    (a, b) =>
      new Date(b.verifiedAt).getTime() - new Date(a.verifiedAt).getTime()
  )[0]?.verifiedAt;
  const coverage = ["US", "UK", "EU"]
    .filter(region =>
      offers.some(offer =>
        offer.regionalPrices.some(
          price => regionBucket(price.region) === region
        )
      )
    )
    .map(regionLabel)
    .join(" · ");
  const sources = [...new Set(offers.map(o => hostname(o.sourceUrl)))]
    .filter(h => h !== "Source unavailable")
    .sort();
  const filtered = filterOffers(offers, params);
  const results = useMemo(
    () =>
      [...filtered].sort((a, b) =>
        sort === "brand"
          ? a.brand.localeCompare(b.brand)
          : sort === "ending"
            ? (a.endDate ? new Date(a.endDate).getTime() : Infinity) -
              (b.endDate ? new Date(b.endDate).getTime() : Infinity)
            : new Date(b.verifiedAt).getTime() -
              new Date(a.verifiedAt).getTime()
      ),
    [filtered, sort]
  );
  const statusScope = filterOffers(offers, params, { ignoreStatus: true });
  const categoryParams = new URLSearchParams(params);
  categoryParams.delete("category");
  const categoryScope = filterOffers(offers, categoryParams);
  const watch = statusScope.filter(o => effectiveStatus(o) === "unconfirmed");
  useEffect(() => {
    setLimit(PAGE);
    setWatchLimit(WATCH_PAGE);
  }, [filterKey, sort]);
  // A shared link that opens a specific offer must show it even if it is further down the list.
  useEffect(() => {
    if (!openId) return;
    const index = results.findIndex(offer => offer.id === openId);
    if (index >= limit) setLimit(index + 1);
    const watchIndex = watch.findIndex(offer => offer.id === openId);
    if (watchIndex >= watchLimit) setWatchLimit(watchIndex + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, results.length, watch.length]);
  const visibleResults = results.slice(0, limit);
  const visibleWatch = watch.slice(0, watchLimit);
  const activeFilters = FILTER_KEYS.filter(k => params.get(k));
  const defaultStatus =
    !params.get("status") || params.get("status") === "active";
  const clear = () => {
    const next = new URLSearchParams(params);
    FILTER_KEYS.forEach(key => next.delete(key));
    navigate(`${pathname}${next.size ? `?${next}` : ""}`, { replace: true });
  };
  useEffect(() => {
    if (!openId) return;
    const frame = requestAnimationFrame(() =>
      document
        .getElementById(`offer-${openId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
    return () => cancelAnimationFrame(frame);
  }, [openId]);
  const countStatus = (status: string) =>
    statusScope.filter(offer =>
      status === "active"
        ? ["live", "upcoming"].includes(effectiveStatus(offer))
        : effectiveStatus(offer) === status
    ).length;
  const pinned = offers.find(
    offer =>
      offer.id === openId &&
      !results.some(result => result.id === openId) &&
      !(showWatch && defaultStatus && watch.some(item => item.id === openId))
  );
  const renderOffer = (offer: Offer) => {
    const isOpen = openId === offer.id;
    const panelId = `evidence-${offer.id}`;
    const toggle = () => update("open", isOpen ? "" : offer.id);
    return (
      <div
        className={`offer-item ${isOpen ? "is-expanded" : ""}`}
        id={`offer-${offer.id}`}
        key={offer.id}
      >
        {view === "grid" ? (
          <OfferCard
            offer={offer}
            expanded={isOpen}
            controlsId={panelId}
            onToggle={toggle}
          />
        ) : (
          <article className="offer-list-row">
            <div className="list-brand">
              <OfferCover offer={offer} variant="thumbnail" />
              <div>
                <strong>{offer.brand}</strong>
                <small>
                  {categoryLabel(offer.category)} · {offer.year}
                </small>
              </div>
            </div>
            <button
              className="list-offer-toggle"
              onClick={toggle}
              aria-expanded={isOpen}
              aria-controls={panelId}
            >
              <strong>{offer.discountLabel || offer.title}</strong>
              <span>{offer.title}</span>
              <small>
                {t(isOpen ? "public.quick.collapse" : "public.quick.expand")}{" "}
                <ChevronDown size={13} aria-hidden="true" />
              </small>
            </button>
            <div className="list-price">
              <strong>{offer.priceLabel || t("public.fallback.price")}</strong>
              <small>{offer.billing}</small>
            </div>
            <div className="list-status">
              <Status offer={offer} />
              <small>
                {offer.endDate
                  ? `${offer.endDateLabel || t("public.field.ends")} ${dateLabel(offer.endDate)}`
                  : t("public.fallback.endDate")}
              </small>
            </div>
            <div className="list-source">
              <ExternalLink href={offer.sourceUrl}>
                {hostname(offer.sourceUrl)}
              </ExternalLink>
              <small>
                {t("public.home.catalogChecked", {
                  date: dateLabel(offer.verifiedAt),
                })}
              </small>
            </div>
            <div className="list-actions">
              {offer.code && <CopyCode code={offer.code} />}
              <TrackOfferButton offer={offer} compact />
            </div>
          </article>
        )}
        {isOpen && <OfferQuickView offer={offer} id={panelId} />}
      </div>
    );
  };
  return (
    <section
      id="directory"
      className={`catalog-section catalog-compact view-${view}`}
      aria-label={t("public.catalog.aria")}
    >
      <form
        className="search-toolbar"
        role="search"
        onSubmit={e => e.preventDefault()}
      >
        <div className="search-input-wrap">
          <Search size={20} />
          <label className="sr-only" htmlFor="offer-search">
            {t("public.catalog.searchLabel")}
          </label>
          <input
            id="offer-search"
            value={params.get("q") || ""}
            onChange={e => update("q", e.target.value)}
            placeholder={t("public.catalog.searchPlaceholder")}
            autoComplete="off"
          />
          {params.get("q") && (
            <button
              type="button"
              className="icon-button"
              onClick={() => update("q", "")}
              aria-label={t("public.catalog.clearKeywords")}
            >
              <X size={16} />
            </button>
          )}
        </div>
        <button
          className={`filter-button ${expanded ? "selected" : ""}`}
          type="button"
          aria-expanded={expanded}
          aria-controls="advanced-filters"
          onClick={() => setExpanded(!expanded)}
        >
          <SlidersHorizontal size={16} />
          {t("public.catalog.filters")}
          {activeFilters.filter(k => !["q", "category"].includes(k)).length >
            0 && (
            <span className="filter-count">
              {activeFilters.filter(k => !["q", "category"].includes(k)).length}
            </span>
          )}
        </button>
      </form>
      <div className="catalog-fact-bar" aria-label={t("public.facts.aria")}>
        <span>{t("public.facts.brands", { count: brandCount })}</span>
        <span>
          {t("public.facts.records", {
            year: CURRENT_YEAR,
            count: currentCount,
          })}
        </span>
        <span>
          {t("public.facts.checked", { date: dateLabel(latestCheck) })}
        </span>
        <span>
          {t("public.facts.coverage", {
            regions: coverage || t("public.fallback.region"),
          })}
        </span>
      </div>
      <div className="status-tabs" aria-label={t("public.filter.status")}>
        {["active", "live", "upcoming", "unconfirmed", "expired"].map(
          status => (
            <button
              key={status}
              className={
                (params.get("status") || "active") === status ? "selected" : ""
              }
              aria-pressed={(params.get("status") || "active") === status}
              onClick={() =>
                update("status", status === "active" ? "" : status)
              }
            >
              {t(statusKeys[status])} <span>{countStatus(status)}</span>
            </button>
          )
        )}
      </div>
      <div
        className="category-tabs"
        aria-label={t("public.catalog.categoryAria")}
      >
        <button
          className={!params.get("category") ? "selected" : ""}
          aria-pressed={!params.get("category")}
          onClick={() => update("category", "")}
        >
          {t("public.catalog.allDeals")} <span>{categoryScope.length}</span>
        </button>
        {categories.map(category => (
          <button
            key={category}
            className={params.get("category") === category ? "selected" : ""}
            aria-pressed={params.get("category") === category}
            onClick={() => update("category", category)}
          >
            {categoryLabel(category)}{" "}
            <span>
              {
                categoryScope.filter(offer => offer.category === category)
                  .length
              }
            </span>
          </button>
        ))}
      </div>
      <div
        className={`advanced-filters ${expanded ? "is-open" : ""}`}
        id="advanced-filters"
        hidden={!expanded}
      >
        <label>
          {t("public.filter.region")}
          <select
            value={params.get("region") || ""}
            onChange={e => update("region", e.target.value)}
          >
            <option value="">{t("public.catalog.allRegions")}</option>
            {["US", "UK", "EU"].map(region => (
              <option key={region} value={region}>
                {regionLabel(region)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("public.filter.year")}
          <select
            value={params.get("year") || ""}
            onChange={e => update("year", e.target.value)}
          >
            <option value="">{t("public.catalog.allYears")}</option>
            {years.map(year => (
              <option key={year}>{year}</option>
            ))}
          </select>
        </label>
        <label>
          {t("public.filter.status")}
          <select
            value={params.get("status") || "active"}
            onChange={e => update("status", e.target.value)}
          >
            {Object.entries(statusKeys).map(([status, key]) => (
              <option value={status} key={status}>
                {t(key)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("public.filter.source")}
          <select
            value={params.get("source") || ""}
            onChange={e => update("source", e.target.value)}
          >
            <option value="">{t("public.catalog.allSources")}</option>
            {sources.map(source => (
              <option key={source}>{source}</option>
            ))}
          </select>
        </label>
        <label>
          {t("public.filter.expiry")}
          <select
            value={params.get("expiry") || ""}
            onChange={e => update("expiry", e.target.value)}
          >
            <option value="">{t("public.expiry.any")}</option>
            {Object.entries(expiryKeys).map(([value, key]) => (
              <option value={value} key={value}>
                {t(key)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {activeFilters.length > 0 && (
        <div
          className="filter-summary"
          aria-label={t("public.catalog.currentFilters")}
        >
          {activeFilters.map(key => (
            <button
              key={key}
              onClick={() => update(key, "")}
              aria-label={t("public.catalog.removeFilter", {
                filter: filterLabel(key),
              })}
            >
              {filterLabel(key)}: {filterValueLabel(key, params.get(key)!)}
              <X size={12} />
            </button>
          ))}
          <button className="clear-filters" onClick={clear}>
            {t("public.catalog.clearAll")}
          </button>
        </div>
      )}
      <div className="results-meta">
        <p role="status">
          <strong>{results.length}</strong>{" "}
          {t(
            results.length === 1
              ? "public.catalog.offerOne"
              : "public.catalog.offerMany"
          )}
          {t(
            defaultStatus
              ? "public.catalog.resultActive"
              : "public.catalog.resultFiltered"
          )}
          <span className="results-dot"> / </span>
          <span className="muted">{t("public.catalog.evidenceMotto")}</span>
        </p>
        <div className="catalog-view-controls">
          <div
            className="view-switch"
            aria-label={t("public.catalog.viewLabel")}
          >
            <button
              className={view === "list" ? "selected" : ""}
              aria-pressed={view === "list"}
              onClick={() => update("view", "list")}
            >
              <List size={15} />
              {t("public.catalog.listView")}
            </button>
            <button
              className={view === "grid" ? "selected" : ""}
              aria-pressed={view === "grid"}
              onClick={() => update("view", "grid")}
            >
              <LayoutGrid size={15} />
              {t("public.catalog.gridView")}
            </button>
          </div>
          <label className="sort-control">
            {t("public.catalog.sortBy")}
            <select value={sort} onChange={e => setSort(e.target.value)}>
              <option value="verified">
                {t("public.catalog.sortVerified")}
              </option>
              <option value="brand">{t("public.catalog.sortBrand")}</option>
              <option value="ending">{t("public.catalog.sortEnding")}</option>
            </select>
          </label>
        </div>
      </div>
      {pinned && (
        <div className="pinned-offer">
          <p className="small muted">{t("public.catalog.pinned")}</p>
          {renderOffer(pinned)}
        </div>
      )}
      {results.length ? (
        <div
          className={
            view === "grid" ? "offer-grid evidence-grid" : "offer-list"
          }
        >
          {visibleResults.map(renderOffer)}
        </div>
      ) : (
        <EmptyState
          title={t("public.catalog.emptyTitle")}
          action={
            <button
              className="button button-outline button-small"
              onClick={clear}
            >
              {t("public.catalog.resetFilters")}
            </button>
          }
        >
          <p>{t("public.catalog.emptyBody")}</p>
        </EmptyState>
      )}
      {results.length > visibleResults.length && (
        <div className="show-more">
          <button
            className="button button-outline button-small"
            onClick={() => setLimit(limit + PAGE)}
          >
            {t("public.catalog.showMore", {
              count: Math.min(PAGE, results.length - visibleResults.length),
              remaining: results.length - visibleResults.length,
            })}
          </button>
        </div>
      )}
      {showWatch && defaultStatus && watch.length > 0 && (
        <section className="watch-verify">
          <div className="watch-verify-heading">
            <span className="watch-icon">
              <Eye size={22} />
            </span>
            <div>
              <span className="eyebrow">
                {t("public.catalog.watchEyebrow")}
              </span>
              <h2>{t("public.catalog.watchTitle")}</h2>
              <p>{t("public.catalog.watchBody")}</p>
            </div>
            <span className="watch-count">
              {t("public.catalog.watchCount", { count: watch.length })}
            </span>
          </div>
          <div
            className={
              view === "grid" ? "offer-grid evidence-grid" : "offer-list"
            }
          >
            {visibleWatch.map(renderOffer)}
          </div>
          {watch.length > visibleWatch.length && (
            <div className="show-more">
              <button
                className="button button-outline button-small"
                onClick={() => setWatchLimit(watchLimit + WATCH_PAGE * 2)}
              >
                {t("public.catalog.showMore", {
                  count: Math.min(
                    WATCH_PAGE * 2,
                    watch.length - visibleWatch.length
                  ),
                  remaining: watch.length - visibleWatch.length,
                })}
              </button>
            </div>
          )}
        </section>
      )}
      <div className="directory-footnote">
        <span>{t("public.catalog.footnote")}</span>
        <Link href="/search" className="text-link">
          {t("public.catalog.personalize")} <ArrowUpRight size={13} />
        </Link>
        <Link href="/methodology" className="text-link">
          {t("public.catalog.method")} <ArrowUpRight size={13} />
        </Link>
      </div>
      {openId && !offers.some(offer => offer.id === openId) && (
        <p className="notice">{t("public.catalog.openMissing")}</p>
      )}
    </section>
  );
}
