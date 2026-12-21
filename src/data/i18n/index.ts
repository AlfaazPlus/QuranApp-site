import stats from "../stats.json";
import en from "./en.json";
import ar from "./ar.json";
import fr from "./fr.json";
import id from "./id.json";
import ur from "./ur.json";
import de from "./de.json";
import tr from "./tr.json";

const tokenMap: Record<string, string> = {
  translations: stats.translationsCount,
  translationLanguages: stats.translationLanguagesCount,
  recitations: stats.recitationsCount,
  surahs: stats.surahsCount,
  tafsirs: stats.tafsirsCount,
  tafsirLanguages: stats.tafsirLanguagesCount,
  translationAudio: stats.translationAudioCount,
  wbwLanguages: stats.wbwLanguagesCount,
  appLanguages: stats.appLanguagesCount,
  themeColors: stats.themeColorsCount,
  devMonths: stats.devMonths,
  license: stats.license,
  ratingValue: String(stats.ratingValue),
  bestRating: String(stats.bestRating),
  ratingCount: String(stats.ratingCount),
};

function interpolate<T>(value: T): T {
  if (typeof value === "string") {
    return value.replace(/\{(\w+)\}/g, (match, key) =>
      key in tokenMap ? tokenMap[key] : match
    ) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => interpolate(item)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = interpolate(v);
    }
    return out as T;
  }
  return value;
}

export type LocaleData = typeof en;

export const siteStats = stats;
export const defaultLocale: LocaleData = interpolate(en);
export const localizedPages: LocaleData[] = [
  interpolate(ar),
  interpolate(fr),
  interpolate(id),
  interpolate(ur),
  interpolate(de),
  interpolate(tr),
];
export const allLocales: LocaleData[] = [defaultLocale, ...localizedPages];
export const localeCodes = allLocales.map((l) => l.meta.code);

/**
 * Strip a leading locale prefix (e.g. "/ar/download/" -> "/download/", "/fr/" -> "/").
 */
export function stripLocalePrefix(pathname: string): string {
  const regex = new RegExp(`^/(?:${localizedPages.map((l) => l.meta.code).join("|")})(?=/|$)`);
  const stripped = pathname.replace(regex, "");
  if (!stripped) return "/";
  return stripped.endsWith("/") ? stripped : `${stripped}/`;
}

/**
 * Build a localized path with trailing slash (default locale has no prefix).
 * Example: localePath("ar", "/download/") -> "/ar/download/"
 *          localePath("en", "/download/") -> "/download/"
 */
export function localePath(lang: string, subPath = "/"): string {
  const clean = subPath.startsWith("/") ? subPath : `/${subPath}`;
  const normalized = clean.endsWith("/") ? clean : `${clean}/`;
  if (lang === "en") return normalized;
  return normalized === "/" ? `/${lang}/` : `/${lang}${normalized}`;
}

export type StatLinkKey = keyof typeof stats.links;

export function resolveStatLink(key?: string): string | undefined {
  if (!key) return undefined;
  return stats.links[key as StatLinkKey];
}

export function formatFaqAnswer(faq: {
  a: string;
  linkPrefix?: string;
  linkText?: string;
}): string {
  const parts = [faq.a.trim()];
  if (faq.linkPrefix || faq.linkText) {
    const suffix = `${faq.linkPrefix ?? ""}${faq.linkText ?? ""}`.trim();
    if (suffix) parts.push(suffix);
  }
  return parts.join(" ");
}
