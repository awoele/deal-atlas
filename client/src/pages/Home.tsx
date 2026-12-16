import { Link } from "wouter";
import { ArrowUpRight } from "lucide-react";
import { useCatalog } from "@/lib/atlas-api";
import { dateLabel, useUrlState } from "@/lib/atlas-utils";
import { useI18n } from "@/contexts/LocaleContext";
import CatalogBrowser from "@/components/atlas/CatalogBrowser";
import CatalogOverview from "@/components/atlas/CatalogOverview";
import { PageMeta } from "@/components/atlas/Layout";
import { ErrorState, Loading } from "@/components/atlas/Primitives";

export default function Home() {
  const { t, locale } = useI18n();
  const catalog = useCatalog();
  const { update } = useUrlState();
  const openOffer = (id: string) => {
    update("open", id);
    requestAnimationFrame(() =>
      document
        .getElementById(`offer-${id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  };
  return (
    <>
      <PageMeta
        title={t("public.home.metaTitle")}
        description={t("public.home.metaDescription")}
      />
      <div className="page-width">
        <section className="directory-hero">
          <span className="eyebrow">{t("public.home.eyebrow")}</span>
          <h1>
            {t("public.home.headlineFirst")}
            {locale === "en" ? " " : ""}
            <span>{t("public.home.headlineSecond")}</span>
          </h1>
          <p>{t("public.home.compactIntro")}</p>
        </section>
        {catalog.isPending ? (
          <Loading />
        ) : catalog.isError ? (
          <ErrorState error={catalog.error} retry={catalog.refetch} />
        ) : (
          <>
            <CatalogBrowser offers={catalog.data.offers} />
            {catalog.data.notices.length > 0 && (
              <details className="catalog-notices">
                <summary>
                  {t("public.home.beforeBrowse")}{" "}
                  <span>
                    {t(
                      catalog.data.notices.length === 1
                        ? "public.home.catalogNoteOne"
                        : "public.home.catalogNoteMany",
                      { count: catalog.data.notices.length }
                    )}
                  </span>
                </summary>
                <ul>
                  {catalog.data.notices.map((notice, index) => (
                    <li key={index}>{notice}</li>
                  ))}
                </ul>
              </details>
            )}
            <CatalogOverview catalog={catalog.data} onOpen={openOffer} />
          </>
        )}
        <div className="editorial-strip">
          <div>
            <span className="strip-mark">01</span>
            <span>
              <strong>{t("public.home.stripTitle")}</strong>{" "}
              {t("public.home.stripBody")}
            </span>
          </div>
          <Link href="/updates">
            {catalog.data
              ? t("public.home.catalogChecked", {
                  date: dateLabel(catalog.data.checkedDate),
                })
              : t("public.home.verificationLog")}
            <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </>
  );
}
