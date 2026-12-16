import type { Offer } from "@shared/atlas";
import { useUrlState, CURRENT_YEAR } from "@/lib/atlas-utils";
import { useI18n } from "@/contexts/LocaleContext";
import { BrandMark } from "./Primitives";

export function useSelectedOffer(offers: Offer[]) {
  const { params, update } = useUrlState();
  const requested = params.get("offer");
  const offer =
    offers.find(o => o.id === requested) ||
    offers.find(o => o.year === CURRENT_YEAR) ||
    offers[0];
  return {
    offer,
    update: (id: string) => update("offer", id),
    missing: Boolean(requested && !offers.some(o => o.id === requested)),
  };
}
export default function OfferSelector({
  offers,
  selected,
  onChange,
}: {
  offers: Offer[];
  selected: Offer;
  onChange: (id: string) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="offer-selector">
      <div>
        <span className="eyebrow">{t("public.selector.eyebrow")}</span>
        <label htmlFor="compare-offer">{t("public.selector.label")}</label>
      </div>
      <div className="offer-selector-input">
        <BrandMark brand={selected.brand} color={selected.color} />
        <select
          id="compare-offer"
          value={selected.id}
          onChange={e => onChange(e.target.value)}
        >
          {offers.map(offer => (
            <option key={offer.id} value={offer.id}>
              {offer.brand} — {offer.year} · {offer.title}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
