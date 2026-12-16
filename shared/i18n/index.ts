import core from "./ui-core.json";
import common from "./ui-common.json";
import publicCopy from "./ui-public.json";
import privateCopy from "./ui-private.json";
import seoCopy from "./ui-seo.json";
import serverCopy from "./server-messages.json";

export type Locale = "zh" | "en";
export type MessagePair = { zh: string; en: string };
export type MessageMap = Record<string, MessagePair>;
export const messages: MessageMap = { ...core, ...common, ...publicCopy, ...privateCopy, ...seoCopy };
/** API strings that can reach the browser verbatim (errors, track reasons, notes). */
export const serverMessages = serverCopy as MessageMap;
export function translate(locale: Locale, key: string, variables: Record<string, string | number> = {}) {
  const pair = messages[key];
  const template = pair ? pair[locale] : key;
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name) => (variables[name] === undefined ? match : String(variables[name])));
}
const reverse = new Map<string, MessagePair>();
for (const pair of [...Object.values(serverMessages), ...Object.values(messages)]) {
  if (!reverse.has(pair.en)) reverse.set(pair.en, pair);
  if (!reverse.has(pair.zh)) reverse.set(pair.zh, pair);
}
export function localizeText(locale: Locale, text: string) {
  const pair = serverMessages[text] || reverse.get(text);
  return pair ? pair[locale] : text;
}
export function getBrowserLocale(): Locale {
  return typeof window !== "undefined" && /^\/en(?:\/|$)/.test(window.location.pathname) ? "en" : "zh";
}
export function splitLocalePath(pathname: string): { locale: Locale; path: string; explicit: boolean } {
  const matched = /^\/(zh|en)(?=\/|$)/.exec(pathname);
  if (matched) return { locale: matched[1] as Locale, path: pathname.slice(matched[0].length) || "/", explicit: true };
  return { locale: pathname === "/" ? "zh" : "en", path: pathname, explicit: false };
}
export function localePath(locale: Locale, path = "/") {
  if (/^(?:[a-z]+:|\/\/|#)/i.test(path) || path.startsWith("/api/")) return path;
  const leading = path.startsWith("/") ? path : `/${path}`;
  const withoutLocale = leading.replace(/^\/(zh|en)(?=\/|\?|#|$)/, "") || "/";
  return `/${locale}${withoutLocale === "/" ? "" : withoutLocale}`;
}
const REGION_LABELS: MessageMap = {
  US: { zh: "美国", en: "US" },
  UK: { zh: "英国", en: "UK" },
  EU: { zh: "欧盟", en: "EU" },
};
export function categoryLabel(locale: Locale, value: string) {
  const key = `core.category.${value}`;
  return messages[key] ? translate(locale, key) : localizeText(locale, value);
}
export function regionLabel(locale: Locale, value: string) {
  return REGION_LABELS[value]?.[locale] ?? localizeText(locale, value);
}
