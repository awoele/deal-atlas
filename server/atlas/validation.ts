import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { z } from "zod";
import { AtlasError } from "./repository";

export function ownerHash(key: unknown): string {
  if (typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key)) {
    throw new AtlasError(
      401,
      "A valid anonymous browser key is required. Allow local storage and retry."
    );
  }
  return createHash("sha256").update(key).digest("hex");
}
export function cleanWebUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new AtlasError(400, "Enter a complete HTTPS product or shop URL.");
  }
  const host = url.hostname.toLowerCase();
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    isIP(host.replace(/^\[|\]$/g, "")) ||
    !host.includes(".") ||
    /(^|\.)(localhost|local|internal|test|invalid)$/.test(host) ||
    host.length > 253
  ) {
    throw new AtlasError(
      400,
      "Only public HTTPS store URLs are accepted; local addresses and credentials are not allowed."
    );
  }
  if (url.toString().length > 2048)
    throw new AtlasError(400, "URL is too long.");
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (/^utm_/i.test(key) || ["fbclid", "gclid"].includes(key.toLowerCase()))
      url.searchParams.delete(key);
  }
  return url.toString();
}
export function detectProvider(url: string): "amazon" | "shopify" | "other" {
  const host = new URL(url).hostname;
  if (/(^|\.)amazon\.(com|co\.uk|de|fr|it|es|nl|se|pl|com\.be|ie)$/.test(host))
    return "amazon";
  if (/(^|\.)myshopify\.com$/.test(host)) return "shopify";
  return "other";
}
export const currencySchema = z
  .string()
  .regex(/^[A-Z]{3}$/, "Use a three-letter currency code.");
export const amountSchema = z
  .number()
  .finite()
  .nonnegative()
  .max(1_000_000_000);
export const trackCreateSchema = z.object({
  offerId: z.string().min(1).max(100).optional(),
  url: z.string().max(2048).optional(),
  label: z.string().trim().min(1).max(150).optional(),
  targetPrice: amountSchema.nullable().optional(),
  currency: currencySchema.optional(),
  provider: z.enum(["catalog", "amazon", "shopify", "other"]).optional(),
});
export const trackPatchSchema = z.object({
  label: z.string().trim().min(1).max(150).optional(),
  targetPrice: amountSchema.nullable().optional(),
  currency: currencySchema.optional(),
});
