import { useI18n } from "@/contexts/LocaleContext";
import { useState, type FormEvent } from "react";
import { Link } from "wouter";
import {
  Check,
  ChevronDown,
  Edit3,
  PencilLine,
  RotateCw,
  Trash2,
  X,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import type { Track } from "@shared/atlas";
import { assessTarget } from "@shared/target-assessment";
import { atlasFetch, errorMessage, usePrivateMutation } from "@/lib/atlas-api";
import { dateLabel, hostname, money } from "@/lib/atlas-utils";
import { ErrorState, ExternalLink } from "./Primitives";

interface TrackPatch {
  label: string;
  targetPrice: number | null;
  currency: string;
}
function EditTrack({ track, close }: { track: Track; close: () => void }) {
  const { t } = useI18n();
  const [label, setLabel] = useState(track.label);
  const [target, setTarget] = useState(
    track.targetPrice === null ? "" : String(track.targetPrice)
  );
  const [currency, setCurrency] = useState(track.currency);
  const edit = usePrivateMutation<TrackPatch, { track: Track }>(
    body =>
      atlasFetch(`/api/tracks/${encodeURIComponent(track.id)}`, {
        method: "PATCH",
        body,
        private: true,
      }),
    "tracks"
  );
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const amount = target.trim() === "" ? null : Number(target);
    if (
      amount !== null &&
      (!Number.isFinite(amount) || amount < 0 || amount > 1e9)
    ) {
      toast.error(t("private.track.targetInvalid"));
      return;
    }
    edit.mutate(
      {
        label: label.trim(),
        targetPrice: amount,
        currency: currency.toUpperCase(),
      },
      {
        onSuccess: () => {
          toast.success(t("private.track.updated"));
          close();
        },
      }
    );
  };
  return (
    <form className="track-edit-form" onSubmit={submit}>
      <label>
        {t("private.track.label")}{" "}
        <input
          value={label}
          onChange={e => setLabel(e.target.value)}
          required
          maxLength={150}
        />
      </label>
      <label>
        {t("private.track.target")}{" "}
        <input
          type="number"
          step="0.01"
          min="0"
          max="1000000000"
          value={target}
          onChange={e => setTarget(e.target.value)}
          placeholder={t("private.track.noTargetPlaceholder")}
        />
      </label>
      <label>
        {t("private.common.currency")}{" "}
        <input
          pattern="[A-Za-z]{3}"
          minLength={3}
          maxLength={3}
          required
          value={currency}
          onChange={e => setCurrency(e.target.value.toUpperCase())}
          aria-label={t("private.track.currencyAria")}
        />
      </label>
      <div className="inline-actions">
        <button
          className="button button-primary button-small"
          disabled={edit.isPending}
        >
          <Check size={14} />
          {edit.isPending
            ? t("private.common.saving")
            : t("private.common.save")}
        </button>
        <button
          type="button"
          className="button button-outline button-small"
          onClick={close}
        >
          {t("private.common.cancel")}{" "}
        </button>
      </div>
      {edit.isError && <ErrorState error={edit.error} retry={() => submit()} />}
    </form>
  );
}
function ObservationForm({
  track,
  close,
}: {
  track: Track;
  close: () => void;
}) {
  const { t } = useI18n();
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(track.currency || "USD");
  const [note, setNote] = useState("");
  const [sourceUrl, setSourceUrl] = useState(track.url);
  const observe = usePrivateMutation<
    { amount: number; currency: string; note: string; sourceUrl?: string },
    { track: Track }
  >(
    body =>
      atlasFetch(`/api/tracks/${encodeURIComponent(track.id)}/observations`, {
        method: "POST",
        body,
        private: true,
      }),
    "tracks"
  );
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const value = Number(amount);
    if (
      amount.trim() === "" ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > 1e9
    ) {
      toast.error(t("private.track.amountInvalid"));
      return;
    }
    observe.mutate(
      {
        amount: value,
        currency: currency.toUpperCase(),
        note: note.trim(),
        ...(sourceUrl.trim() ? { sourceUrl: sourceUrl.trim() } : {}),
      },
      {
        onSuccess: () => {
          toast.success(t("private.track.observationSaved"));
          close();
        },
      }
    );
  };
  return (
    <form className="observation-form" onSubmit={submit}>
      <div className="form-full">
        <span className="eyebrow">{t("private.track.manualEyebrow")}</span>
        <h4>{t("private.track.manualTitle")}</h4>
        <p className="small muted">{t("private.track.manualDescription")}</p>
      </div>
      <label>
        {t("private.track.observedAmount")}
        <input
          type="number"
          inputMode="decimal"
          min="0"
          max="1000000000"
          step="0.01"
          required
          value={amount}
          onChange={e => setAmount(e.target.value)}
          placeholder="0.00"
        />
      </label>
      <label>
        {t("private.common.currency")}{" "}
        <input
          pattern="[A-Za-z]{3}"
          required
          minLength={3}
          maxLength={3}
          value={currency}
          onChange={e => setCurrency(e.target.value.toUpperCase())}
        />
      </label>
      <label className="form-full">
        {t("private.track.observedNote")}
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          required
          minLength={3}
          maxLength={1200}
          rows={2}
          placeholder={t("private.track.observedPlaceholder")}
        />
      </label>
      <label className="form-full">
        {t("private.track.sourceUrl")}
        <input
          type="url"
          maxLength={2048}
          value={sourceUrl}
          onChange={e => setSourceUrl(e.target.value)}
        />
      </label>
      <div className="form-full inline-actions">
        <button
          className="button button-primary button-small"
          disabled={observe.isPending}
        >
          {observe.isPending
            ? t("private.common.saving")
            : t("private.track.saveObservation")}
        </button>
        <button
          type="button"
          className="button button-outline button-small"
          onClick={close}
        >
          {t("private.common.cancel")}{" "}
        </button>
      </div>
      {observe.isError && (
        <div className="form-full">
          <ErrorState error={observe.error} retry={() => submit()} />
        </div>
      )}
    </form>
  );
}
export default function TrackCard({ track }: { track: Track }) {
  const { t, tx } = useI18n();
  const [editing, setEditing] = useState(false);
  const [observing, setObserving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const check = usePrivateMutation<
    void,
    { track: Track; changed: boolean; message: string }
  >(
    () =>
      atlasFetch(`/api/tracks/${encodeURIComponent(track.id)}/check`, {
        method: "POST",
        body: {},
        private: true,
      }),
    "tracks"
  );
  const remove = usePrivateMutation<void, { ok: boolean }>(
    () =>
      atlasFetch(`/api/tracks/${encodeURIComponent(track.id)}`, {
        method: "DELETE",
        private: true,
      }),
    "tracks"
  );
  const statusLabel =
    track.status === "catalog_following"
      ? t("private.track.statusCatalog")
      : track.status === "needs_authorization"
        ? t("private.track.statusAuthorization")
        : t("private.track.statusManual");
  const observations = [...track.observations].sort(
    (a, b) =>
      new Date(b.observedAt).getTime() - new Date(a.observedAt).getTime()
  );
  const targetAssessment = assessTarget(track);
  const catalogObservationNote = (note: string) => {
    const snapshot =
      /^Published catalog snapshot \((live|upcoming|unconfirmed|expired)\)\. Merchant source reviewed (.+)\. This is not a live checkout check\.$/.exec(
        note
      );
    return snapshot
      ? t("private.track.snapshotNote", {
          status: t(`private.offerStatus.${snapshot[1]}`),
          date: dateLabel(snapshot[2], true),
        })
      : tx(note);
  };
  return (
    <article className="track-card">
      <div className="track-card-header">
        <div>
          <span className={`tracking-status tracking-${track.status}`}>
            <span />
            {statusLabel}
          </span>
          <h3>{track.label}</h3>
          <ExternalLink href={track.url}>{hostname(track.url)}</ExternalLink>
        </div>
        <div className="track-target">
          <span>{t("private.track.targetEyebrow")}</span>
          <strong>
            {track.targetPrice === null
              ? t("private.track.targetUnset")
              : money(track.targetPrice, track.currency)}
          </strong>
        </div>
      </div>
      {track.targetPrice !== null && (
        <div
          className={`target-result target-${targetAssessment.state}`}
          role="status"
        >
          <strong>{t(`private.target.state.${targetAssessment.state}`)}</strong>
          {targetAssessment.amount !== null && (
            <p>
              {money(targetAssessment.amount, targetAssessment.currency)} ·{" "}
              {targetAssessment.source === "manual"
                ? t("private.track.userReported")
                : t("private.track.publishedCatalog")}{" "}
              · {dateLabel(targetAssessment.referenceAt, true)}
            </p>
          )}
          <p>
            {t(`private.target.reason.${targetAssessment.reasonCode}`, {
              billing: tx(track.currentOffer?.billing || ""),
              evidenceCurrency: targetAssessment.currency,
              targetCurrency: track.currency,
            })}
          </p>
        </div>
      )}
      <div className="track-explanation">
        <Info size={16} />
        <div>
          <p>
            {(track.reason && tx(track.reason)) ||
              (track.mode === "catalog"
                ? t("private.track.catalogReason")
                : t("private.track.externalReason"))}
          </p>
          {track.mode !== "catalog" && (
            <strong>{t("private.track.manualBoundary")}</strong>
          )}
          {track.mode === "catalog" && (
            <span className="small">{t("private.track.catalogBoundary")}</span>
          )}
        </div>
      </div>
      {track.currentOffer && (
        <div className="track-current">
          <span>{t("private.track.currentOffer")}</span>
          <Link href={`/deals/${encodeURIComponent(track.currentOffer.id)}`}>
            {track.currentOffer.priceLabel ||
              track.currentOffer.discountLabel ||
              t("private.track.priceUnknown")}
          </Link>
          <span className="small muted">
            {t("private.track.sourceChecked", {
              date: dateLabel(track.currentOffer.verifiedAt),
            })}
          </span>
        </div>
      )}
      <div className="track-timestamps">
        <span>
          {t("private.track.createdAt", { date: dateLabel(track.createdAt) })}
        </span>
        <span>
          {t("private.track.updatedAt", {
            date: dateLabel(track.updatedAt, true),
          })}
        </span>
        <span>
          {track.mode === "catalog"
            ? t("private.track.catalogChecked")
            : t("private.track.lastChecked")}
          :{" "}
          {track.lastCheckedAt
            ? dateLabel(track.lastCheckedAt, true)
            : t("private.track.notChecked")}
        </span>
        {track.lastAttemptAt && (
          <span>
            {t("private.track.lastAttempt", {
              date: dateLabel(track.lastAttemptAt, true),
            })}
          </span>
        )}
      </div>
      <div className="track-actions">
        {track.mode === "catalog" && (
          <button
            className="button button-small button-outline"
            disabled={check.isPending}
            onClick={() =>
              check.mutate(undefined, {
                onSuccess: data =>
                  toast.success(tx(data.message), {
                    description: data.changed
                      ? t("private.track.checkChanged")
                      : t("private.track.checkUnchanged"),
                  }),
                onError: e => toast.error(tx(errorMessage(e))),
              })
            }
          >
            <RotateCw size={14} />
            {check.isPending
              ? t("private.track.checking")
              : t("private.track.check")}
          </button>
        )}
        <button
          className="button button-small button-outline"
          aria-expanded={observing}
          onClick={() => {
            setObserving(!observing);
            setEditing(false);
          }}
        >
          <PencilLine size={14} />
          {t("private.track.observe")}{" "}
        </button>
        <button
          className="button button-small button-quiet"
          aria-expanded={editing}
          onClick={() => {
            setEditing(!editing);
            setObserving(false);
          }}
        >
          <Edit3 size={14} />
          {t("private.track.edit")}{" "}
        </button>
        <button
          className="icon-button delete-track"
          aria-label={t("private.track.deleteAria", { label: track.label })}
          onClick={() => setDeleting(!deleting)}
        >
          <Trash2 size={16} />
        </button>
      </div>
      {check.isError && (
        <ErrorState error={check.error} retry={() => check.mutate()} />
      )}
      {deleting && (
        <div className="delete-confirm" role="alert">
          <p>{t("private.track.deleteConfirm")}</p>
          <button
            className="button button-small button-danger"
            disabled={remove.isPending}
            onClick={() =>
              remove.mutate(undefined, {
                onSuccess: () => toast.success(t("private.track.deleted")),
                onError: e => toast.error(tx(errorMessage(e))),
              })
            }
          >
            {remove.isPending
              ? t("private.track.deleting")
              : t("private.track.delete")}
          </button>
          <button
            className="icon-button"
            aria-label={t("private.track.cancelDeletion")}
            onClick={() => setDeleting(false)}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {editing && <EditTrack track={track} close={() => setEditing(false)} />}
      {observing && (
        <ObservationForm track={track} close={() => setObserving(false)} />
      )}
      <details className="observations">
        <summary>
          {t("private.track.evidence")}{" "}
          <span>
            {t(
              observations.length === 1
                ? "private.common.recordOne"
                : "private.common.recordMany",
              { count: observations.length }
            )}
            <ChevronDown size={14} />
          </span>
        </summary>
        {observations.length ? (
          <ol>
            {observations.map(observation => (
              <li key={observation.id}>
                <div className="observation-head">
                  <span className={`observation-type ${observation.type}`}>
                    {observation.type === "manual"
                      ? t("private.track.userReported")
                      : t("private.track.snapshot")}
                  </span>
                  <time dateTime={observation.observedAt}>
                    {dateLabel(observation.observedAt, true)}
                  </time>
                </div>
                <strong>
                  {observation.amount === null
                    ? (observation.type === "manual"
                        ? observation.priceLabel
                        : tx(observation.priceLabel)) ||
                      t("private.track.noNumericPrice")
                    : money(observation.amount, observation.currency)}
                </strong>
                <p>
                  {observation.type === "manual"
                    ? observation.note
                    : catalogObservationNote(observation.note)}
                </p>
                {observation.sourceUrl && (
                  <ExternalLink href={observation.sourceUrl}>
                    {t("private.track.observationSource")}
                  </ExternalLink>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className="small muted">{t("private.track.noObservations")}</p>
        )}
      </details>
    </article>
  );
}
