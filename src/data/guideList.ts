import { getEntry } from "astro:content";
import guides from "./guides.json";
import { interpolate } from "./i18n";

export type GuideKey = keyof typeof guides;

interface GuideMeta {
  path: string;
  image: string;
  imageWidth: number;
  imageHeight: number;
  published: string;
  updated: string;
  related?: GuideKey[];
  locales?: string[];
}

const guideMetaMap = guides as Record<GuideKey, GuideMeta>;
const allGuideLocaleCodes = ["en", "ar", "fr", "id", "ur", "de", "tr"];

/** Locales where a given guide is published. Defaults to all 7 locales. */
export function guideLocales(key: GuideKey): string[] {
  return guideMetaMap[key].locales ?? allGuideLocaleCodes;
}

/** Whether a guide exists in the given locale. */
export function isGuideInLocale(key: GuideKey, lang: string): boolean {
  return guideLocales(key).includes(lang);
}

export interface GuideSummary {
  key: GuideKey;
  path: string;
  title: string;
  shortTitle: string;
  description: string;
  published: string;
  updated: string;
  image: string;
  imageWidth: number;
  imageHeight: number;
  readMinutes: number;
}

interface GuideText {
  summary: string;
  takeaways: string[];
  faqs: { q: string; a: string }[];
}

/** Reading time at 200 words a minute, counting the frame text (summary, takeaways, FAQ) and the MDX body without JSX tags. */
export function readMinutesFor(data: GuideText, body = ""): number {
  const words = [data.summary, ...data.takeaways, ...data.faqs.flatMap((f) => [f.q, f.a]), body.replace(/<\/?\w+|\/?>|\w+=/g, " ")]
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

const guideKeys = Object.keys(guides) as GuideKey[];

/** Guide keys, most recently updated first. */
export const guideKeysByRecency = [...guideKeys].sort(
  (a, b) => guides[b].updated.localeCompare(guides[a].updated) || guides[b].published.localeCompare(guides[a].published),
);

/** Route params for the guide pages: `path` "/offline-quran-app/" becomes slug "offline-quran-app". */
export function guidePaths(lang?: string): { key: GuideKey; slug: string }[] {
  return guideKeys
    .filter((key) => !lang || isGuideInLocale(key, lang))
    .map((key) => ({ key, slug: guideMetaMap[key].path.replace(/^\/|\/$/g, "") }));
}

async function guideSummary(key: GuideKey, lang: string): Promise<GuideSummary> {
  const entry = await getEntry("guides", `${key}/${lang}`);
  if (!entry) throw new Error(`Missing guide content: src/content/guides/${key}/${lang}.mdx`);
  const data = interpolate(entry.data);
  const meta = guideMetaMap[key];
  return {
    key,
    path: meta.path,
    title: data.h1,
    shortTitle: data.breadcrumb,
    description: data.description,
    published: meta.published,
    updated: meta.updated,
    image: meta.image,
    imageWidth: meta.imageWidth,
    imageHeight: meta.imageHeight,
    readMinutes: readMinutesFor(data, entry.body),
  };
}

/** Guides available for a locale, most recently updated first. */
export function listGuides(lang: string, keys: GuideKey[] = guideKeysByRecency): Promise<GuideSummary[]> {
  return Promise.all(keys.filter((key) => isGuideInLocale(key, lang)).map((key) => guideSummary(key, lang)));
}
