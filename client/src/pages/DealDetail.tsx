import { Link } from "wouter";
import { ArrowLeft, ArrowUpRight, CalendarDays, Info } from "lucide-react";
import { effectiveStatus } from "@shared/atlas";
import { useCatalog } from "@/lib/atlas-api";
import { dateLabel, hostname } from "@/lib/atlas-utils";
import { useI18n } from "@/contexts/LocaleContext";
import { PageMeta } from "@/components/atlas/Layout";
import {
  BrandMark,
  CopyCode,
  ErrorState,
  EvidenceField,
  ExternalLink,
  Loading,
  Status,
} from "@/components/atlas/Primitives";
import { TrackOfferButton } from "@/components/atlas/OfferCard";
import FeedbackForm from "@/components/atlas/FeedbackForm";
import NotFound from "./NotFound";

const kindKeys = {
  "black-friday": "public.kind.blackFriday",
  promotion: "public.kind.promotion",
  event: "public.kind.event",
  watch: "public.kind.watch",
};
export default function DealDetail({ id }: { id: string }) {
  const { t, tx, categoryLabel, regionLabel } = useI18n();
  const catalog = useCatalog();
  if (catalog.isPending)
    return (
      <div className="page-width">
        <Loading />
      </div>
    );
  if (catalog.isError)
    return (
      <div className="page-width page-padded">
        <ErrorState error={catalog.error} retry={catalog.refetch} />
      </div>
    );
  const offer = catalog.data.offers.find(o => o.id === id);
  if (!offer) return <NotFound />;
  const status = effectiveStatus(offer);
  return (
    <div className="page-width detail-page">
      <PageMeta
        title={`${offer.brand} — ${offer.title}`}
        description={offer.description}
      />
      <Link href="/" className="back-link">
        <ArrowLeft size={15} />
        {t("public.detail.back")}
      </Link>
      <div className="detail-hero">
        <div className="detail-main">
          <div className="detail-brand">
            <BrandMark brand={offer.brand} color={offer.color} large />
            <div>
              <span className="eyebrow">
                {categoryLabel(offer.category)} / {offer.year}
              </span>
              <h2>{offer.brand}</h2>
            </div>
          </div>
          <div className="detail-status">
            <Status offer={offer} />
            <span className="small muted">{t(kindKeys[offer.kind])}</span>
          </div>
          <h1>{offer.title}</h1>
          <p className="detail-description">{offer.description}</p>
          <div className="tags">
            {offer.tags.map(tag => (
              <Link key={tag} href={`/search?q=${encodeURIComponent(tag)}`}>
                {tx(tag)}
              </Link>
            ))}
          </div>
        </div>
        <aside className="deal-summary">
          <span className="eyebrow">{t("public.detail.summaryEyebrow")}</span>
          <h2>{offer.discountLabel || t("public.fallback.seeSource")}</h2>
          <div className="summary-price">
            {offer.priceLabel || t("public.fallback.price")}
          </div>
          <p className="muted small">
            {offer.billing || t("public.fallback.billing")}
          </p>
          {offer.code && (
            <div className="summary-code">
              <span>{t("public.detail.merchantCode")}</span>
              <CopyCode code={offer.code} />
            </div>
          )}
          <ExternalLink
            href={offer.sourceUrl}
            className="button button-primary"
          >
            {t(
              status === "unconfirmed"
                ? "public.detail.verifyOfficial"
                : status === "expired"
                  ? "public.detail.viewArchive"
                  : "public.detail.seeOfficial"
            )}
          </ExternalLink>
          <TrackOfferButton offer={offer} />
          <p className="small summary-disclaimer">
            {t(
              status === "unconfirmed"
                ? "public.detail.watchDisclaimer"
                : status === "expired"
                  ? "public.detail.expiredDisclaimer"
                  : "public.detail.checkoutDisclaimer"
            )}
          </p>
        </aside>
      </div>
      {status === "unconfirmed" && (
        <div className="notice">
          <Info size={19} />
          <p>{offer.normalizationNotes || t("public.detail.unresolved")}</p>
        </div>
      )}
      <div className="detail-columns">
        <section>
          <div className="section-heading compact">
            <div>
              <span className="eyebrow">{t("public.detail.readEyebrow")}</span>
              <h2>{t("public.detail.detailsTitle")}</h2>
            </div>
          </div>
          <dl className="evidence-list">
            <EvidenceField label={t("public.field.offerYear")}>
              {offer.year}
            </EvidenceField>
            <EvidenceField label={t("public.filter.status")}>
              <Status offer={offer} />
            </EvidenceField>
            <EvidenceField label={t("public.field.eligibleRegions")}>
              {offer.regions.map(regionLabel).join(" · ") ||
                t("public.fallback.eligibleRegions")}
            </EvidenceField>
            <EvidenceField label={t("public.field.firstTerm")}>
              {offer.term}
            </EvidenceField>
            <EvidenceField label={t("public.field.renewal")}>
              {offer.renewal}
            </EvidenceField>
            <EvidenceField label={t("public.field.billing")}>
              {offer.billing}
            </EvidenceField>
            <EvidenceField label={t("public.field.starts")}>
              {dateLabel(offer.startDate)}
            </EvidenceField>
            <EvidenceField label={offer.endDateLabel || t("public.field.ends")}>
              {dateLabel(offer.endDate)}
            </EvidenceField>
            <EvidenceField label={t("public.field.datePrecision")}>
              {tx(offer.datePrecision) || t("public.fallback.notStated")}
              {offer.datePrecision !== "instant" &&
                t("public.detail.noCountdown")}
            </EvidenceField>
          </dl>
          {offer.limitations.length > 0 && (
            <div className="limitations">
              <h3>{t("public.detail.keepInMind")}</h3>
              <ul>
                {offer.limitations.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
        <section className="source-panel">
          <span className="eyebrow">{t("public.detail.sourceEyebrow")}</span>
          <h2>{t("public.detail.sourcesTitle")}</h2>
          <dl>
            <EvidenceField label={t("public.field.originalSource")}>
              <ExternalLink href={offer.sourceUrl}>
                {hostname(offer.sourceUrl)}
              </ExternalLink>
            </EvidenceField>
            <EvidenceField label={t("public.field.sourceChecked")}>
              {dateLabel(offer.verifiedAt, true)}
            </EvidenceField>
            <EvidenceField label={t("public.field.verificationNotes")}>
              {offer.verificationNotes}
            </EvidenceField>
            <EvidenceField label={t("public.field.merchantTerms")}>
              {offer.termsUrl ? (
                <ExternalLink href={offer.termsUrl}>
                  {t("public.detail.readTerms")}
                </ExternalLink>
              ) : (
                t("public.fallback.termsUrl")
              )}
            </EvidenceField>
            <EvidenceField label={t("public.field.merchantWebsite")}>
              <ExternalLink href={offer.website}>
                {hostname(offer.website)}
              </ExternalLink>
            </EvidenceField>
          </dl>
          <p className="small muted">
            <CalendarDays size={14} /> {t("public.detail.checkCaution")}
          </p>
          <Link href="/methodology" className="text-link">
            {t("public.detail.verificationRules")} <ArrowUpRight size={14} />
          </Link>
        </section>
      </div>
      <section className="detail-context">
        <Link href={`/compare?offer=${encodeURIComponent(offer.id)}`}>
          <span className="eyebrow">{t("public.detail.yearsEyebrow")}</span>
          <h3>{t("public.detail.yearsTitle")}</h3>
          <p>
            {offer.history.length
              ? t(
                  offer.history.length === 1
                    ? "public.detail.historyOne"
                    : "public.detail.historyMany",
                  { count: offer.history.length }
                )
              : t("public.detail.noHistoryEvidence")}
          </p>
          <span className="text-link">
            {t("public.compare.metaTitle")} <ArrowUpRight size={15} />
          </span>
        </Link>
        <Link href={`/regions?offer=${encodeURIComponent(offer.id)}`}>
          <span className="eyebrow">{t("public.detail.regionsEyebrow")}</span>
          <h3>{t("public.detail.regionsTitle")}</h3>
          <p>
            {offer.regionalPrices.length
              ? t(
                  offer.regionalPrices.length === 1
                    ? "public.detail.regionalOne"
                    : "public.detail.regionalMany",
                  { count: offer.regionalPrices.length }
                )
              : t("public.detail.noRegionalEvidence")}
          </p>
          <span className="text-link">
            {t("public.detail.regionComparison")} <ArrowUpRight size={15} />
          </span>
        </Link>
      </section>
      <FeedbackForm offerId={offer.id} />
    </div>
  );
}
