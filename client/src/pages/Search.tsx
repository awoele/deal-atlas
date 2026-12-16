import { useState, type FormEvent } from "react";
import { Link } from "wouter";
import {
  ArrowUpRight,
  BookmarkPlus,
  Trash2,
  Search as SearchIcon,
} from "lucide-react";
import { toast } from "sonner";
import type { SavedSearch } from "@shared/atlas";
import {
  atlasFetch,
  errorMessage,
  useCatalog,
  usePrivateMutation,
  useSearches,
} from "@/lib/atlas-api";
import { FILTER_KEYS, searchHref, useUrlState } from "@/lib/atlas-utils";
import { useI18n } from "@/contexts/LocaleContext";
import CatalogBrowser, {
  useFilterLabels,
} from "@/components/atlas/CatalogBrowser";
import { PageHeading, PageMeta } from "@/components/atlas/Layout";
import { EmptyState, ErrorState, Loading } from "@/components/atlas/Primitives";

export default function SearchPage() {
  const { t, tx } = useI18n();
  const { filterLabel, filterValueLabel } = useFilterLabels();
  const catalog = useCatalog();
  const saved = useSearches();
  const { params } = useUrlState();
  const [label, setLabel] = useState("");
  const save = usePrivateMutation<
    { label: string; query: string; filters: Record<string, string> },
    { search: SavedSearch }
  >(
    body =>
      atlasFetch("/api/searches", { method: "POST", body, private: true }),
    "searches"
  );
  const remove = usePrivateMutation<string, { ok: boolean }>(
    id =>
      atlasFetch(`/api/searches/${encodeURIComponent(id)}`, {
        method: "DELETE",
        private: true,
      }),
    "searches"
  );
  const onSave = (e: FormEvent) => {
    e.preventDefault();
    const filters: Record<string, string> = {};
    for (const key of FILTER_KEYS)
      if (key !== "q" && params.get(key)) filters[key] = params.get(key)!;
    save.mutate(
      { label: label.trim(), query: params.get("q") || "", filters },
      {
        onSuccess: () => {
          setLabel("");
          toast.success(t("public.search.saved"));
        },
        onError: e => toast.error(tx(errorMessage(e))),
      }
    );
  };
  return (
    <div className="page-width">
      <PageMeta
        title={t("public.search.metaTitle")}
        description={t("public.search.metaDescription")}
      />
      <PageHeading
        eyebrow={t("public.search.eyebrow")}
        title={t("public.search.title")}
      >
        <p>
          {t("public.search.introFirst")}
          <br />
          {t("public.search.introSecond")}
        </p>
      </PageHeading>
      <section className="saved-search-panel">
        <div>
          <span className="eyebrow">
            <SearchIcon size={13} /> {t("public.search.privacyEyebrow")}
          </span>
          <h2>{t("public.search.saveTitle")}</h2>
          <p>{t("public.search.saveBody")}</p>
        </div>
        <form onSubmit={onSave} className="save-search-form">
          <label htmlFor="search-label">{t("public.search.nameLabel")}</label>
          <div>
            <input
              id="search-label"
              value={label}
              onChange={e => setLabel(e.target.value)}
              placeholder={t("public.search.namePlaceholder")}
              maxLength={100}
              required
            />
            <button className="button button-primary" disabled={save.isPending}>
              <BookmarkPlus size={16} />
              {t(
                save.isPending
                  ? "public.action.saving"
                  : "public.search.saveAction"
              )}
            </button>
          </div>
          <span className="small muted">{t("public.search.privacy")}</span>
        </form>
      </section>
      <section
        className="saved-searches"
        aria-label={t("public.search.savedTitle")}
      >
        <h3>{t("public.search.savedTitle")}</h3>
        {saved.isPending ? (
          <p className="muted" role="status">
            {t("public.search.loading")}
          </p>
        ) : saved.isError ? (
          <ErrorState error={saved.error} retry={saved.refetch} />
        ) : saved.data.searches.length === 0 ? (
          <p className="muted small">{t("public.search.emptySaved")}</p>
        ) : (
          <div className="saved-search-list">
            {saved.data.searches.map(search => (
              <div key={search.id} className="saved-search-item">
                <Link href={searchHref(search.query, search.filters)}>
                  <strong>{search.label}</strong>
                  <span>
                    {search.query || t("public.search.allKeywords")}
                    {Object.entries(search.filters)
                      .filter(([, value]) => value)
                      .map(
                        ([key, value]) =>
                          ` · ${filterLabel(key)}: ${filterValueLabel(key, value)}`
                      )
                      .join("")}
                  </span>
                  <ArrowUpRight size={16} />
                </Link>
                <button
                  className="icon-button"
                  disabled={remove.isPending}
                  aria-label={t("public.search.deleteAria", {
                    label: search.label,
                  })}
                  onClick={() =>
                    remove.mutate(search.id, {
                      onSuccess: () =>
                        toast.success(t("public.search.removed")),
                      onError: e => toast.error(tx(errorMessage(e))),
                    })
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
      {catalog.isPending ? (
        <Loading />
      ) : catalog.isError ? (
        <ErrorState error={catalog.error} retry={catalog.refetch} />
      ) : catalog.data.offers.length ? (
        <CatalogBrowser offers={catalog.data.offers} />
      ) : (
        <EmptyState title={t("public.search.emptyCatalogTitle")}>
          <p>{t("public.search.emptyCatalogBody")}</p>
        </EmptyState>
      )}
    </div>
  );
}
