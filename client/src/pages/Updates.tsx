import { useI18n } from "@/contexts/LocaleContext";
import { useState } from "react";
import { Link } from "wouter";
import {
  ArrowUpRight,
  FileCheck2,
  Plus,
  RotateCw,
  Minus,
  ListFilter,
} from "lucide-react";
import type { CatalogChange } from "@shared/atlas";
import { useCatalog } from "@/lib/atlas-api";
import { dateLabel } from "@/lib/atlas-utils";
import { PageHeading, PageMeta } from "@/components/atlas/Layout";
import {
  EmptyState,
  ErrorState,
  ExternalLink,
  Loading,
} from "@/components/atlas/Primitives";

const labels: Record<CatalogChange["kind"], string> = {
  added: "private.updates.kind.added",
  changed: "private.updates.kind.changed",
  verification: "private.updates.kind.verification",
  removed: "private.updates.kind.removed",
};
const fieldLabels: Record<string, string> = {
  title: "private.updates.field.title",
  price: "private.updates.field.price",
  currency: "private.updates.field.currency",
  priceLabel: "private.updates.field.priceLabel",
  discountLabel: "private.updates.field.discountLabel",
  billing: "private.updates.field.billing",
  term: "private.updates.field.term",
  renewal: "private.updates.field.renewal",
  regions: "private.updates.field.regions",
  category: "private.updates.field.category",
  status: "private.updates.field.status",
  kind: "private.updates.field.kind",
  code: "private.updates.field.code",
  sourceUrl: "private.updates.field.sourceUrl",
  termsUrl: "private.updates.field.termsUrl",
  startDate: "private.updates.field.startDate",
  endDate: "private.updates.field.endDate",
  datePrecision: "private.updates.field.datePrecision",
};
const icons = {
  added: Plus,
  changed: FileCheck2,
  verification: RotateCw,
  removed: Minus,
};
export default function UpdatesPage() {
  const { t, tx, categoryLabel, regionLabel } = useI18n();
  const catalog = useCatalog();
  const fieldValue = (field: string, value: string) => {
    if (!value) return t("private.updates.notRecorded");
    if (value === "null") return t("private.updates.null");
    if (
      field === "status" &&
      ["live", "upcoming", "unconfirmed", "expired"].includes(value)
    )
      return t(`private.offerStatus.${value}`);
    if (
      field === "kind" &&
      ["black-friday", "promotion", "event", "watch"].includes(value)
    )
      return t(`private.offerKind.${value}`);
    if (
      field === "datePrecision" &&
      ["instant", "date", "unknown"].includes(value)
    )
      return t(`private.datePrecision.${value}`);
    if (field === "category") return categoryLabel(value);
    if (field === "regions") {
      try {
        const regions: unknown = JSON.parse(value);
        if (
          Array.isArray(regions) &&
          regions.every(region => typeof region === "string")
        )
          return JSON.stringify(regions.map(regionLabel));
      } catch {
        // Preserve any non-JSON source value; translate only a known region name.
      }
      return regionLabel(value);
    }
    return tx(value);
  };
  const [kind, setKind] = useState("");
  const LOG_PAGE = 50;
  const [logLimit, setLogLimit] = useState(LOG_PAGE);
  const changes = catalog.data?.changes;
  const records =
    changes === undefined
      ? undefined
      : [...changes]
          .filter(c => !kind || c.kind === kind)
          .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  return (
    <div className="page-width page-padded">
      <PageMeta
        title={t("private.updates.metaTitle")}
        description={t("private.updates.metaDescription")}
      />
      <PageHeading
        eyebrow={t("private.updates.eyebrow")}
        title={t("private.updates.title")}
      >
        <p>
          {t("private.updates.intro")}
          <br />
          {t("private.updates.boundary")}
        </p>
      </PageHeading>
      {catalog.isPending ? (
        <Loading />
      ) : catalog.isError ? (
        <ErrorState error={catalog.error} retry={catalog.refetch} />
      ) : (
        <>
          <div className="log-summary">
            <div>
              <span className="eyebrow">{t("private.updates.latest")}</span>
              <strong>{dateLabel(catalog.data.checkedDate, true)}</strong>
              <span className="small muted">
                {t("private.updates.version", {
                  version: catalog.data.version,
                })}
              </span>
            </div>
            <Link href="/methodology" className="text-link">
              {t("private.updates.timestamps")} <ArrowUpRight size={15} />
            </Link>
          </div>
          {records !== undefined ? (
            <>
              <div className="log-filters">
                <ListFilter size={16} />
                <label>
                  {t("private.updates.show")}
                  <select
                    value={kind}
                    onChange={e => {
                      setKind(e.target.value);
                      setLogLimit(LOG_PAGE);
                    }}
                  >
                    <option value="">{t("private.updates.all")}</option>
                    {Object.entries(labels).map(([value, label]) => (
                      <option value={value} key={value}>
                        {t(label)}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="small muted">
                  {t(
                    records.length === 1
                      ? "private.common.recordOne"
                      : "private.common.recordMany",
                    { count: records.length }
                  )}
                </span>
              </div>
              {records.length ? (
                <ol className="update-timeline">
                  {records.slice(0, logLimit).map(change => {
                    const offer = catalog.data.offers.find(
                      o => o.id === change.offerId
                    );
                    const Icon = icons[change.kind];
                    return (
                      <li key={change.id}>
                        <span
                          className={`timeline-marker change-${change.kind}`}
                        >
                          <Icon size={17} />
                        </span>
                        <div className="timeline-content">
                          <div className="timeline-top">
                            <span className="eyebrow">
                              {t(labels[change.kind])}
                            </span>
                            <time dateTime={change.at}>
                              {dateLabel(change.at, true)}
                            </time>
                          </div>
                          <h2>
                            {offer ? (
                              <Link
                                href={`/deals/${encodeURIComponent(offer.id)}`}
                              >
                                {offer.brand} <ArrowUpRight size={16} />
                              </Link>
                            ) : (
                              change.offerId
                            )}
                          </h2>
                          <p>
                            {change.kind === "added"
                              ? t("private.updates.explanation.added")
                              : change.kind === "verification"
                                ? t("private.updates.explanation.verification")
                                : change.kind === "removed"
                                  ? t("private.updates.explanation.removed")
                                  : t("private.updates.explanation.changed")}
                          </p>
                          {change.fields.length > 0 && (
                            <details className="field-diff">
                              <summary>
                                {t(
                                  change.fields.length === 1
                                    ? "private.updates.inspectOne"
                                    : "private.updates.inspectMany",
                                  { count: change.fields.length }
                                )}
                              </summary>
                              <div className="diff-table-wrap">
                                <table>
                                  <thead>
                                    <tr>
                                      <th>
                                        {t("private.updates.fieldColumn")}
                                      </th>
                                      <th>{t("private.updates.previous")}</th>
                                      <th>{t("private.updates.new")}</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {change.fields.map((field, i) => (
                                      <tr
                                        key={`${fieldLabels[field.field] ? t(fieldLabels[field.field]) : tx(field.field)}-${i}`}
                                      >
                                        <th>
                                          {fieldLabels[field.field]
                                            ? t(fieldLabels[field.field])
                                            : tx(field.field)}
                                        </th>
                                        <td>
                                          {fieldValue(
                                            field.field,
                                            field.oldValue
                                          )}
                                        </td>
                                        <td>
                                          {fieldValue(
                                            field.field,
                                            field.newValue
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </details>
                          )}
                          <ExternalLink href={change.sourceUrl}>
                            {t("private.updates.recordedSource")}
                          </ExternalLink>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <EmptyState title={t("private.updates.emptyTitle")}>
                  <p>{t("private.updates.emptyBody")}</p>
                </EmptyState>
              )}
              {records.length > logLimit && (
                <div className="show-more">
                  <button
                    className="button button-outline button-small"
                    onClick={() => setLogLimit(logLimit + LOG_PAGE)}
                  >
                    {t("public.catalog.showMore", {
                      count: Math.min(LOG_PAGE, records.length - logLimit),
                      remaining: records.length - logLimit,
                    })}
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="notice">
                <FileCheck2 size={20} />
                <p>{t("private.updates.noLedger")}</p>
              </div>
              <ol className="update-timeline">
                {[...catalog.data.offers]
                  .sort(
                    (a, b) =>
                      new Date(b.verifiedAt).getTime() -
                      new Date(a.verifiedAt).getTime()
                  )
                  .map(offer => (
                    <li key={offer.id}>
                      <span className="timeline-marker">
                        <FileCheck2 size={17} />
                      </span>
                      <div className="timeline-content">
                        <div className="timeline-top">
                          <span className="eyebrow">
                            {t("private.updates.firstCheck")}
                          </span>
                          <time dateTime={offer.verifiedAt}>
                            {dateLabel(offer.verifiedAt, true)}
                          </time>
                        </div>
                        <h2>
                          <Link href={`/deals/${encodeURIComponent(offer.id)}`}>
                            {offer.brand} <ArrowUpRight size={16} />
                          </Link>
                        </h2>
                        <p>
                          {(offer.verificationNotes &&
                            tx(offer.verificationNotes)) ||
                            t("private.updates.initialEvidence")}
                        </p>
                        <ExternalLink href={offer.sourceUrl}>
                          {t("private.updates.originalSource")}
                        </ExternalLink>
                      </div>
                    </li>
                  ))}
              </ol>
            </>
          )}
        </>
      )}
    </div>
  );
}
