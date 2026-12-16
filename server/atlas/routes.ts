import type { Express, Request, Response, NextFunction } from "express";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import type {
  Capability,
  SavedSearch,
  Track,
  TrackObservation,
} from "../../shared/atlas";
import { asLocale, findLocalizedOffer, findOffer, getCatalog } from "./catalog";
import { type Locale } from "../../shared/i18n";
import { contentMessages } from "../../shared/i18n/content";
import {
  AtlasError,
  createItem,
  getItem,
  listItems,
  removeItem,
  updateItem,
} from "./repository";
import {
  amountSchema,
  cleanWebUrl,
  currencySchema,
  detectProvider,
  ownerHash,
  trackCreateSchema,
  trackPatchSchema,
} from "./validation";
import { getReferenceRates } from "./rates";

type Handler = (req: Request, res: Response) => Promise<unknown> | unknown;
const wrap =
  (handler: Handler) => (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve()
      .then(() => handler(req, res))
      .catch(next);
  };
const recent = new Map<string, { count: number; start: number }>();
function requestLocale(req: Request): Locale {
  return asLocale(req.query.lang ?? req.headers["x-atlas-lang"]);
}
const say = (locale: Locale, message: string) =>
  contentMessages[message]?.[locale] ?? message;
function privateOwner(req: Request, res: Response) {
  res.set("Cache-Control", "private, no-store");
  const owner = ownerHash(req.headers["x-atlas-key"]);
  const now = Date.now();
  const entry = recent.get(owner);
  if (!entry || now - entry.start > 60_000)
    recent.set(owner, { count: 1, start: now });
  else if (++entry.count > 90)
    throw new AtlasError(
      429,
      "Too many workspace requests. Please wait a minute."
    );
  if (recent.size > 5000)
    for (const [k, v] of recent) if (now - v.start > 60_000) recent.delete(k);
  return owner;
}
function snapshot(offerId: string, now: string): TrackObservation {
  const offer = findOffer(offerId)!;
  return {
    id: randomUUID(),
    type: "catalog",
    amount: offer.price,
    currency: offer.currency || "USD",
    priceLabel: offer.priceLabel,
    sourceUrl: offer.sourceUrl,
    observedAt: now,
    note: "Published catalog snapshot. This is not a live checkout check.",
    catalogFingerprint: createHash("sha256")
      .update(
        JSON.stringify({
          price: offer.price,
          currency: offer.currency,
          priceLabel: offer.priceLabel,
          status: offer.status,
          billing: offer.billing,
          term: offer.term,
          renewal: offer.renewal,
          code: offer.code,
          sourceUrl: offer.sourceUrl,
          endDate: offer.endDate,
        })
      )
      .digest("hex"),
  };
}
function enrich(track: Track, locale: Locale = "en"): Track {
  return {
    ...track,
    // System-written catalog snapshots are shown in the reader's language; user notes stay verbatim.
    observations: track.observations.map(o =>
      o.type === "catalog"
        ? {
            ...o,
            priceLabel: say(locale, o.priceLabel),
            note: say(locale, o.note),
          }
        : o
    ),
    currentOffer: track.offerId
      ? findLocalizedOffer(track.offerId, locale)
      : undefined,
  };
}
const capabilities: Capability[] = [
  {
    id: "catalog",
    title: "Deal Atlas catalog",
    status: "Available now",
    detail:
      "Follow published editorial records. Check now compares the latest published catalog with your previous snapshot. It does not re-test a merchant checkout.",
    documentationUrl: "/methodology",
  },
  {
    id: "amazon",
    title: "Amazon products",
    status: "Authorization required",
    detail:
      "Save a product URL and target price, then record your own observations. Amazon Creators API / licensed historical data are not connected. No unattended checks or automatic price alerts run for these links.",
    documentationUrl:
      "https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction",
  },
  {
    id: "shopify",
    title: "Shopify stores & products",
    status: "Store authorization required",
    detail:
      "Save any public HTTPS store or product link. Automated access requires a permitted store integration or merchant feed; public product JSON is not treated as blanket permission. Manual observations remain available.",
    documentationUrl: "https://shopify.dev/docs/api/storefront",
  },
  {
    id: "other",
    title: "Other merchant links",
    status: "Manual observations",
    detail:
      "URL, target price and user-reported observations are stored privately. We do not fetch arbitrary user URLs, bypass restrictions, or claim a live price feed.",
    documentationUrl: "/methodology",
  },
];

export function registerAtlasRoutes(app: Express) {
  app.get("/api/catalog", (req, res) =>
    res.set("Cache-Control", "no-store").json(getCatalog(requestLocale(req)))
  );
  app.get("/api/capabilities", (req, res) => {
    const locale = requestLocale(req);
    res.set("Vary", "X-Atlas-Lang").json({
      capabilities: capabilities.map(c => ({
        ...c,
        title: say(locale, c.title),
        status: say(locale, c.status),
        detail: say(locale, c.detail),
      })),
    });
  });
  app.get(
    "/api/fx",
    wrap(async (_req, res) =>
      res
        .set("Cache-Control", "public, max-age=1800")
        .json(await getReferenceRates())
    )
  );

  app.get(
    "/api/tracks",
    wrap(async (req, res) => {
      const owner = privateOwner(req, res);
      const locale = requestLocale(req);
      res.json({
        tracks: (await listItems<Track>(owner, "track")).map(t =>
          enrich(t, locale)
        ),
      });
    })
  );
  app.post(
    "/api/tracks",
    wrap(async (req, res) => {
      const owner = privateOwner(req, res);
      const input = trackCreateSchema.parse(req.body);
      const offer = input.offerId ? findOffer(input.offerId) : undefined;
      if (input.offerId && !offer)
        throw new AtlasError(
          404,
          "The selected catalog offer no longer exists."
        );
      if (!offer && !input.url)
        throw new AtlasError(
          400,
          "Choose a catalog offer or enter a public HTTPS URL."
        );
      const url = cleanWebUrl(offer?.sourceUrl || input.url!);
      const tracks = await listItems<Track>(owner, "track");
      const existing = tracks.find(t =>
        offer ? t.offerId === offer.id : !t.offerId && t.url === url
      );
      if (existing)
        return res.json({
          track: enrich(existing, requestLocale(req)),
          duplicate: true,
        });
      if (tracks.length >= 100)
        throw new AtlasError(
          400,
          "This workspace supports up to 100 tracked items. Export or remove an item first."
        );
      const detected = detectProvider(url);
      const provider = offer
        ? "catalog"
        : input.provider && input.provider !== "catalog"
          ? input.provider
          : detected;
      const now = new Date().toISOString();
      const requiresAccess = provider === "amazon" || provider === "shopify";
      const track: Track = {
        id: randomUUID(),
        offerId: offer?.id || null,
        url,
        label: input.label || offer?.brand || new URL(url).hostname,
        targetPrice: input.targetPrice ?? null,
        currency: input.currency || offer?.currency || "USD",
        provider,
        mode: offer ? "catalog" : "manual",
        status: offer
          ? "catalog_following"
          : requiresAccess
            ? "needs_authorization"
            : "manual_only",
        reason: offer
          ? "Following the published catalog, not a live merchant feed."
          : requiresAccess
            ? "No authorized source API or merchant feed is connected. Manual observations are available; automatic checks and alerts are not running."
            : "Manual price journal. This external URL is not automatically monitored.",
        createdAt: now,
        updatedAt: now,
        lastCheckedAt: offer ? now : null,
        lastAttemptAt: null,
        observations: offer ? [snapshot(offer.id, now)] : [],
      };
      await createItem(owner, "track", track);
      res.status(201).json({ track: enrich(track, requestLocale(req)) });
    })
  );
  app.patch(
    "/api/tracks/:id",
    wrap(async (req, res) => {
      const owner = privateOwner(req, res);
      const patch = trackPatchSchema.parse(req.body);
      const record = await getItem<Track>(owner, "track", req.params.id);
      const track = {
        ...record.value,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await updateItem(owner, "track", track.id, record.version, track);
      res.json({ track: enrich(track, requestLocale(req)) });
    })
  );
  app.delete(
    "/api/tracks/:id",
    wrap(async (req, res) => {
      const owner = privateOwner(req, res);
      await removeItem(owner, "track", req.params.id);
      res.json({ ok: true });
    })
  );
  app.post(
    "/api/tracks/:id/check",
    wrap(async (req, res) => {
      const owner = privateOwner(req, res);
      const record = await getItem<Track>(owner, "track", req.params.id);
      const track = record.value;
      const now = new Date().toISOString();
      track.lastAttemptAt = now;
      track.updatedAt = now;
      let changed = false;
      let message = track.reason;
      const offer = track.offerId ? findOffer(track.offerId) : undefined;
      if (offer) {
        const next = snapshot(offer.id, now);
        const previous = [...track.observations]
          .reverse()
          .find(o => o.type === "catalog");
        changed =
          !previous ||
          (previous.catalogFingerprint
            ? previous.catalogFingerprint !== next.catalogFingerprint
            : previous.amount !== next.amount ||
              previous.currency !== next.currency ||
              previous.priceLabel !== next.priceLabel);
        if (changed)
          track.observations = [...track.observations, next].slice(-200);
        track.lastCheckedAt = now;
        message = changed
          ? "A published catalog difference was recorded. This is not a fresh merchant checkout verification."
          : "The latest published catalog is unchanged. Merchant source verification time has not been advanced.";
      } else if (track.offerId) {
        message =
          "This catalog record is no longer available. Your saved observations are preserved.";
        track.reason = message;
      }
      await updateItem(owner, "track", track.id, record.version, track);
      const locale = requestLocale(req);
      res.json({
        track: enrich(track, locale),
        changed,
        message: say(locale, message),
      });
    })
  );
  app.post(
    "/api/tracks/:id/observations",
    wrap(async (req, res) => {
      const owner = privateOwner(req, res);
      const input = z
        .object({
          amount: amountSchema,
          currency: currencySchema,
          note: z.string().trim().max(1200).default(""),
          sourceUrl: z.string().max(2048).optional(),
        })
        .parse(req.body);
      const record = await getItem<Track>(owner, "track", req.params.id);
      const track = record.value;
      const now = new Date().toISOString();
      track.observations = [
        ...track.observations,
        {
          id: randomUUID(),
          type: "manual",
          amount: input.amount,
          currency: input.currency,
          priceLabel: `${input.currency} ${input.amount.toFixed(2)}`,
          note:
            input.note ||
            "User-reported observation; not independently verified by Deal Atlas.",
          sourceUrl: input.sourceUrl ? cleanWebUrl(input.sourceUrl) : track.url,
          observedAt: now,
        } as TrackObservation,
      ].slice(-200);
      track.updatedAt = now;
      await updateItem(owner, "track", track.id, record.version, track);
      res.status(201).json({ track: enrich(track, requestLocale(req)) });
    })
  );

  app.get(
    "/api/searches",
    wrap(async (req, res) => {
      const owner = privateOwner(req, res);
      res.json({ searches: await listItems<SavedSearch>(owner, "search") });
    })
  );
  app.post(
    "/api/searches",
    wrap(async (req, res) => {
      const owner = privateOwner(req, res);
      const input = z
        .object({
          label: z.string().trim().min(1).max(100),
          query: z.string().trim().max(300),
          filters: z
            .record(z.string().max(40), z.string().max(300))
            .default({}),
        })
        .parse(req.body);
      const allowed = new Set([
        "q",
        "category",
        "region",
        "year",
        "status",
        "source",
        "expiry",
      ]);
      const filters = Object.fromEntries(
        Object.entries(input.filters).filter(([k]) => allowed.has(k))
      );
      const existing = await listItems<SavedSearch>(owner, "search");
      if (existing.length >= 25)
        throw new AtlasError(
          400,
          "You can save up to 25 searches. Remove one first."
        );
      const search: SavedSearch = {
        id: randomUUID(),
        label: input.label,
        query: input.query,
        filters,
        createdAt: new Date().toISOString(),
      };
      await createItem(owner, "search", search);
      res.status(201).json({ search });
    })
  );
  app.delete(
    "/api/searches/:id",
    wrap(async (req, res) => {
      const owner = privateOwner(req, res);
      await removeItem(owner, "search", req.params.id);
      res.json({ ok: true });
    })
  );
  app.post(
    "/api/feedback",
    wrap(async (req, res) => {
      const owner = privateOwner(req, res);
      const input = z
        .object({
          kind: z.enum(["correction", "suggestion"]),
          offerId: z.string().max(100).optional(),
          message: z.string().trim().min(5).max(3000),
          email: z.string().email().max(320).or(z.literal("")).optional(),
        })
        .parse(req.body);
      const feedback = await listItems<{ createdAt: string }>(
        owner,
        "feedback"
      );
      if (
        feedback.filter(
          f => new Date(f.createdAt).getTime() > Date.now() - 86400000
        ).length >= 10
      )
        throw new AtlasError(
          429,
          "Up to 10 editorial requests per day are accepted from one workspace."
        );
      const value = {
        ...input,
        id: randomUUID(),
        status: "queued",
        createdAt: new Date().toISOString(),
      };
      await createItem(owner, "feedback", value);
      res.status(201).json({ id: value.id, status: "queued" });
    })
  );

  app.use(
    "/api",
    (error: unknown, req: Request, res: Response, _next: NextFunction) => {
      const locale = requestLocale(req);
      if (error instanceof z.ZodError)
        return res.status(400).json({
          error: error.issues
            .map(i => `${i.path.join(".")}: ${say(locale, i.message)}`)
            .join("; "),
        });
      if (error instanceof AtlasError)
        return res
          .status(error.status)
          .json({ error: say(locale, error.message) });
      console.error(
        "[Atlas] Request failed:",
        error instanceof Error ? error.message : "Unknown server error"
      );
      res.status(503).json({
        error: say(
          locale,
          "This request could not be saved or loaded. Please retry; no successful action is being claimed."
        ),
      });
    }
  );
}
