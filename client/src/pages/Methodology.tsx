import { useI18n } from "@/contexts/LocaleContext";
import { Link } from "wouter";
import {
  ArrowUpRight,
  FileCheck2,
  BookOpen,
  Fingerprint,
  Globe2,
} from "lucide-react";
import { useCapabilities } from "@/lib/atlas-api";
import { PageHeading, PageMeta } from "@/components/atlas/Layout";
import {
  ErrorState,
  ExternalLink,
  Loading,
  Status,
} from "@/components/atlas/Primitives";
import FeedbackForm from "@/components/atlas/FeedbackForm";

export default function MethodologyPage() {
  const { t, tx } = useI18n();
  const capabilities = useCapabilities();
  return (
    <div className="page-width page-padded">
      <PageMeta
        title={t("private.method.metaTitle")}
        description={t("private.method.metaDescription")}
      />
      <PageHeading
        eyebrow={t("private.method.eyebrow")}
        title={t("private.method.title")}
      >
        <p>
          {t("private.method.intro")}
          <br />
          {t("private.method.introBoundary")}
        </p>
      </PageHeading>
      <div className="method-principles">
        <section>
          <FileCheck2 size={25} strokeWidth={1.3} />
          <span className="eyebrow">{t("private.method.evidenceEyebrow")}</span>
          <h2>{t("private.method.evidenceTitle")}</h2>
          <p>{t("private.method.evidenceBody")}</p>
        </section>
        <section>
          <BookOpen size={25} strokeWidth={1.3} />
          <span className="eyebrow">{t("private.method.unknownEyebrow")}</span>
          <h2>{t("private.method.unknownTitle")}</h2>
          <p>{t("private.method.unknownBody")}</p>
        </section>
        <section>
          <Globe2 size={25} strokeWidth={1.3} />
          <span className="eyebrow">{t("private.method.contextEyebrow")}</span>
          <h2>{t("private.method.contextTitle")}</h2>
          <p>{t("private.method.contextBody")}</p>
        </section>
        <section>
          <Fingerprint size={25} strokeWidth={1.3} />
          <span className="eyebrow">
            {t("private.method.capabilityEyebrow")}
          </span>
          <h2>{t("private.method.capabilityTitle")}</h2>
          <p>{t("private.method.capabilityBody")}</p>
        </section>
      </div>
      <section className="method-section">
        <div>
          <span className="eyebrow">{t("private.method.sourcesEyebrow")}</span>
          <h2>{t("private.method.sourcesTitle")}</h2>
        </div>
        <div>
          <p>{t("private.method.sourcesDeep")}</p>
          <p>{t("private.method.sourcesMerchants")}</p>
          <p>
            {t("private.method.sourcesCommunity")}{" "}
            <a
              className="text-link"
              href="https://github.com/mRs-/Black-Friday-Deals"
              target="_blank"
              rel="noopener noreferrer"
            >
              mRs-/Black-Friday-Deals (MIT)
            </a>
          </p>
          <p className="muted">{t("private.method.sourcesLeads")}</p>
        </div>
      </section>
      <section className="method-section">
        <div>
          <span className="eyebrow">{t("private.method.labelsEyebrow")}</span>
          <h2>{t("private.method.labelsTitle")}</h2>
        </div>
        <dl className="status-definitions">
          <div>
            <dt>
              <Status status="live" />
            </dt>
            <dd>{t("private.method.live")}</dd>
          </div>
          <div>
            <dt>
              <Status status="upcoming" />
            </dt>
            <dd>{t("private.method.upcoming")}</dd>
          </div>
          <div>
            <dt>
              <Status status="unconfirmed" />
            </dt>
            <dd>{t("private.method.unconfirmed")}</dd>
          </div>
          <div>
            <dt>
              <Status status="expired" />
            </dt>
            <dd>{t("private.method.expired")}</dd>
          </div>
        </dl>
      </section>
      <section className="method-section">
        <div>
          <span className="eyebrow">
            {t("private.method.permissionsEyebrow")}
          </span>
          <h2>{t("private.method.permissionsTitle")}</h2>
          <p className="muted">{t("private.method.permissionsBody")}</p>
        </div>
        <div className="capability-list">
          {capabilities.isPending ? (
            <Loading label={t("private.method.permissionsLoading")} />
          ) : capabilities.isError ? (
            <ErrorState
              error={capabilities.error}
              retry={capabilities.refetch}
            />
          ) : capabilities.data.capabilities.length ? (
            capabilities.data.capabilities.map(capability => (
              <article className="capability" key={capability.id}>
                <div>
                  <h3>{tx(capability.title)}</h3>
                  <span className="capability-status">
                    {tx(capability.status.replaceAll("_", " "))}
                  </span>
                </div>
                <p>{tx(capability.detail)}</p>
                {capability.documentationUrl?.startsWith("/") ? (
                  <Link
                    href={capability.documentationUrl}
                    className="text-link"
                  >
                    {t("private.method.providerDocs")}
                  </Link>
                ) : capability.documentationUrl ? (
                  <ExternalLink href={capability.documentationUrl}>
                    {t("private.method.providerDocs")}
                  </ExternalLink>
                ) : null}
              </article>
            ))
          ) : (
            <p className="muted">{t("private.method.noCapabilities")}</p>
          )}
        </div>
      </section>
      <section className="method-section">
        <div>
          <span className="eyebrow">
            {t("private.method.timestampsEyebrow")}
          </span>
          <h2>{t("private.method.timestampsTitle")}</h2>
        </div>
        <div className="prose">
          <h3>{t("private.method.publicationTitle")}</h3>
          <p>{t("private.method.publicationBody")}</p>
          <h3>{t("private.method.sourceCheckTitle")}</h3>
          <p>{t("private.method.sourceCheckBody")}</p>
          <h3>{t("private.method.privateCheckTitle")}</h3>
          <p>{t("private.method.privateCheckBody")}</p>
          <h3>{t("private.method.manualTitle")}</h3>
          <p>{t("private.method.manualBody")}</p>
          <Link href="/updates" className="text-link">
            {t("private.method.readLog")} <ArrowUpRight size={15} />
          </Link>
        </div>
      </section>
      <FeedbackForm />
    </div>
  );
}
