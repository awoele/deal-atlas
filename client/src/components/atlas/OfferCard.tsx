import { Link } from "wouter";
import { ArrowRight, BookmarkPlus, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import type { Offer } from "@shared/atlas";
import { effectiveStatus } from "@shared/atlas";
import { useAddTrack, errorMessage } from "@/lib/atlas-api";
import { dateLabel, hostname } from "@/lib/atlas-utils";
import { useI18n } from "@/contexts/LocaleContext";
import { BrandMark, CopyCode, ExternalLink, Status } from "./Primitives";
import OfferCover from "./OfferCover";

export function TrackOfferButton({
  offer,
  compact = false,
}: {
  offer: Offer;
  compact?: boolean;
}) {
  const { t, tx, langPath } = useI18n();
  const add = useAddTrack();
  const handleAdd = () =>
    add.mutate(
      { offerId: offer.id, provider: "catalog" },
      {
        onSuccess: () =>
          toast.success(t("public.track.saved", { brand: offer.brand }), {
            description: t("public.track.savedDescription"),
            action: {
              label: t("public.track.view"),
              onClick: () => {
                window.location.href = langPath("/watchlist");
              },
            },
          }),
        onError: e => toast.error(tx(errorMessage(e))),
      }
    );
  return (
    <button
      onClick={handleAdd}
      disabled={add.isPending}
      className={compact ? "icon-button save-offer" : "button button-outline"}
      aria-label={t("public.track.saveAria", { brand: offer.brand })}
      title={t("public.track.saveTitle")}
    >
      {compact ? (
        <BookmarkPlus size={18} />
      ) : (
        <>
          <BookmarkPlus size={16} />
          {t(add.isPending ? "public.action.saving" : "public.track.add")}
        </>
      )}
    </button>
  );
}
export default function OfferCard({
  offer,
  onToggle,
  expanded = false,
  controlsId,
}: {
  offer: Offer;
  onToggle?: () => void;
  expanded?: boolean;
  controlsId?: string;
}) {
  const { t, categoryLabel, regionLabel } = useI18n();
  const status = effectiveStatus(offer);
  return (
    <article
      className={`offer-card ${status === "unconfirmed" ? "offer-unconfirmed" : ""}`}
    >
      <OfferCover offer={offer} variant="card" />
      <div className="offer-top">
        <BrandMark brand={offer.brand} color={offer.color} />
        <div className="offer-brand">
          <h3>
            {onToggle ? (
              <button
                className="card-brand-toggle"
                onClick={onToggle}
                aria-expanded={expanded}
                aria-controls={controlsId}
              >
                {offer.brand}
              </button>
            ) : (
              <Link href={`/deals/${encodeURIComponent(offer.id)}`}>
                {offer.brand}
              </Link>
            )}
          </h3>
          <span>{categoryLabel(offer.category)}</span>
        </div>
        <TrackOfferButton offer={offer} compact />
      </div>
      <div className="offer-status-row">
        <Status offer={offer} />
        <span className="year-label">{offer.year}</span>
      </div>
      {onToggle ? (
        <button
          className="offer-title card-title-toggle"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={controlsId}
        >
          <h4>{offer.discountLabel || offer.title}</h4>
        </button>
      ) : (
        <Link
          href={`/deals/${encodeURIComponent(offer.id)}`}
          className="offer-title"
        >
          <h4>{offer.discountLabel || offer.title}</h4>
        </Link>
      )}
      <p className="offer-description">{offer.title || offer.description}</p>
      <div className="offer-price">
        <strong>{offer.priceLabel || t("public.fallback.price")}</strong>
        {offer.billing && <span>{offer.billing}</span>}
      </div>
      <div className="offer-facts">
        <span>
          {offer.regions.map(regionLabel).join(" · ") ||
            t("public.fallback.region")}
        </span>
        <span>
          {offer.endDate
            ? `${offer.endDateLabel || t("public.field.ends")} ${dateLabel(offer.endDate)}`
            : t("public.fallback.endDate")}
        </span>
        <span>
          {t("public.home.catalogChecked", {
            date: dateLabel(offer.verifiedAt),
          })}
        </span>
      </div>
      {offer.code && <CopyCode code={offer.code} />}
      <div className="offer-bottom">
        <ExternalLink href={offer.sourceUrl}>
          {hostname(offer.sourceUrl)}
        </ExternalLink>
        {onToggle ? (
          <button
            className="offer-details card-expand-toggle"
            onClick={onToggle}
            aria-expanded={expanded}
            aria-controls={controlsId}
          >
            {t(expanded ? "public.quick.collapse" : "public.quick.expand")}{" "}
            <ChevronDown size={16} />
          </button>
        ) : (
          <Link
            href={`/deals/${encodeURIComponent(offer.id)}`}
            className="offer-details"
            aria-label={t("public.card.detailsAria", { brand: offer.brand })}
          >
            <ArrowRight size={18} />
          </Link>
        )}
      </div>
    </article>
  );
}
