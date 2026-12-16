import { Link } from "wouter";
import { effectiveStatus, type Offer } from "@shared/atlas";
import { useI18n } from "@/contexts/LocaleContext";
import { dateLabel, hostname, money } from "@/lib/atlas-utils";
import { CopyCode, EvidenceField, ExternalLink } from "./Primitives";
import OfferCover from "./OfferCover";

export default function OfferQuickView({
  offer,
  id,
}: {
  offer: Offer;
  id: string;
}) {
  const { t, tx, regionLabel } = useI18n();
  const history = [...offer.history].sort((a, b) => b.year - a.year);
  const status = effectiveStatus(offer);
  return (
    <div id={id} className="offer-quick-view">
      <h3>{t("public.quick.title", { brand: offer.brand })}</h3>
      <OfferCover offer={offer} variant="expanded" />
      {status === "unconfirmed" && (
        <p className="notice">
          {t("public.detail.watchDisclaimer")}{" "}
          {!offer.normalizationNotes && t("public.detail.unresolved")}
        </p>
      )}
      {status === "expired" && (
        <p className="notice">{t("public.detail.expiredDisclaimer")}</p>
      )}
      <dl className="quick-evidence">
        <EvidenceField label={t("public.field.publishedPrice")}>
          {offer.priceLabel || t("public.fallback.price")}
        </EvidenceField>
        <EvidenceField label={t("public.field.billing")}>
          {offer.billing}
        </EvidenceField>
        <EvidenceField label={t("public.field.renewal")}>
          {offer.renewal}
        </EvidenceField>
        <EvidenceField label={t("public.field.firstTerm")}>
          {offer.term}
        </EvidenceField>
        <EvidenceField label={t("public.field.regions")}>
          {offer.regions.map(regionLabel).join(" · ") ||
            t("public.fallback.eligibleRegions")}
        </EvidenceField>
        <EvidenceField label={t("public.field.starts")}>
          {dateLabel(offer.startDate)}
        </EvidenceField>
        <EvidenceField label={offer.endDateLabel || t("public.field.ends")}>
          {dateLabel(offer.endDate)}
        </EvidenceField>
        <EvidenceField label={t("public.field.datePrecision")}>
          {tx(offer.datePrecision) || t("public.fallback.notStated")}
          {offer.datePrecision !== "instant" && t("public.detail.noCountdown")}
        </EvidenceField>
        <EvidenceField label={t("public.field.sourceChecked")}>
          {dateLabel(offer.verifiedAt, true)}
        </EvidenceField>
        <EvidenceField label={t("public.field.verificationNotes")}>
          {offer.verificationNotes}
        </EvidenceField>
      </dl>
      {offer.code && (
        <div className="quick-code">
          <strong>{t("public.detail.merchantCode")}</strong>
          <CopyCode code={offer.code} />
        </div>
      )}
      {offer.normalizationNotes && (
        <p className="notice">{offer.normalizationNotes}</p>
      )}
      {offer.limitations.length > 0 && (
        <div>
          <h4>{t("public.detail.keepInMind")}</h4>
          <ul>
            {offer.limitations.map((note, index) => (
              <li key={index}>{note}</li>
            ))}
          </ul>
        </div>
      )}
      <h4>{t("public.quick.stepsTitle")}</h4>
      <ol>
        <li>{t("public.quick.checkConditions")}</li>
        {offer.code && <li>{t("public.quick.copyStep")}</li>}
        <li>{t("public.quick.checkoutStep")}</li>
      </ol>
      <div className="quick-links">
        <ExternalLink href={offer.sourceUrl}>
          {t("public.field.originalSource")} · {hostname(offer.sourceUrl)}
        </ExternalLink>
        {offer.termsUrl ? (
          <ExternalLink href={offer.termsUrl}>
            {t("public.detail.readTerms")}
          </ExternalLink>
        ) : (
          <span className="muted">{t("public.fallback.termsUrl")}</span>
        )}
        <Link href={`/deals/${encodeURIComponent(offer.id)}`}>
          {t("public.quick.deepLink")}
        </Link>
      </div>
      <h4>{t("public.quick.historyTitle")}</h4>
      {history.length ? (
        <div className="evidence-table-wrap">
          <table className="evidence-table">
            <thead>
              <tr>
                <th>{t("public.filter.year")}</th>
                <th>{t("public.overview.offer")}</th>
                <th>{t("public.field.publishedPrice")}</th>
                <th>{t("public.field.comparability")}</th>
                <th>{t("public.filter.source")}</th>
              </tr>
            </thead>
            <tbody>
              {history.map((record, index) => (
                <tr key={`${record.year}-${index}`}>
                  <td>{record.year}</td>
                  <td>
                    {record.title}
                    <br />
                    {record.discountLabel}
                    <br />
                    <small>{record.billing}</small>
                  </td>
                  <td>
                    {record.priceLabel || t("public.fallback.notPublished")}
                  </td>
                  <td>
                    {t(
                      record.comparable
                        ? "public.compare.comparable"
                        : "public.compare.notComparable"
                    )}
                    <br />
                    <small>{record.comparabilityNote}</small>
                    <br />
                    <small>{record.conditions}</small>
                  </td>
                  <td>
                    <ExternalLink href={record.sourceUrl}>
                      {hostname(record.sourceUrl)}
                    </ExternalLink>
                    <br />
                    <small>{dateLabel(record.verifiedAt, true)}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">{t("public.compare.noHistoryBody")}</p>
      )}
      <h4>{t("public.quick.regionsTitle")}</h4>
      {offer.regionalPrices.length ? (
        <div className="evidence-table-wrap">
          <table className="evidence-table">
            <thead>
              <tr>
                <th>{t("public.filter.region")}</th>
                <th>{t("public.field.publishedPrice")}</th>
                <th>{t("public.field.billingPlan")}</th>
                <th>{t("public.field.tax")}</th>
                <th>{t("public.field.eligibility")}</th>
                <th>{t("public.filter.source")}</th>
              </tr>
            </thead>
            <tbody>
              {offer.regionalPrices.map((price, index) => (
                <tr key={`${price.region}-${index}`}>
                  <td>{regionLabel(price.region)}</td>
                  <td>
                    {price.priceLabel ||
                      (price.price === null
                        ? t("public.regions.amountUnconfirmed")
                        : money(price.price, price.currency))}
                    <br />
                    <small>{price.currency}</small>
                    {price.normalizationNotes && (
                      <p className="notice">{price.normalizationNotes}</p>
                    )}
                  </td>
                  <td>
                    {price.plan}
                    <br />
                    {price.billing}
                  </td>
                  <td>{price.tax}</td>
                  <td>
                    {price.eligibility}
                    <br />
                    <small>{price.comparabilityNote}</small>
                  </td>
                  <td>
                    <ExternalLink href={price.sourceUrl}>
                      {hostname(price.sourceUrl)}
                    </ExternalLink>
                    <br />
                    <small>{dateLabel(price.verifiedAt, true)}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">{t("public.detail.noRegionalEvidence")}</p>
      )}
      <p className="small muted">{t("public.quick.evidenceCaution")}</p>
    </div>
  );
}
