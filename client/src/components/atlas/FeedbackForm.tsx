import { useI18n } from "@/contexts/LocaleContext";
import { useState, type FormEvent } from "react";
import { MessageSquare, CheckCircle2 } from "lucide-react";
import { atlasFetch, usePrivateMutation } from "@/lib/atlas-api";
import { ErrorState } from "./Primitives";

export default function FeedbackForm({ offerId }: { offerId?: string }) {
  const { t } = useI18n();
  const [kind, setKind] = useState<"correction" | "suggestion">(
    offerId ? "correction" : "suggestion"
  );
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const feedback = usePrivateMutation<
    {
      kind: "correction" | "suggestion";
      message: string;
      email?: string;
      offerId?: string;
    },
    { id: string; status: "queued" }
  >(body =>
    atlasFetch("/api/feedback", { method: "POST", body, private: true })
  );
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    feedback.mutate({
      kind,
      message: message.trim(),
      ...(offerId ? { offerId } : {}),
      ...(email.trim() ? { email: email.trim() } : {}),
    });
  };
  return (
    <details className="feedback-panel">
      <summary>
        <MessageSquare size={17} />
        {offerId
          ? t("private.feedback.correctionPrompt")
          : t("private.feedback.generalPrompt")}
        <span>{t("private.feedback.open")}</span>
      </summary>
      {feedback.isSuccess ? (
        <div className="success-message" role="status">
          <CheckCircle2 size={21} />
          <div>
            <strong>{t("private.feedback.saved")}</strong>
            <p>{t("private.feedback.reference", { id: feedback.data.id })}</p>
            <button
              className="text-link"
              onClick={() => {
                feedback.reset();
                setMessage("");
              }}
            >
              {t("private.feedback.another")}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="feedback-form">
          <label>
            {t("private.feedback.kind")}
            <select
              value={kind}
              onChange={e => setKind(e.target.value as typeof kind)}
            >
              <option value="correction">
                {t("private.feedback.correction")}
              </option>
              <option value="suggestion">
                {t("private.feedback.suggestion")}
              </option>
            </select>
          </label>
          <label>
            {t("private.feedback.note")}
            <textarea
              required
              minLength={5}
              maxLength={4000}
              rows={4}
              placeholder={t("private.feedback.notePlaceholder")}
              value={message}
              onChange={e => setMessage(e.target.value)}
            />
          </label>
          <label>
            {t("private.feedback.email")}
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              maxLength={254}
              placeholder={t("private.feedback.emailPlaceholder")}
            />
          </label>
          <p className="small muted">{t("private.feedback.safety")}</p>
          {feedback.isError && (
            <ErrorState error={feedback.error} retry={() => submit()} />
          )}
          <button
            className="button button-primary"
            disabled={feedback.isPending}
          >
            {feedback.isPending
              ? t("private.common.saving")
              : t("private.feedback.submit")}
          </button>
        </form>
      )}
    </details>
  );
}
