import { getCatalog, findLocalizedOffer, asLocale } from "./catalog";
import { effectiveStatus, type Offer } from "../../shared/atlas";
import { FILTER_KEYS, filterOffers } from "../../shared/catalog-query";
import {
  categoryLabel,
  localePath,
  localizeText,
  regionLabel,
  splitLocalePath,
  translate,
  type Locale,
} from "../../shared/i18n";

const escape = (v: unknown) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    c =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!
  );
const link = (url: string, label: string) =>
  `<a href="${escape(url)}">${escape(label)}</a>`;
const PAGES = [
  "/",
  "/deals",
  "/search",
  "/compare",
  "/regions",
  "/watchlist",
  "/updates",
  "/methodology",
  "/privacy",
];
const COVER =
  "https://files.manuscdn.com/user_upload_by_module/session_file/310519664040088125/lzpFflhvdKhZUgeA.png";

const label = (locale: Locale, group: string, value: string) => {
  const key = `seo.${group}.${value}`;
  const out = translate(locale, key);
  return out === key ? value : out;
};
function filterSummary(locale: Locale, params: URLSearchParams) {
  return FILTER_KEYS.filter(k => params.get(k))
    .map(k => {
      const v = params.get(k)!;
      const shown =
        k === "category"
          ? categoryLabel(locale, v)
          : k === "region"
            ? regionLabel(locale, v)
            : k === "status" || k === "expiry"
              ? label(locale, k, v)
              : v;
      return `${label(locale, "filter", k)}: ${shown}`;
    })
    .join(" · ");
}
function offerCard(o: Offer, locale: Locale) {
  const t = (k: string) => translate(locale, k);
  const regions = o.regions
    .map(r => localizeText(locale, r))
    .join(locale === "zh" ? "、" : ", ");
  const cover = o.cover
    ? `<img src="${escape(o.cover.src)}" alt="${escape(o.cover.alt || o.brand)}" width="${o.cover.width}" height="${o.cover.height}" loading="lazy">`
    : "";
  return `<article data-offer-id="${escape(o.id)}">${cover}<p>${escape(categoryLabel(locale, o.category))} · ${escape(label(locale, "status", o.status))} · ${escape(label(locale, "kind", o.kind))} · ${o.year}</p><h2>${link(localePath(locale, `/deals/${encodeURIComponent(o.id)}`), `${o.brand}: ${o.title}`)}</h2><p>${escape(o.description)}</p><p><strong>${escape(o.discountLabel)}</strong> — ${escape(o.priceLabel)}</p><p>${t("seo.firstTerm")}: ${escape(o.term)} ${t("seo.renewal")}: ${escape(o.renewal)}</p><p>${t("seo.regions")}: ${escape(regions)}. ${escape(o.endDateLabel || (locale === "zh" ? "截止" : "Ends"))}: ${escape(o.endDate || t("seo.notAnnounced"))}. ${t("seo.reviewed")}: ${escape(o.verifiedAt)}</p>${link(o.sourceUrl, t("seo.officialSource"))}</article>`;
}

export function renderAtlasHtml(template: string, requestUrl: string) {
  const url = new URL(requestUrl, "https://internal.invalid");
  const split = splitLocalePath(url.pathname);
  const locale = asLocale(split.locale);
  const t = (k: string, v?: Record<string, string | number>) =>
    translate(locale, k, v);
  const path = split.path.replace(/\/$/, "") || "/";
  const catalog = getCatalog(locale);
  let metadata: [string, string] | undefined = PAGES.includes(path)
    ? [t(`seo.page.${path}.title`), t(`seo.page.${path}.desc`)]
    : undefined;
  let status = 200;
  let noindex = ["/search", "/watchlist"].includes(path);
  let body = "";
  if (path.startsWith("/deals/")) {
    const match = /^\/deals\/([a-z0-9-]+)$/.exec(path);
    const o = match ? findLocalizedOffer(match[1], locale) : undefined;
    if (!o) status = 404;
    else {
      const full = catalog.offers.find(x => x.id === o.id) || o;
      metadata = [t("seo.offerTitle", { brand: o.brand }), o.description];
      body = `<h1>${escape(o.brand)} — ${escape(o.title)}</h1>${offerCard(full, locale)}<h2>${t("seo.conditions")}</h2><p>${t("seo.billing")}: ${escape(o.billing)} ${escape(o.verificationNotes)}</p>${o.normalizationNotes ? `<p>${t("seo.unresolved")}: ${escape(o.normalizationNotes)}</p>` : ""}${o.termsUrl ? link(o.termsUrl, t("seo.terms")) : `<p>${t("seo.termsMissing")}</p>`}<p>${t("seo.noGuarantee")}</p>`;
    }
  } else if (!metadata) status = 404;
  if (status === 404) {
    noindex = true;
    metadata = [t("seo.notFound.title"), t("seo.notFound.desc")];
    body = `<h1>${t("seo.notFound.title")}</h1><p>${t("seo.notFound.body")}</p>${link(localePath(locale, "/"), t("seo.browse"))}`;
  } else if (!body && ["/", "/deals", "/search"].includes(path)) {
    const q = url.searchParams.get("q") || "";
    const offers = filterOffers(catalog.offers, url.searchParams).sort(
      (a, b) => Date.parse(b.verifiedAt) - Date.parse(a.verifiedAt)
    );
    const statusFilter = url.searchParams.get("status") || "active";
    const watch =
      statusFilter === "active"
        ? filterOffers(catalog.offers, url.searchParams, {
            ignoreStatus: true,
          }).filter(o => effectiveStatus(o) === "unconfirmed")
        : [];
    const summary =
      filterSummary(locale, url.searchParams) || t("seo.defaultFilter");
    const hidden = FILTER_KEYS.filter(k => k !== "q" && url.searchParams.has(k))
      .map(
        k =>
          `<input type="hidden" name="${k}" value="${escape(url.searchParams.get(k))}">`
      )
      .join("");
    body = `<h1>${escape(metadata![0])}</h1><p>${escape(metadata![1])}</p><p>${escape(t("seo.coverage", { date: catalog.checkedDate, count: offers.length }))}</p><p>${t("seo.filters")}: ${escape(summary)}</p><form action="${localePath(locale, "/deals")}">${hidden}<label>${t("seo.searchLabel")} <input name="q" value="${escape(q)}"></label><button>${t("seo.searchButton")}</button></form>${offers.map(o => offerCard(o, locale)).join("") || `<p>${t("seo.noResults")}</p>`}${watch.length ? `<section><h2>${t("seo.watchTitle")}</h2><p>${escape(t("seo.watchBody", { count: watch.length }))}</p>${watch.map(o => offerCard(o, locale)).join("")}</section>` : ""}`;
  } else if (!body && path === "/compare") {
    body =
      `<h1>${escape(metadata![0])}</h1><p>${escape(metadata![1])}</p>` +
      catalog.offers
        .filter(o => o.history.length)
        .map(
          o =>
            `<section><h2>${escape(o.brand)}</h2><p>${o.year}: ${escape(o.priceLabel)}. ${link(o.sourceUrl, t("seo.currentSource"))}</p>${o.history.map(h => `<p>${h.year}: ${escape(h.priceLabel)} — ${escape(h.conditions)} ${escape(h.comparabilityNote)} ${t("seo.reviewed")}: ${escape(h.verifiedAt)}. ${link(h.sourceUrl, t("seo.historicalSource"))}</p>`).join("")}</section>`
        )
        .join("");
  } else if (!body && path === "/regions") {
    body =
      `<h1>${escape(metadata![0])}</h1><p>${escape(metadata![1])}</p><p>${t("seo.fxNote")}</p>` +
      catalog.offers
        .filter(o => o.regionalPrices.length)
        .map(
          o =>
            `<section><h2>${escape(o.brand)}</h2>${o.regionalPrices.map(r => `<p>${escape(localizeText(locale, r.region))}: ${escape(r.priceLabel)}. ${t("seo.plan")}: ${escape(r.plan)}, ${escape(r.billing)} ${t("seo.tax")}: ${escape(r.tax)} ${escape(r.eligibility)} ${escape(r.comparabilityNote)} ${t("seo.reviewed")}: ${escape(r.verifiedAt)}. ${link(r.sourceUrl, t("seo.regionalSource"))}</p>`).join("")}</section>`
        )
        .join("");
  } else if (!body && path === "/updates") {
    body =
      `<h1>${escape(metadata![0])}</h1><p>${t("seo.updatesIntro")}</p>` +
      [...catalog.offers]
        .sort((a, b) => Date.parse(b.verifiedAt) - Date.parse(a.verifiedAt))
        .slice(0, 50)
        .map(
          o =>
            `<article><h2>${link(localePath(locale, `/deals/${encodeURIComponent(o.id)}`), o.brand)}</h2><p>${t("seo.reviewed")}: ${escape(o.verifiedAt)}. ${escape(o.verificationNotes)}</p></article>`
        )
        .join("");
  } else if (!body) {
    body = `<h1>${escape(metadata![0])}</h1><p>${escape(metadata![1])}</p>`;
    if (path === "/methodology") body += t("seo.methodBody");
    if (path === "/privacy") body += t("seo.privacyBody");
  }
  const [pageTitle, description] = metadata!;
  const site = t("seo.site");
  const title = `${pageTitle}${pageTitle.includes("Deal Atlas") || pageTitle.includes("优惠地图") ? "" : ` | ${site}`}`;
  const other: Locale = locale === "zh" ? "en" : "zh";
  const publicOrigin = process.env.PUBLIC_SITE_URL?.replace(/\/$/, "");
  const origin =
    publicOrigin && /^https:\/\/[A-Za-z0-9.-]+(?::\d+)?$/.test(publicOrigin)
      ? publicOrigin
      : null;
  const suffix = path === "/" ? "" : path;
  const alternates =
    origin && status === 200
      ? `<link rel="canonical" href="${escape(`${origin}/${locale}${suffix}`)}"><meta property="og:url" content="${escape(`${origin}/${locale}${suffix}`)}"><link rel="alternate" hreflang="zh-CN" href="${escape(`${origin}/zh${suffix}`)}"><link rel="alternate" hreflang="en" href="${escape(`${origin}/en${suffix}`)}"><link rel="alternate" hreflang="x-default" href="${escape(`${origin}/zh${suffix}`)}">`
      : "";
  const head = `<title>${escape(title)}</title><meta name="description" content="${escape(description)}"><meta name="keywords" content="${escape(t("seo.keywords"))}"><meta property="og:type" content="website"><meta property="og:locale" content="${locale === "zh" ? "zh_CN" : "en_US"}"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:site_name" content="${escape(site)}"><meta name="twitter:card" content="summary"><meta name="robots" content="${noindex ? "noindex,nofollow" : "index,follow"}">${alternates}<meta property="og:image" content="${COVER}"><meta name="twitter:image" content="${COVER}"><meta name="twitter:title" content="${escape(title)}"><meta name="twitter:description" content="${escape(description)}">`;
  const nav = [
    link(localePath(locale, "/"), site),
    link(localePath(locale, "/compare"), t("seo.nav.compare")),
    link(localePath(locale, "/regions"), t("seo.nav.regions")),
    link(localePath(locale, "/watchlist"), t("seo.nav.watchlist")),
    link(localePath(locale, "/methodology"), t("seo.nav.method")),
    link(localePath(other, path) + url.search, t("seo.nav.other")),
  ].join(" · ");
  const shell = `<div id="root"><div class="atlas-initial" style="max-width:1100px;margin:auto;padding:32px;font-family:system-ui,'PingFang SC','Noto Sans SC',sans-serif;color:#173a32"><nav>${nav}</nav><main>${body}</main><footer><p>${t("seo.footer")}</p>${link(localePath(locale, "/privacy"), t("seo.nav.privacy"))}</footer></div></div>`;
  return {
    status,
    html: template
      .replace(
        /<html lang="[^"]*"/i,
        `<html lang="${locale === "zh" ? "zh-CN" : "en"}"`
      )
      .replace(/<title>[\s\S]*?<\/title>/i, "")
      .replace(
        /<meta\b[^>]*(?:name|property)=["'](?:description|keywords|robots|og:[^"']+|twitter:[^"']+)["'][^>]*>/gi,
        ""
      )
      .replace("</head>", `${head}</head>`)
      .replace(/<div id="root"><\/div>/, shell),
  };
}
