import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowUpRight, Menu, X, Search, Bookmark } from "lucide-react";
import { useI18n } from "@/contexts/LocaleContext";

export function Compass({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M24 2v7M24 39v7M2 24h7M39 24h7"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <circle cx="24" cy="24" r="17" stroke="currentColor" strokeWidth="1.3" />
      <path
        d="m32.8 14.2-5.5 13.1-13.1 6.5 6.5-13.1 12.1-6.5Z"
        fill="currentColor"
      />
      <path d="m32.8 14.2-8.9 9.7-3.2-3.2 12.1-6.5Z" fill="#f06b46" />
      <circle cx="24" cy="24" r="2" fill="#f7f6f1" />
    </svg>
  );
}

const links = [
  { href: "/", labelKey: "common.nav.explore" },
  { href: "/compare", labelKey: "common.nav.yearCompare" },
  { href: "/regions", labelKey: "common.nav.regionCompare" },
];

function LanguageSwitcher() {
  const { locale, t, langPath } = useI18n();
  const [basePath] = useLocation();
  // Subscribe to query changes as well as pathname changes in wouter.
  useSearch();
  const [hash, setHash] = useState(() =>
    typeof window === "undefined" ? "" : window.location.hash
  );
  useEffect(() => {
    const syncHash = () => setHash(window.location.hash);
    window.addEventListener("hashchange", syncHash);
    syncHash();
    return () => window.removeEventListener("hashchange", syncHash);
  }, [basePath]);
  const suffix =
    typeof window === "undefined"
      ? hash
      : window.location.search + window.location.hash;
  const currentPath = `${basePath || "/"}${suffix}`;

  return (
    <nav className="language-switch" aria-label={t("common.language.label")}>
      {(["zh", "en"] as const).map((targetLocale, index) => (
        <span className="language-option" key={targetLocale}>
          {index > 0 && (
            <span className="language-divider" aria-hidden="true">
              /
            </span>
          )}
          <a
            href={langPath(currentPath, targetLocale)}
            lang={targetLocale === "zh" ? "zh-CN" : "en"}
            hrefLang={targetLocale === "zh" ? "zh-CN" : "en"}
            aria-current={locale === targetLocale ? "true" : undefined}
            aria-label={t(
              targetLocale === "zh"
                ? "common.language.chinese"
                : "common.language.english"
            )}
          >
            {targetLocale === "zh" ? "中文" : "EN"}
          </a>
        </span>
      ))}
    </nav>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) =>
    location === href || (href === "/" && location === "/deals");
  useEffect(() => {
    setOpen(false);
    // Keep an explicitly linked section reachable after a language switch.
    const target = window.location.hash.slice(1);
    let anchor: HTMLElement | null = null;
    try {
      anchor = target
        ? document.getElementById(decodeURIComponent(target))
        : null;
    } catch {
      // A malformed fragment must not prevent the rest of the page rendering.
    }
    if (anchor) anchor.scrollIntoView({ behavior: "instant" });
    else if (!target) window.scrollTo({ top: 0, behavior: "instant" });
  }, [location]);
  return (
    <div className="site-shell">
      <a className="skip-link" href="#main">
        {t("common.skipToContent")}
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="brand" aria-label={t("common.homeLabel")}>
            <Compass />
            <span>
              deal atlas<span className="brand-dot">.</span>
            </span>
          </Link>
          <nav className="desktop-nav" aria-label={t("common.nav.mainLabel")}>
            {links.map(link => (
              <Link
                key={link.href}
                href={link.href}
                className={isActive(link.href) ? "active" : ""}
                aria-current={isActive(link.href) ? "page" : undefined}
              >
                {t(link.labelKey)}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <Link
              className="icon-button"
              href="/search"
              aria-label={t("common.nav.search")}
            >
              <Search size={19} aria-hidden="true" />
            </Link>
            <Link
              href="/watchlist"
              className={`watchlist-link ${isActive("/watchlist") ? "active" : ""}`}
              aria-label={t("common.nav.watchlist")}
              aria-current={isActive("/watchlist") ? "page" : undefined}
            >
              <Bookmark size={16} aria-hidden="true" />
              {t("common.nav.watchlist")}
            </Link>
            <LanguageSwitcher />
            <button
              type="button"
              className="icon-button menu-toggle"
              aria-label={t(
                open ? "common.nav.closeMenu" : "common.nav.openMenu"
              )}
              aria-expanded={open}
              aria-controls="mobile-nav"
              onClick={() => setOpen(!open)}
            >
              {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </button>
          </div>
        </div>
        {open && (
          <nav
            className="mobile-nav"
            id="mobile-nav"
            aria-label={t("common.nav.mobileLabel")}
          >
            {[
              ...links,
              { href: "/search", labelKey: "common.nav.search" },
              { href: "/watchlist", labelKey: "common.nav.watchlist" },
              { href: "/updates", labelKey: "common.nav.updates" },
            ].map(link => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
              >
                {t(link.labelKey)}
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            ))}
          </nav>
        )}
      </header>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <footer className="site-footer">
        <div className="footer-top">
          <div>
            <Link href="/" className="brand" aria-label={t("common.homeLabel")}>
              <Compass />
              <span>
                deal atlas<span className="brand-dot">.</span>
              </span>
            </Link>
            <p>
              {t("common.footer.tagline")}
              <br />
              {t("common.footer.scope")}
            </p>
          </div>
          <div className="footer-links">
            <Link href="/updates">
              {t("common.nav.updates")}{" "}
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
            <Link href="/methodology">
              {t("common.nav.methodology")}{" "}
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
            <Link href="/privacy">
              {t("common.nav.privacy")}{" "}
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <div className="footer-note">
            <span className="eyebrow">{t("common.footer.independent")}</span>
            <p>
              {t("common.footer.pricing")}
              <br />
              {t("common.footer.evidence")}
            </p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Deal Atlas</span>
          <span>{t("common.footer.noAccount")}</span>
          <span>{t("common.footer.considered")}</span>
        </div>
      </footer>
    </div>
  );
}

export function PageHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <span className="eyebrow">
        <span className="tiny-line" />
        {eyebrow}
      </span>
      <h1>{title}</h1>
      {children && <div className="page-intro">{children}</div>}
    </div>
  );
}

export function PageMeta({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  const { locale, t, tx } = useI18n();
  const localizedTitle = `${tx(title)} · Deal Atlas`;
  const localizedDescription = description
    ? tx(description)
    : t("common.meta.defaultDescription");

  useEffect(() => {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
    document.title = localizedTitle;
    const setMeta = (
      attribute: "name" | "property",
      key: string,
      content: string
    ) => {
      let meta = document.head.querySelector<HTMLMetaElement>(
        `meta[${attribute}="${key}"]`
      );
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute(attribute, key);
        document.head.appendChild(meta);
      }
      meta.content = content;
    };
    setMeta("name", "description", localizedDescription);
    setMeta("property", "og:title", localizedTitle);
    setMeta("property", "og:description", localizedDescription);
    setMeta("property", "og:locale", locale === "zh" ? "zh_CN" : "en_US");
    setMeta(
      "property",
      "og:locale:alternate",
      locale === "zh" ? "en_US" : "zh_CN"
    );
    setMeta("name", "twitter:title", localizedTitle);
    setMeta("name", "twitter:description", localizedDescription);
    // Canonical URLs, og:url and sharing images remain owned by the SEO source.
  }, [locale, localizedTitle, localizedDescription]);
  return null;
}
