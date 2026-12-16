import { readFile, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";

const sourcePath = process.argv[2];
if (!sourcePath)
  throw new Error(
    "Usage: node scripts/import-catalog.mjs <verified-brands.json>"
  );
const target = path.resolve("server/data/catalog.json");
const input = JSON.parse(await readFile(sourcePath, "utf8"));
const previous = JSON.parse(await readFile(target, "utf8"));
if (!Array.isArray(input.brands) || input.brands.length === 0)
  throw new Error("No verified brand records supplied");
const required = [
  "id",
  "title",
  "description",
  "year",
  "kind",
  "status",
  "discountLabel",
  "priceLabel",
  "billing",
  "term",
  "renewal",
  "regions",
  "sourceUrl",
  "verifiedAt",
  "verificationNotes",
  "datePrecision",
  "tags",
];
const ids = new Set();
const currentYear = Number(input.checkedDate.slice(0, 4));
const isHttps = url => {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
};
const offers = [];
for (const brand of input.brands) {
  if (!brand.id || !brand.brand || !Array.isArray(brand.offers))
    throw new Error("Invalid brand record");
  for (let i = 0; i < brand.offers.length; i++) {
    const raw = brand.offers[i];
    for (const field of required)
      if (raw[field] === undefined || raw[field] === null)
        throw new Error(`${brand.id}: missing ${field}`);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw.id) || ids.has(raw.id))
      throw new Error(`Duplicate or invalid ID: ${raw.id}`);
    ids.add(raw.id);
    if (!isHttps(raw.sourceUrl) || !Number.isFinite(Date.parse(raw.verifiedAt)))
      throw new Error(`${raw.id}: invalid source or review date`);
    if (
      raw.price !== null &&
      (!Number.isFinite(raw.price) ||
        raw.price < 0 ||
        !/^[A-Z]{3}$/.test(raw.currency || ""))
    )
      throw new Error(`${raw.id}: invalid price/currency`);
    if (
      !["live", "upcoming", "unconfirmed", "expired"].includes(raw.status) ||
      !["black-friday", "promotion", "event", "watch"].includes(raw.kind)
    )
      throw new Error(`${raw.id}: invalid kind/status`);
    if (raw.year < currentYear && raw.status !== "expired")
      throw new Error(`${raw.id}: old-year offer cannot be current`);
    const history = i === 0 ? brand.history || [] : [];
    const regionalPrices = i === 0 ? brand.regionalPrices || [] : [];
    for (const h of history)
      if (
        !(h.year < currentYear) ||
        !isHttps(h.sourceUrl) ||
        !Number.isFinite(Date.parse(h.verifiedAt))
      )
        throw new Error(`${raw.id}: invalid historical evidence`);
    for (const r of regionalPrices)
      if (
        (r.price !== null && (!Number.isFinite(r.price) || r.price < 0)) ||
        !isHttps(r.sourceUrl) ||
        !/^[A-Z]{3}$/.test(r.currency) ||
        !Number.isFinite(Date.parse(r.verifiedAt))
      )
        throw new Error(`${raw.id}: invalid regional observation`);
    offers.push({
      ...raw,
      brandId: brand.id,
      brand: brand.brand,
      category: brand.category,
      color: brand.color,
      website: brand.website,
      tagline: brand.tagline,
      endDateLabel:
        brand.id === "nordvpn" ? "Extra-months window ends" : "Ends",
      history,
      regionalPrices,
      limitations: brand.limitations || [],
    });
  }
}
const now = new Date().toISOString();
const changes = [...(previous.changes || [])];
const material = [
  "title",
  "price",
  "currency",
  "priceLabel",
  "discountLabel",
  "billing",
  "term",
  "renewal",
  "regions",
  "status",
  "kind",
  "code",
  "sourceUrl",
  "termsUrl",
  "startDate",
  "endDate",
  "datePrecision",
];
for (const offer of offers) {
  const old = previous.offers.find(o => o.id === offer.id);
  const fields = old
    ? material
        .filter(k => JSON.stringify(old[k]) !== JSON.stringify(offer[k]))
        .map(field => ({
          field,
          oldValue:
            typeof old[field] === "string"
              ? old[field]
              : JSON.stringify(old[field] ?? null),
          newValue:
            typeof offer[field] === "string"
              ? offer[field]
              : JSON.stringify(offer[field] ?? null),
        }))
    : [];
  const kind = !old
    ? "added"
    : fields.length
      ? "changed"
      : old.verifiedAt !== offer.verifiedAt
        ? "verification"
        : null;
  if (kind)
    changes.push({
      id: randomUUID(),
      offerId: offer.id,
      kind,
      at: now,
      sourceUrl: offer.sourceUrl,
      fields,
    });
}
for (const old of previous.offers)
  if (!ids.has(old.id))
    changes.push({
      id: randomUUID(),
      offerId: old.id,
      kind: "removed",
      at: now,
      sourceUrl: old.sourceUrl,
      fields: [],
    });
const version = `${input.checkedDate}-${createHash("sha256").update(JSON.stringify(offers)).digest("hex").slice(0, 12)}`;
const catalog = {
  checkedDate: input.checkedDate,
  version,
  offers,
  notices: [
    "Source reviews are dated observations, not a checkout guarantee. Black Friday and ordinary promotions are labelled separately.",
    "External Amazon and Shopify links support private saving and manual observations only until an authorized data source is connected.",
    "Many software listings start as community leads from the MIT-licensed mRs-/Black-Friday-Deals list. Each was opened on its official page; only offers whose evidence appears verbatim there are marked live, the rest stay in Watch & verify.",
  ],
  changes: changes.slice(-2000),
};
await writeFile(target, JSON.stringify(catalog, null, 2) + "\n");
console.log(
  JSON.stringify({
    version,
    brands: input.brands.length,
    offers: offers.length,
    historical: offers.reduce((n, o) => n + o.history.length, 0),
    regional: offers.reduce((n, o) => n + o.regionalPrices.length, 0),
    changes: changes.length,
  })
);
