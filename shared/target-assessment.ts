import { effectiveStatus, type Track } from "./atlas";

export interface TargetAssessment {
  state: "unset" | "met" | "above" | "unavailable";
  label: string;
  explanation: string;
  reasonCode:
    | "catalog"
    | "manual"
    | "no_evidence"
    | "no_target"
    | "non_live"
    | "trial"
    | "unknown_amount"
    | "currency_mismatch";
  amount: number | null;
  currency: string;
  referenceAt: string | null;
  source: "catalog" | "manual" | null;
}
export function assessTarget(track: Track, now = new Date()): TargetAssessment {
  const base: TargetAssessment = {
    state: "unavailable",
    label: "Cannot assess yet",
    explanation: "No usable price evidence has been recorded.",
    reasonCode: "no_evidence",
    amount: null,
    currency: track.currency,
    referenceAt: null,
    source: null,
  };
  if (track.targetPrice === null)
    return {
      ...base,
      state: "unset",
      label: "No target set",
      explanation:
        "Set a target using the same billing period, quantity and tax basis as the quoted amount.",
      reasonCode: "no_target",
    };
  const manual = [...track.observations]
    .filter(o => o.type === "manual")
    .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))[0];
  const offer = track.currentOffer;
  const useManual = Boolean(
    manual &&
      (track.mode !== "catalog" ||
        !offer ||
        Date.parse(manual.observedAt) >= Date.parse(offer.verifiedAt))
  );
  let amount: number | null;
  let currency: string | null;
  let referenceAt: string;
  let explanation: string;
  const source = useManual ? "manual" : "catalog";
  if (useManual && manual) {
    amount = manual.amount;
    currency = manual.currency;
    referenceAt = manual.observedAt;
    explanation =
      "Based on your latest user-reported observation, not a merchant verification. Compare the same plan, quantity, billing period and tax basis; no automatic alert is sent.";
  } else {
    if (!offer) return base;
    if (effectiveStatus(offer, now) !== "live")
      return {
        ...base,
        explanation:
          "The catalog offer is not confirmed live. An upcoming, expired or unresolved offer is not used for a target-price claim.",
        reasonCode: "non_live",
      };
    if (offer.priceBasis === "due-today-trial-only")
      return {
        ...base,
        explanation:
          "The zero amount is due today for a trial, not the ongoing subscription price. It cannot establish that a purchase target was met.",
        reasonCode: "trial",
      };
    amount = offer.price;
    currency = offer.currency;
    referenceAt = offer.verifiedAt;
    explanation = `Based on the published catalog quote, not a fresh checkout. Target uses this exact billing basis: ${offer.billing} Verify taxes and eligibility; no automatic alert is sent.`;
  }
  if (amount === null || !Number.isFinite(amount) || !currency)
    return {
      ...base,
      explanation:
        "A numeric payable amount has not been confirmed. An advertised monthly equivalent is not substituted for an unknown annual invoice.",
      reasonCode: "unknown_amount",
    };
  if (currency !== track.currency)
    return {
      ...base,
      amount,
      currency,
      referenceAt,
      source,
      explanation: `The latest evidence is in ${currency}, while your target is in ${track.currency}. No FX conversion is used to claim that a target was met.`,
      reasonCode: "currency_mismatch",
    };
  const met = amount <= track.targetPrice;
  return {
    state: met ? "met" : "above",
    label: met
      ? "Recorded amount meets target"
      : "Recorded amount above target",
    explanation,
    reasonCode: source,
    amount,
    currency,
    referenceAt,
    source,
  };
}
