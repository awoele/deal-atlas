import { useI18n } from "@/contexts/LocaleContext";
import { useEffect, useState, type FormEvent } from "react";
import { Plus, Link2, BookOpen } from "lucide-react";
import { toast } from "sonner";
import { useAddTrack, useCatalog } from "@/lib/atlas-api";
import { safeUrl } from "@/lib/atlas-utils";
import { ErrorState } from "./Primitives";

export default function AddTrackForm() {
  const { t } = useI18n();
  const [mode, setMode] = useState<"catalog" | "external">("catalog");
  const catalog = useCatalog();
  const [offerId, setOfferId] = useState("");
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [target, setTarget] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [provider, setProvider] = useState<"amazon" | "shopify" | "other">(
    "amazon"
  );
  const [validation, setValidation] = useState("");
  const add = useAddTrack();
  useEffect(() => {
    const selected = catalog.data?.offers.find(o => o.id === offerId);
    if (selected?.currency) setCurrency(selected.currency);
  }, [offerId, catalog.data]);
  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    setValidation("");
    const targetPrice = target.trim() === "" ? null : Number(target);
    if (
      targetPrice !== null &&
      (!Number.isFinite(targetPrice) || targetPrice < 0 || targetPrice > 1e9)
    ) {
      setValidation("private.add.targetInvalid");
      return;
    }
    if (mode === "catalog" && !offerId) {
      setValidation("private.add.selectFirst");
      return;
    }
    if (mode === "external" && !safeUrl(url)) {
      setValidation("private.add.urlInvalid");
      return;
    }
    add.mutate(
      {
        ...(mode === "catalog"
          ? { offerId, provider: "catalog" as const }
          : { url: url.trim(), provider }),
        ...(label.trim() ? { label: label.trim() } : {}),
        targetPrice,
        currency: currency.toUpperCase(),
      },
      {
        onSuccess: () => {
          setLabel("");
          setTarget("");
          setUrl("");
          toast.success(t("private.add.added"), {
            description:
              mode === "external"
                ? t("private.add.savedManual")
                : t("private.add.savedCatalog"),
          });
        },
      }
    );
  };
  return (
    <section className="add-track-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">{t("private.add.eyebrow")}</span>
          <h2>{t("private.add.title")}</h2>
        </div>
        <Plus size={25} strokeWidth={1.3} />
      </div>
      <div
        className="segmented-control"
        aria-label={t("private.add.sourceAria")}
      >
        <button
          className={mode === "catalog" ? "selected" : ""}
          onClick={() => {
            setMode("catalog");
            add.reset();
          }}
        >
          <BookOpen size={15} />
          {t("private.add.fromCatalog")}
        </button>
        <button
          className={mode === "external" ? "selected" : ""}
          onClick={() => {
            setMode("external");
            add.reset();
          }}
        >
          <Link2 size={15} />
          {t("private.add.fromUrl")}
        </button>
      </div>
      <form className="track-add-form" onSubmit={submit}>
        {mode === "catalog" ? (
          <div className="form-full">
            <label htmlFor="track-offer">{t("private.add.offer")}</label>
            {catalog.isError ? (
              <ErrorState error={catalog.error} retry={catalog.refetch} />
            ) : (
              <select
                required
                id="track-offer"
                value={offerId}
                onChange={e => setOfferId(e.target.value)}
                disabled={catalog.isPending}
              >
                <option value="">
                  {catalog.isPending
                    ? t("private.add.loading")
                    : t("private.add.chooseOffer")}
                </option>
                {catalog.data?.offers.map(o => (
                  <option value={o.id} key={o.id}>
                    {o.brand} — {o.title} ({o.year})
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : (
          <>
            <label className="form-full">
              {t("private.add.url")}
              <input
                required
                type="url"
                maxLength={2048}
                value={url}
                onChange={e => setUrl(e.target.value)}
                placeholder={t("private.add.urlPlaceholder")}
              />
            </label>
            <label>
              {t("private.add.provider")}
              <select
                value={provider}
                onChange={e => setProvider(e.target.value as typeof provider)}
              >
                <option value="amazon">Amazon</option>
                <option value="shopify">{t("private.add.shopify")}</option>
                <option value="other">{t("private.add.other")}</option>
              </select>
            </label>
          </>
        )}
        <label className={mode === "catalog" ? "form-full" : ""}>
          {t("private.add.label")}
          <input
            maxLength={160}
            value={label}
            onChange={e => setLabel(e.target.value)}
            placeholder={t("private.add.labelPlaceholder")}
          />
        </label>
        <label>
          {t("private.add.target")}
          <input
            type="number"
            min="0"
            max="1000000000"
            step="0.01"
            inputMode="decimal"
            value={target}
            onChange={e => setTarget(e.target.value)}
            placeholder={t("private.add.targetPlaceholder")}
          />
        </label>
        <label>
          {t("private.add.currency")}
          <select value={currency} onChange={e => setCurrency(e.target.value)}>
            {[...new Set(["USD", "GBP", "EUR", "CAD", "AUD", currency])].map(
              c => (
                <option key={c}>{c}</option>
              )
            )}
          </select>
        </label>
        <div className="form-full form-submit-row">
          <p>
            {mode === "catalog"
              ? t("private.add.catalogBoundary")
              : provider === "other"
                ? t("private.add.manualBoundary")
                : t("private.add.authorizationBoundary")}
          </p>
          <button
            className="button button-primary"
            disabled={add.isPending || (mode === "catalog" && !catalog.data)}
          >
            <Plus size={16} />
            {add.isPending ? t("private.add.adding") : t("private.add.submit")}
          </button>
        </div>
        {validation && (
          <p className="form-full field-error" role="alert">
            {t(validation)}
          </p>
        )}
        {add.isError && (
          <div className="form-full">
            <ErrorState error={add.error} retry={() => submit()} />
          </div>
        )}
      </form>
    </section>
  );
}
