import { getEntry } from "astro:content";
import guides from "./guides.json";
import { interpolate } from "./i18n";

export type GuideKey = keyof typeof guides;

export interface GuideSummary {
  key: GuideKey;
  path: string;
  title: string;
  shortTitle: string;
  description: string;
  published: string;
  updated: string;
  image: string;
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
export function guidePaths(): { key: GuideKey; slug: string }[] {
  return guideKeys.map((key) => ({ key, slug: guides[key].path.replace(/^\/|\/$/g, "") }));
}

async function guideSummary(key: GuideKey, lang: string): Promise<GuideSummary> {
  const entry = await getEntry("guides", `${key}/${lang}`);
  if (!entry) throw new Error(`Missing guide content: src/content/guides/${key}/${lang}.mdx`);
  const data = interpolate(entry.data);
  const meta = guides[key];
  return {
    key,
    path: meta.path,
    title: data.h1,
    shortTitle: data.breadcrumb,
    description: data.description,
    published: meta.published,
    updated: meta.updated,
    image: meta.image,
    readMinutes: readMinutesFor(data, entry.body),
  };
}

/** All guides for a locale, most recently updated first. */
export function listGuides(lang: string, keys: GuideKey[] = guideKeysByRecency): Promise<GuideSummary[]> {
  return Promise.all(keys.map((key) => guideSummary(key, lang)));
}
