import { effectiveStatus, type Catalog, type Offer } from "@shared/atlas";
import { useI18n } from "@/contexts/LocaleContext";
import { dateLabel, hostname, money } from "@/lib/atlas-utils";
import { ExternalLink } from "./Primitives";
import "@/styles/overview.css";

export function regionBucket(region: string) {
  return /^(us\b|usa\b|united states\b)/i.test(region)
    ? "US"
    : /^(uk\b|gb\b|united kingdom\b)/i.test(region)
      ? "UK"
      : /\b(eu|europe|european union|ireland|france|germany)\b/i.test(region)
        ? "EU"
        : region;
}
function inspect(id: string, onSelect: (id: string) => void) {
  onSelect(id);
  requestAnimationFrame(() =>
    document
      .getElementById("comparison-detail")
      ?.scrollIntoView({ behavior: "smooth", block: "start" })
  );
}
export function YearOverview({
  offers,
  onSelect,
}: {
  offers: Offer[];
  onSelect: (id: string) => void;
}) {
  const { t } = useI18n();
  const evidenced = offers.filter(offer => offer.history.length > 0);
  return (
    <section className="catalog-overview">
      <h2>{t("public.overview.yearsTitle")}</h2>
      <p>{t("public.overview.yearsIntro")}</p>
      {evidenced.length ? (
        <div className="evidence-table-wrap">
          <table className="evidence-table">
            <thead>
              <tr>
                <th>{t("public.overview.brandPlan")}</th>
                <th>{t("public.overview.current")}</th>
                <th>{t("public.overview.historical")}</th>
                <th>{t("public.field.comparability")}</th>
              </tr>
            </thead>
            <tbody>
              {evidenced.map(offer => (
                <tr key={offer.id}>
                  <th scope="row">
                    <button
                      className="text-link"
                      onClick={() => inspect(offer.id, onSelect)}
                    >
                      {offer.brand} · {t("public.overview.inspect")}
                    </button>
                    <br />
                    <small>{offer.title}</small>
                  </th>
                  <td>
                    {offer.year} · {offer.discountLabel || offer.title}
                    <br />
                    {offer.priceLabel || t("public.fallback.notPublished")}
                    <br />
                    <small>{offer.billing}</small>
                    <br />
                    <ExternalLink href={offer.sourceUrl}>
                      {hostname(offer.sourceUrl)}
                    </ExternalLink>
                  </td>
                  <td>
                    {[...offer.history]
                      .sort((a, b) => b.year - a.year)
                      .map((history, index) => (
                        <div
                          className="overview-record"
                          key={`${history.year}-${index}`}
                        >
                          {history.year} · {history.title}
                          <br />
                          {history.discountLabel}
                          <br />
                          {history.priceLabel ||
                            t("public.fallback.notPublished")}
                          <br />
                          <small>{history.billing}</small>
                          <br />
                          <ExternalLink href={history.sourceUrl}>
                            {hostname(history.sourceUrl)}
                          </ExternalLink>
                        </div>
                      ))}
                  </td>
                  <td>
                    {[...offer.history]
                      .sort((a, b) => b.year - a.year)
                      .map((history, index) => (
                        <div
                          className="overview-record"
                          key={`${history.year}-${index}`}
                        >
                          <strong>
                            {history.year} ·{" "}
                            {t(
                              history.comparable
                                ? "public.compare.comparable"
                                : "public.compare.notComparable"
                            )}
                          </strong>
                          <br />
                          <small>
                            {history.comparabilityNote ||
                              t("public.compare.noAdditionalNote")}
                          </small>
                        </div>
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>{t("public.compare.noHistoryBody")}</p>
      )}
    </section>
  );
}
export function RegionOverview({
  offers,
  onSelect,
}: {
  offers: Offer[];
  onSelect: (id: string) => void;
}) {
  const { t, regionLabel } = useI18n();
  const evidenced = offers.filter(offer => offer.regionalPrices.length > 0);
  return (
    <section className="catalog-overview">
      <h2>{t("public.overview.regionsTitle")}</h2>
      <p>{t("public.overview.regionsIntro")}</p>
      {evidenced.length ? (
        <div className="evidence-table-wrap">
          <table className="evidence-table">
            <thead>
              <tr>
                <th>{t("public.overview.brandPlan")}</th>
                {["US", "UK", "EU"].map(region => (
                  <th key={region}>{t(`public.regions.name.${region}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {evidenced.map(offer => (
                <tr key={offer.id}>
                  <th scope="row">
                    <button
                      className="text-link"
                      onClick={() => inspect(offer.id, onSelect)}
                    >
                      {offer.brand} · {offer.year} ·{" "}
                      {t("public.overview.inspect")}
                    </button>
                    <br />
                    <small>{offer.title}</small>
                  </th>
                  {["US", "UK", "EU"].map(region => {
                    const prices = offer.regionalPrices.filter(
                      price => regionBucket(price.region) === region
                    );
                    return (
                      <td key={region}>
                        {prices.length ? (
                          prices.map((price, index) => (
                            <div className="overview-record" key={index}>
                              <strong>
                                {price.priceLabel ||
                                  (price.price === null
                                    ? t("public.regions.amountUnconfirmed")
                                    : money(price.price, price.currency))}
                              </strong>{" "}
                              · {price.currency}
                              <br />
                              <small>
                                {regionLabel(price.region)} · {price.plan} ·{" "}
                                {price.billing}
                              </small>
                              <br />
                              <small>{price.tax}</small>
                              <br />
                              <ExternalLink href={price.sourceUrl}>
                                {hostname(price.sourceUrl)}
                              </ExternalLink>
                              {price.normalizationNotes && (
                                <p className="small">
                                  {price.normalizationNotes}
                                </p>
                              )}
                            </div>
                          ))
                        ) : (
                          <span className="muted">
                            {t("public.regions.noQuote")}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>{t("public.detail.noRegionalEvidence")}</p>
      )}
      <p className="small muted">{t("public.regions.footnote")}</p>
    </section>
  );
}
export default function CatalogOverview({
  catalog,
  onOpen,
}: {
  catalog: Catalog;
  onOpen: (id: string) => void;
}) {
  const { t } = useI18n();
  const changes = [...(catalog.changes || [])]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 6);
  // Only confirmed current offers with a published end date go on the timeline.
  const current = catalog.offers.filter(
    offer =>
      offer.year === new Date().getUTCFullYear() &&
      ["live", "upcoming"].includes(effectiveStatus(offer))
  );
  const dated = current.filter(offer => offer.endDate);
  const undatedCount = current.length - dated.length;
  const deadlines = [
    ...new Set(dated.map(offer => offer.endDate!.slice(0, 10))),
  ]
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 10);
  const PER_DAY = 5;
  const changeKeys: Record<string, string> = {
    added: "public.overview.changeAdded",
    changed: "public.overview.changeChanged",
    verification: "public.overview.changeVerification",
    removed: "public.overview.changeRemoved",
  };
  return (
    <div className="catalog-followup">
      <section className="catalog-overview">
        <h2>{t("public.overview.changesTitle")}</h2>
        <p>{t("public.overview.changesIntro")}</p>
        {changes.length ? (
          <ul className="catalog-change-list">
            {changes.map(change => {
              const offer = catalog.offers.find(
                item => item.id === change.offerId
              );
              return (
                <li key={change.id}>
                  <span>{dateLabel(change.at, true)}</span>
                  <strong>{t(changeKeys[change.kind])}</strong>
                  {offer ? (
                    <button
                      className="text-link"
                      onClick={() => onOpen(offer.id)}
                    >
                      {offer.brand} · {offer.title}
                    </button>
                  ) : (
                    <span>{change.offerId}</span>
                  )}
                  <ExternalLink href={change.sourceUrl}>
                    {t("public.filter.source")}
                  </ExternalLink>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted">{t("public.overview.noChanges")}</p>
        )}
      </section>
      <section className="catalog-overview">
        <h2>{t("public.overview.deadlinesTitle")}</h2>
        <p>{t("public.overview.calendarNote")}</p>
        {deadlines.length ? (
          <ol className="deadline-list">
            {deadlines.map(date => {
              const onDate = dated.filter(
                offer => offer.endDate!.slice(0, 10) === date
              );
              return (
                <li key={date}>
                  <h3>{dateLabel(date)}</h3>
                  <ul>
                    {onDate.slice(0, PER_DAY).map(offer => (
                      <li key={offer.id}>
                        <button
                          className="text-link"
                          onClick={() => onOpen(offer.id)}
                        >
                          {offer.brand} · {offer.title}
                        </button>
                        <span className="small muted">
                          {" "}
                          · {offer.endDateLabel ||
                            t("public.field.ends")} · {dateLabel(offer.endDate)}
                        </span>
                      </li>
                    ))}
                    {onDate.length > PER_DAY && (
                      <li className="small muted">
                        {t("public.overview.moreOnDate", {
                          count: onDate.length - PER_DAY,
                        })}
                      </li>
                    )}
                  </ul>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="muted">{t("public.overview.noDeadlines")}</p>
        )}
        {undatedCount > 0 && (
          <p className="small muted">
            {t("public.overview.undatedCount", { count: undatedCount })}
          </p>
        )}
      </section>
    </div>
  );
}
