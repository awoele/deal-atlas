import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import {
  categoryLabel,
  getBrowserLocale,
  localePath,
  localizeText,
  regionLabel,
  translate,
  type Locale,
} from "@shared/i18n";

function valueFor(locale: Locale) {
  return {
    locale,
    t: (key: string, variables?: Record<string, string | number>) =>
      translate(locale, key, variables),
    tx: (text: string) => localizeText(locale, text),
    langPath: (path = "/", targetLocale: Locale = locale) =>
      localePath(targetLocale, path),
    categoryLabel: (value: string) => categoryLabel(locale, value),
    regionLabel: (value: string) => regionLabel(locale, value),
  };
}
const LocaleContext = createContext(valueFor(getBrowserLocale()));
// The edition is chosen by the URL prefix (/zh or /en) for the whole page load;
// switching language is a full navigation to the matching path in the other edition.
export function LocaleProvider({ children }: { children: ReactNode }) {
  const locale = getBrowserLocale();
  const value = useMemo(() => valueFor(locale), [locale]);
  useEffect(() => {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
  }, [locale]);
  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}
export const useI18n = () => useContext(LocaleContext);
