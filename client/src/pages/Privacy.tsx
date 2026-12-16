import { useI18n } from "@/contexts/LocaleContext";
import { Link } from "wouter";
import { ArrowUpRight, LockKeyhole } from "lucide-react";
import { PageHeading, PageMeta } from "@/components/atlas/Layout";

export default function PrivacyPage() {
  const { t } = useI18n();
  return (
    <div className="page-width page-padded">
      <PageMeta
        title={t("private.privacy.metaTitle")}
        description={t("private.privacy.metaDescription")}
      />
      <PageHeading
        eyebrow={t("private.privacy.eyebrow")}
        title={t("private.privacy.title")}
      >
        <p>
          {t("private.privacy.introPublic")}
          <br />
          {t("private.privacy.introPrivate")}
        </p>
      </PageHeading>
      <div className="privacy-layout">
        <aside className="privacy-aside">
          <LockKeyhole size={36} strokeWidth={1.2} />
          <h2>{t("private.privacy.noAccount")}</h2>
          <p>{t("private.privacy.noEmail")}</p>
          <span className="eyebrow">{t("private.privacy.accessEyebrow")}</span>
        </aside>
        <article className="prose privacy-prose">
          <section>
            <h2>{t("private.privacy.publicTitle")}</h2>
            <p>{t("private.privacy.publicBody")}</p>
          </section>
          <section>
            <h2>{t("private.privacy.keyTitle")}</h2>
            <p>{t("private.privacy.keyGeneration")}</p>
            <p>{t("private.privacy.keyScope")}</p>
            <p>{t("private.privacy.sharedWorkspace")}</p>
          </section>
          <section>
            <h2>{t("private.privacy.limitsTitle")}</h2>
            <p>{t("private.privacy.limitsBody")}</p>
            <p>{t("private.privacy.blockedStorage")}</p>
          </section>
          <section>
            <h2>{t("private.privacy.exportTitle")}</h2>
            <p>{t("private.privacy.exportBody")}</p>
            <p>{t("private.privacy.deleteBody")}</p>
            <div className="inline-actions">
              <Link href="/watchlist" className="text-link">
                {t("private.privacy.manageTracks")} <ArrowUpRight size={14} />
              </Link>
              <Link href="/search" className="text-link">
                {t("private.privacy.manageSearches")} <ArrowUpRight size={14} />
              </Link>
            </div>
          </section>
          <section>
            <h2>{t("private.privacy.externalTitle")}</h2>
            <p>{t("private.privacy.externalBody")}</p>
            <p>{t("private.privacy.authorization")}</p>
          </section>
          <section>
            <h2>{t("private.privacy.feedbackTitle")}</h2>
            <p>{t("private.privacy.feedbackBody")}</p>
          </section>
        </article>
      </div>
    </div>
  );
}
