import { useI18n } from "@/contexts/LocaleContext";
import { Download, LockKeyhole } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { useTracks } from "@/lib/atlas-api";
import { PageHeading, PageMeta } from "@/components/atlas/Layout";
import { EmptyState, ErrorState, Loading } from "@/components/atlas/Primitives";
import AddTrackForm from "@/components/atlas/AddTrackForm";
import TrackCard from "@/components/atlas/TrackCard";

export default function WatchlistPage() {
  const { t, locale } = useI18n();
  const tracks = useTracks();
  const exportRecords = () => {
    if (!tracks.data) return;
    try {
      // Only API-returned records; the browser credential is deliberately excluded.
      const blob = new Blob(
        [
          JSON.stringify(
            {
              version: 1,
              exportedAt: new Date().toISOString(),
              tracks: tracks.data.tracks,
            },
            null,
            2
          ),
        ],
        { type: "application/json" }
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `deal-atlas-watchlist-${locale}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(t("private.watchlist.exported"), {
        description: t("private.watchlist.exportSafe"),
      });
    } catch {
      toast.error(t("private.watchlist.exportError"));
    }
  };
  return (
    <div className="page-width page-padded">
      <PageMeta
        title={t("private.watchlist.metaTitle")}
        description={t("private.watchlist.metaDescription")}
      />
      <PageHeading
        eyebrow={t("private.watchlist.eyebrow")}
        title={t("private.watchlist.title")}
      >
        <p>
          {t("private.watchlist.intro")}
          <br />
          {t("private.watchlist.boundary")}
        </p>
      </PageHeading>
      <div className="privacy-banner">
        <LockKeyhole size={18} />
        <p>
          {t("private.watchlist.browserPrivacy")}{" "}
          <Link href="/privacy">{t("private.watchlist.howItWorks")}</Link>
        </p>
        <button
          className="button button-outline button-small"
          disabled={!tracks.data}
          onClick={exportRecords}
        >
          <Download size={14} />
          {t("private.watchlist.export")}
        </button>
      </div>
      <p className="small muted">{t("private.watchlist.sharedWorkspace")}</p>
      <AddTrackForm />
      <section className="watchlist-records">
        <div className="section-heading compact">
          <div>
            <span className="eyebrow">
              {t("private.watchlist.recordsEyebrow")}
            </span>
            <h2>
              {t("private.watchlist.myWatchlist")}
              {tracks.data ? (
                <span className="heading-count">
                  {tracks.data.tracks.length}
                </span>
              ) : null}
            </h2>
          </div>
          <span className="small muted">
            {t("private.watchlist.targetNote")}
          </span>
        </div>
        {tracks.isPending ? (
          <Loading label={t("private.watchlist.loading")} />
        ) : tracks.isError ? (
          <ErrorState error={tracks.error} retry={tracks.refetch} />
        ) : tracks.data.tracks.length ? (
          <div className="track-list">
            {tracks.data.tracks.map(track => (
              <TrackCard key={track.id} track={track} />
            ))}
          </div>
        ) : (
          <EmptyState
            title={t("private.watchlist.emptyTitle")}
            action={
              <Link className="button button-outline button-small" href="/">
                {t("private.watchlist.browse")}
              </Link>
            }
          >
            <p>
              {t("private.watchlist.emptyAdd")}
              <br />
              {t("private.watchlist.emptyRecords")}
            </p>
          </EmptyState>
        )}
      </section>
    </div>
  );
}
