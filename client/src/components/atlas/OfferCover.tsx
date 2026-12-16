import { useState } from "react";
import type { Offer } from "@shared/atlas";
import { useI18n } from "@/contexts/LocaleContext";
import { hostname } from "@/lib/atlas-utils";
import { BrandMark, ExternalLink } from "./Primitives";

export default function OfferCover({
  offer,
  variant,
}: {
  offer: Offer;
  variant: "thumbnail" | "card" | "expanded";
}) {
  const { t, tx } = useI18n();
  const [failedSrc, setFailedSrc] = useState("");
  const cover = offer.cover;
  if (!cover || failedSrc === cover.src)
    return variant === "card" ? null : (
      <BrandMark
        brand={offer.brand}
        color={offer.color}
        large={variant === "expanded"}
      />
    );
  return (
    <figure className={`offer-cover offer-cover-${variant}`}>
      <img
        src={cover.src}
        alt={
          cover.alt
            ? tx(cover.alt)
            : t("public.cover.alt", { brand: offer.brand })
        }
        width={cover.width}
        height={cover.height}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(cover.src)}
      />
      {variant === "expanded" && (
        <figcaption>
          <ExternalLink href={cover.pageUrl}>
            {t("public.cover.source", { domain: hostname(cover.pageUrl) })}
          </ExternalLink>
          {!cover.fromCampaignPage && (
            <span>{t("public.cover.brandHomepage")}</span>
          )}
        </figcaption>
      )}
    </figure>
  );
}
