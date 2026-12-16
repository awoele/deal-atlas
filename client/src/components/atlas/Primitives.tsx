import { useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  AlertCircle,
  RotateCw,
  SearchX,
  Check,
  Copy,
} from "lucide-react";
import { effectiveStatus, type Offer, type OfferStatus } from "@shared/atlas";
import { safeUrl } from "@/lib/atlas-utils";
import { errorMessage } from "@/lib/atlas-api";
import { useI18n } from "@/contexts/LocaleContext";

export function ExternalLink({
  href,
  children,
  className = "text-link",
  icon = true,
}: {
  href: string | null | undefined;
  children: ReactNode;
  className?: string;
  icon?: boolean;
}) {
  const { t, tx } = useI18n();
  const url = safeUrl(href);
  return url ? (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {typeof children === "string" ? tx(children) : children}
      {icon && <ArrowUpRight size={14} aria-hidden="true" />}
    </a>
  ) : (
    <span className="muted">{t("common.source.notPublished")}</span>
  );
}

const statusKeys: Record<OfferStatus, string> = {
  live: "common.status.live",
  upcoming: "common.status.upcoming",
  unconfirmed: "common.status.unconfirmed",
  expired: "common.status.expired",
};
export function Status({
  offer,
  status,
}: {
  offer?: Offer;
  status?: OfferStatus;
}) {
  const { t } = useI18n();
  const value = offer ? effectiveStatus(offer) : status || "unconfirmed";
  return (
    <span className={`status status-${value}`}>
      <span aria-hidden="true" />
      {t(statusKeys[value])}
    </span>
  );
}

export function BrandMark({
  brand,
  color,
  large = false,
}: {
  brand: string;
  color?: string;
  large?: boolean;
}) {
  const { t } = useI18n();
  return (
    <span
      className={`brand-mark ${large ? "brand-mark-large" : ""}`}
      style={{
        background:
          color && /^#(?:[\da-fA-F]{3}|[\da-fA-F]{6})$/.test(color)
            ? `color-mix(in srgb, ${color} 24%, #fffefa)`
            : "#e3e9df",
      }}
      role="img"
      aria-label={t("common.brand.initial", { brand })}
    >
      {brand.charAt(0).toUpperCase()}
    </span>
  );
}

export function Loading({ label }: { label?: string }) {
  const { t, tx } = useI18n();
  return (
    <div className="loading-state" role="status">
      <span className="loading-compass" aria-hidden="true" />
      <p>{label ? tx(label) : t("common.loading")}</p>
      <div className="loading-lines" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}

export function ErrorState({
  error,
  retry,
}: {
  error: unknown;
  retry: () => unknown;
}) {
  const { t, tx } = useI18n();
  const message = errorMessage(error);
  const failedRequest = /^Request failed \((\d+)\)\.$/.exec(message);
  return (
    <div className="error-state" role="alert">
      <AlertCircle size={24} aria-hidden="true" />
      <div>
        <h3>{t("common.error.title")}</h3>
        <p>
          {failedRequest
            ? t("common.error.requestFailed", { status: failedRequest[1] })
            : tx(message)}
        </p>
        <button
          type="button"
          className="button button-small button-outline"
          onClick={() => retry()}
        >
          <RotateCw size={14} aria-hidden="true" />
          {t("common.error.retry")}
        </button>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const { tx } = useI18n();
  return (
    <div className="empty-state">
      <SearchX size={30} strokeWidth={1.3} aria-hidden="true" />
      <h3>{tx(title)}</h3>
      <div>{typeof children === "string" ? tx(children) : children}</div>
      {action}
    </div>
  );
}

export function EvidenceField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const { t, tx } = useI18n();
  return (
    <div className="evidence-field">
      <dt>{tx(label)}</dt>
      <dd>
        {children == null || children === ""
          ? t("common.notPublished")
          : typeof children === "string"
            ? tx(children)
            : children}
      </dd>
    </div>
  );
}

export function Verified({ at }: { at: string }) {
  const { locale, t } = useI18n();
  const date = at ? new Date(at) : null;
  const formattedDate =
    date && Number.isFinite(date.getTime())
      ? new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : "en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }).format(date)
      : t("common.notPublished");
  return (
    <span className="verified">
      <Check size={12} aria-hidden="true" />
      {t("common.source.checked", { date: formattedDate })}
    </span>
  );
}

export function CopyCode({ code }: { code: string }) {
  const { t } = useI18n();
  const [messageKey, setMessageKey] = useState("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setMessageKey("common.copy.success");
    } catch {
      setMessageKey("common.copy.failure");
    }
  };
  return (
    <div className="copy-wrap">
      <button
        type="button"
        className="code-button"
        onClick={copy}
        aria-label={t("common.copy.label", { code })}
      >
        <code>{code}</code>
        <Copy size={14} aria-hidden="true" />
      </button>
      <span role="status" className="small muted">
        {messageKey && t(messageKey)}
      </span>
    </div>
  );
}
