import { useState } from "react";
import { Link } from "wouter";
import { ArrowUpRight, Globe2, Info } from "lucide-react";
import type { Offer, RegionalPrice } from "@shared/atlas";
import { useCatalog, useFx, type FxData } from "@/lib/atlas-api";
import { dateLabel, money } from "@/lib/atlas-utils";
import { useI18n } from "@/contexts/LocaleContext";
import { PageHeading, PageMeta } from "@/components/atlas/Layout";
import {
  EmptyState,
  ErrorState,
  EvidenceField,
  ExternalLink,
  Loading,
} from "@/components/atlas/Primitives";
import OfferSelector, {
  useSelectedOffer,
} from "@/components/atlas/OfferSelector";
import {
  RegionOverview,
  regionBucket,
} from "@/components/atlas/CatalogOverview";

function convert(
  price: RegionalPrice,
  currency: string,
  fx: FxData | undefined
) {
  if (
    price.price === null ||
    !Number.isFinite(price.price) ||
    !fx ||
    fx.status !== "live" ||
    !fx.date
  )
    return null;
  const source = price.currency === "EUR" ? 1 : fx.rates[price.currency];
  const target = currency === "EUR" ? 1 : fx.rates[currency];
  return source > 0 &&
    target > 0 &&
    Number.isFinite(source) &&
    Number.isFinite(target)
    ? (price.price / source) * target
    : null;
}
function RegionView({ offers }: { offers: Offer[] }) {
  const { t, regionLabel } = useI18n();
  const { offer, update, missing } = useSelectedOffer(offers);
  const [currency, setCurrency] = useState("");
  const fx = useFx();
  if (!offer)
    return (
      <EmptyState title={t("public.regions.emptyTitle")}>
        <p>{t("public.regions.emptyBody")}</p>
      </EmptyState>
    );
  const regions = [
    ...new Set([
      "US",
      "UK",
      "EU",
      ...offer.regionalPrices.map(price => regionBucket(price.region)),
    ]),
  ];
  const fxAvailable = fx.data?.status === "live" && Boolean(fx.data.date);
  const regionName = (region: string) =>
    ["US", "UK", "EU"].includes(region)
      ? t(`public.regions.name.${region}`)
      : regionLabel(region);
  return (
    <>
      <RegionOverview offers={offers} onSelect={update} />
      <div id="comparison-detail" className="comparison-detail-heading">
        <h2>{t("public.overview.detailTitle")}</h2>
      </div>
      <OfferSelector offers={offers} selected={offer} onChange={update} />
      {missing && <p className="notice">{t("public.regions.missing")}</p>}
      <div className="fx-toolbar">
        <div>
          <Globe2 size={20} />
          <div>
            <strong>{t("public.regions.originalFirst")}</strong>
            <p>{t("public.regions.conversionIntro")}</p>
          </div>
        </div>
        <label>
          {t("public.regions.displayReference")}
          <select value={currency} onChange={e => setCurrency(e.target.value)}>
            <option value="">{t("public.regions.originalOnly")}</option>
            <option value="USD">{t("public.currency.USD")}</option>
            <option value="GBP">{t("public.currency.GBP")}</option>
            <option value="EUR">{t("public.currency.EUR")}</option>
          </select>
        </label>
      </div>
      {currency && (
        <div className="fx-source">
          {fx.isPending ? (
            <p role="status">{t("public.regions.fxLoading")}</p>
          ) : fx.isError ? (
            <ErrorState error={fx.error} retry={fx.refetch} />
          ) : fxAvailable ? (
            <p>
              {t("public.regions.ecbVia")}{" "}
              <ExternalLink href="https://frankfurter.dev/">
                Frankfurter
              </ExternalLink>{" "}
              · {dateLabel(fx.data!.date)} · {t("public.regions.eurBase")} ·{" "}
              <ExternalLink href={fx.data!.sourceUrl}>
                {t("public.regions.sourceData")}
              </ExternalLink>
              {t("public.regions.fxCaution")}
            </p>
          ) : (
            <div>
              <p>{t("public.regions.fxUnavailable")}</p>
              <button className="text-link" onClick={() => fx.refetch()}>
                {t("public.regions.fxRetry")}
              </button>
            </div>
          )}
        </div>
      )}
      <div className="regional-grid">
        {regions.map(region => {
          const prices = offer.regionalPrices.filter(
            price => regionBucket(price.region) === region
          );
          return (
            <section className="regional-card" key={region}>
              <div className="region-card-top">
                <span className="region-monogram">{region}</span>
                <h2>{regionName(region)}</h2>
              </div>
              {prices.length ? (
                prices.map((price, index) => {
                  const reference = currency
                    ? convert(price, currency, fx.data)
                    : null;
                  return (
                    <div
                      className="regional-quote"
                      key={`${price.region}-${price.plan}-${index}`}
                    >
                      <span className="eyebrow">
                        {regionLabel(price.region)} · {price.currency}
                      </span>
                      <h3>
                        {price.priceLabel ||
                          (price.price === null
                            ? t("public.regions.amountUnconfirmed")
                            : money(price.price, price.currency))}
                      </h3>
                      {price.normalizationNotes && (
                        <p className="notice">{price.normalizationNotes}</p>
                      )}
                      {currency && (
                        <p className="converted-price">
                          {reference !== null
                            ? t("public.regions.referenceAmount", {
                                amount: money(reference, currency),
                              })
                            : t("public.regions.noConversion")}
                        </p>
                      )}
                      <dl>
                        <EvidenceField label={t("public.field.planProduct")}>
                          {price.plan}
                        </EvidenceField>
                        <EvidenceField label={t("public.field.billingPeriod")}>
                          {price.billing}
                        </EvidenceField>
                        <EvidenceField label={t("public.field.tax")}>
                          {price.tax}
                        </EvidenceField>
                        <EvidenceField label={t("public.field.eligibility")}>
                          {price.eligibility}
                        </EvidenceField>
                        <EvidenceField label={t("public.field.comparability")}>
                          {price.comparabilityNote}
                        </EvidenceField>
                        <EvidenceField label={t("public.field.sourceChecked")}>
                          {dateLabel(price.verifiedAt, true)}
                        </EvidenceField>
                      </dl>
                      <ExternalLink href={price.sourceUrl}>
                        {t("public.regions.seeSource")}
                      </ExternalLink>
                    </div>
                  );
                })
              ) : (
                <div className="region-no-quote">
                  <span>—</span>
                  <h3>{t("public.regions.noQuote")}</h3>
                  <p>
                    {t("public.regions.noQuoteBody", {
                      region: regionName(region),
                    })}
                  </p>
                  <ExternalLink href={offer.sourceUrl}>
                    {t("public.regions.checkSource")}
                  </ExternalLink>
                </div>
              )}
            </section>
          );
        })}
      </div>
      <div className="comparison-footnote">
        <Info size={18} />
        <p>{t("public.regions.footnote")}</p>
      </div>
      <Link
        href={`/deals/${encodeURIComponent(offer.id)}`}
        className="text-link"
      >
        {t("public.regions.returnEvidence", { brand: offer.brand })}{" "}
        <ArrowUpRight size={15} />
      </Link>
    </>
  );
}
export default function RegionsPage() {
  const { t } = useI18n();
  const catalog = useCatalog();
  return (
    <div className="page-width page-padded">
      <PageMeta
        title={t("public.regions.metaTitle")}
        description={t("public.regions.metaDescription")}
      />
      <PageHeading
        eyebrow={t("public.regions.eyebrow")}
        title={t("public.regions.title")}
      >
        <p>
          {t("public.regions.introFirst")}
          <br />
          {t("public.regions.introSecond")}
        </p>
      </PageHeading>
      {catalog.isPending ? (
        <Loading />
      ) : catalog.isError ? (
        <ErrorState error={catalog.error} retry={catalog.refetch} />
      ) : (
        <RegionView
          offers={[...catalog.data.offers].sort(
            (a, b) =>
              Number(b.regionalPrices.length > 0) -
              Number(a.regionalPrices.length > 0)
          )}
        />
      )}
    </div>
  );
}
