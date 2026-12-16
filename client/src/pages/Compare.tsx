import { useState } from "react";
import { Link } from "wouter";
import { ArrowUpRight, Info, Layers3 } from "lucide-react";
import type { Offer } from "@shared/atlas";
import { useCatalog } from "@/lib/atlas-api";
import { dateLabel } from "@/lib/atlas-utils";
import { useI18n } from "@/contexts/LocaleContext";
import { PageHeading, PageMeta } from "@/components/atlas/Layout";
import {
  EmptyState,
  ErrorState,
  EvidenceField,
  ExternalLink,
  Loading,
  Status,
} from "@/components/atlas/Primitives";
import OfferSelector, {
  useSelectedOffer,
} from "@/components/atlas/OfferSelector";
import { YearOverview } from "@/components/atlas/CatalogOverview";

function Comparison({ offers }: { offers: Offer[] }) {
  const { t, regionLabel } = useI18n();
  const { offer, update, missing } = useSelectedOffer(offers);
  const [historicalYear, setHistoricalYear] = useState("");
  if (!offer)
    return (
      <EmptyState title={t("public.compare.emptyTitle")}>
        <p>{t("public.compare.emptyBody")}</p>
      </EmptyState>
    );
  const history = [...offer.history].sort((a, b) => b.year - a.year);
  const historical =
    history.find((_h, index) => String(index) === historicalYear) || history[0];
  const comparable = history.filter(h => h.comparable);
  return (
    <>
      <YearOverview
        offers={offers}
        onSelect={id => {
          setHistoricalYear("");
          update(id);
        }}
      />
      <div id="comparison-detail" className="comparison-detail-heading">
        <h2>{t("public.overview.detailTitle")}</h2>
      </div>
      <OfferSelector
        offers={offers}
        selected={offer}
        onChange={id => {
          setHistoricalYear("");
          update(id);
        }}
      />
      {missing && <p className="notice">{t("public.compare.missing")}</p>}
      {comparable.length === 0 && (
        <div className="notice notice-spacious">
          <Info size={21} />
          <div>
            <strong>{t("public.compare.insufficientTitle")}</strong>
            <p>
              {t(
                history.length
                  ? "public.compare.insufficientHistory"
                  : "public.compare.firstRecord"
              )}{" "}
              {t("public.compare.tryAnother")}
            </p>
          </div>
        </div>
      )}
      <div className="comparison-grid">
        <section className="comparison-card current">
          <div className="comparison-card-top">
            <span className="eyebrow">
              {t("public.compare.currentEyebrow")}
            </span>
            <span className="comparison-year">{offer.year}</span>
          </div>
          <Status offer={offer} />
          <h2>{offer.discountLabel || offer.title}</h2>
          <p>{offer.title}</p>
          <dl>
            <EvidenceField label={t("public.field.publishedPrice")}>
              {offer.priceLabel || t("public.fallback.notPublished")}
            </EvidenceField>
            <EvidenceField label={t("public.field.billingPlan")}>
              {offer.billing || t("public.fallback.notPublished")}
            </EvidenceField>
            <EvidenceField label={t("public.field.firstTerm")}>
              {offer.term}
            </EvidenceField>
            <EvidenceField label={t("public.field.renewal")}>
              {offer.renewal}
            </EvidenceField>
            <EvidenceField label={t("public.field.regions")}>
              {offer.regions.map(regionLabel).join(" · ")}
            </EvidenceField>
            <EvidenceField label={t("public.field.sourceChecked")}>
              {dateLabel(offer.verifiedAt, true)}
            </EvidenceField>
          </dl>
          <ExternalLink href={offer.sourceUrl}>
            {t("public.compare.inspectSource")}
          </ExternalLink>
        </section>
        <section className="comparison-card historical">
          <div className="comparison-card-top">
            <span className="eyebrow">
              {t("public.compare.historyEyebrow")}
            </span>
            {historical ? (
              <label className="historical-year">
                <span className="sr-only">
                  {t("public.compare.historySelect")}
                </span>
                <select
                  value={String(history.indexOf(historical))}
                  onChange={e => setHistoricalYear(e.target.value)}
                >
                  {history.map((record, index) => (
                    <option
                      key={`${record.year}-${index}`}
                      value={String(index)}
                    >
                      {record.year} · {record.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <span className="comparison-year">—</span>
            )}
          </div>
          {historical ? (
            <>
              <span
                className={`evidence-badge ${historical.comparable ? "comparable" : ""}`}
              >
                {t(
                  historical.comparable
                    ? "public.compare.comparable"
                    : "public.compare.notComparable"
                )}
              </span>
              <h2>{historical.discountLabel || historical.title}</h2>
              <p>{historical.title}</p>
              <dl>
                <EvidenceField label={t("public.field.publishedPrice")}>
                  {historical.priceLabel || t("public.fallback.notPublished")}
                </EvidenceField>
                <EvidenceField label={t("public.field.billingPlan")}>
                  {historical.billing}
                </EvidenceField>
                <EvidenceField label={t("public.field.conditions")}>
                  {historical.conditions}
                </EvidenceField>
                <EvidenceField label={t("public.field.comparability")}>
                  {historical.comparabilityNote ||
                    t("public.compare.noAdditionalNote")}
                </EvidenceField>
                <EvidenceField label={t("public.field.sourceChecked")}>
                  {dateLabel(historical.verifiedAt, true)}
                </EvidenceField>
              </dl>
              <ExternalLink href={historical.sourceUrl}>
                {t("public.compare.inspectHistory")}
              </ExternalLink>
            </>
          ) : (
            <div className="history-missing">
              <Layers3 size={35} strokeWidth={1.2} />
              <h3>{t("public.compare.noHistoryTitle")}</h3>
              <p>{t("public.compare.noHistoryBody")}</p>
              <span>{t("public.compare.insufficientLabel")}</span>
            </div>
          )}
        </section>
      </div>
      <div className="comparison-footnote">
        <Info size={17} />
        <p>{t("public.compare.footnote")}</p>
      </div>
      <Link
        href={`/deals/${encodeURIComponent(offer.id)}`}
        className="text-link"
      >
        {t("public.compare.details", { brand: offer.brand })}{" "}
        <ArrowUpRight size={15} />
      </Link>
    </>
  );
}
export default function ComparePage() {
  const { t } = useI18n();
  const catalog = useCatalog();
  return (
    <div className="page-width page-padded">
      <PageMeta
        title={t("public.compare.metaTitle")}
        description={t("public.compare.metaDescription")}
      />
      <PageHeading
        eyebrow={t("public.compare.eyebrow")}
        title={t("public.compare.title")}
      >
        <p>
          {t("public.compare.introFirst")}
          <br />
          {t("public.compare.introSecond")}
        </p>
      </PageHeading>
      {catalog.isPending ? (
        <Loading />
      ) : catalog.isError ? (
        <ErrorState error={catalog.error} retry={catalog.refetch} />
      ) : (
        <Comparison offers={catalog.data.offers} />
      )}
    </div>
  );
}
