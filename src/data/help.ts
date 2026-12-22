import type { LocaleData } from "./i18n";

export type HelpCategoryKey = keyof LocaleData["pages"]["help"]["categories"];

export interface HelpImage {
  /** Path under `public/`, e.g. `/images/help/theme.webp`. */
  src: string;
  alt: string;
  caption?: string;
  width?: number;
  height?: number;
}

export interface HelpStepRich {
  text: string;
  tip?: string;
  image?: HelpImage;
}

export type HelpStep = string | HelpStepRich;

export interface HelpNote {
  title?: string;
  text: string;
  tone?: "info" | "warning";
}

export interface HelpGuideEntry {
  title: string;
  summary?: string;
  image?: HelpImage;
  note?: HelpNote;
  steps: HelpStep[];
}

export interface HelpSectionConfig {
  id: string;
  titleKey: HelpCategoryKey;
  /** References into `t.support.guides` (slug used for anchor links). */
  items: Array<{
    index: number;
    slug: string;
    /** Search aliases and synonyms to match broader user queries. */
    keywords?: string[];
    /** Optional default image metadata (used when the locale entry omits `image`). */
    image?: Omit<HelpImage, "alt"> & { alt?: string };
  }>;
}

const IMG = (name: string, width: number, height: number) => ({
  src: `/images/help/${name}.webp`,
  width,
  height,
});

/**
 * Single source of truth for grouping tutorials on `/help/`.
 *
 * Each entry in `t.support.guides` can be simple:
 *   `{ title, steps: ["Step 1", "Step 2"] }`
 * or rich (all fields optional):
 *   `{ title, summary, image: { src, alt, caption, width, height }, note: { title, text, tone }, steps: ["...", { text, tip, image }] }`
 */
export const helpSections: HelpSectionConfig[] = [
  {
    id: "app-settings",
    titleKey: "appSettings",
    items: [
      { index: 0, slug: "app-language", image: IMG("app-language", 788, 1485), keywords: ["language", "locale", "ui", "interface", "menu", "numbers", "numerals", "digits", "arabic numbers", "english", "urdu", "french", "german", "turkish", "indonesian"] },
      { index: 1, slug: "appearance", image: IMG("appearance", 788, 1128), keywords: ["theme", "appearance", "dark mode", "light mode", "night", "amoled", "color", "colour", "accent", "dynamic", "material you", "wallpaper", "background", "system default", "blue", "red", "purple", "violet", "yellow", "mono"] },
      { index: 2, slug: "start-tab", image: IMG("start-tab", 788, 1128), keywords: ["start tab", "home tab", "launch", "open", "default screen", "bottom bar", "library", "quran tab", "startup"] },
      { index: 3, slug: "verse-of-the-day", image: IMG("verse-of-the-day", 788, 1485), keywords: ["verse of the day", "votd", "daily", "reminder", "notification", "alert", "ayah", "permission", "schedule"] },
      { index: 4, slug: "arabic-text", image: IMG("arabic-text", 788, 1485), keywords: ["hide arabic", "show arabic", "arabic text", "translation only", "toggle", "disable arabic"] },
    ],
  },
  {
    id: "reader-settings",
    titleKey: "readerSettings",
    items: [
      { index: 5, slug: "verse-by-verse", image: IMG("layout-verse-by-verse", 788, 1550), keywords: ["verse by verse", "layout", "arabic and translation", "multiple translations", "list mode", "default reader"] },
      { index: 6, slug: "mushaf-layout", image: IMG("layout-mushaf", 788, 1550), keywords: ["mushaf", "page mode", "lines per page", "arabic only", "classic quran", "layout"] },
      { index: 7, slug: "translation-layout", image: IMG("layout-translation", 788, 1550), keywords: ["translation layout", "reading flow", "continuous translation", "translation mode", "page view", "layout"] },
      { index: 8, slug: "text-sizes", image: IMG("text-sizes", 788, 1343), keywords: ["font size", "text size", "zoom", "bigger", "smaller", "scale", "arabic size", "translation size", "readability"] },
      { index: 9, slug: "translations", image: IMG("translations", 788, 1343), keywords: ["translation", "translate", "meaning", "english", "multiple", "download", "offline", "save", "language", "reader"] },
      { index: 10, slug: "tafsir", image: IMG("tafsir", 788, 1343), keywords: ["tafsir", "tafseer", "commentary", "explanation", "exegesis", "meaning", "download", "offline", "ibn kathir", "reader", "tafsir text size"] },
      { index: 11, slug: "scripts", image: IMG("scripts", 788, 1343), keywords: ["script", "font", "arabic", "uthmani", "hafs", "indopak", "kfqpc", "mushaf", "text", "calligraphy", "writing", "download"] },
      { index: 12, slug: "word-by-word", image: IMG("word-by-word", 788, 1343), keywords: ["word by word", "wbw", "transliteration", "pronunciation", "word audio", "tooltip", "below word", "text size", "vocabulary", "learn", "arabic", "meaning"] },
      { index: 13, slug: "auto-scroll", image: IMG("auto-scroll", 788, 1550), keywords: ["auto scroll", "autoscroll", "scroll", "hands free", "reading speed", "automatic"] },
      { index: 14, slug: "keep-screen-on", image: IMG("keep-screen-on", 788, 1343), keywords: ["keep screen on", "awake", "sleep", "timeout", "lock", "dim", "reading", "display"] },
      { index: 15, slug: "verse-options", image: IMG("verse-options", 788, 1550), keywords: ["verse menu", "options", "copy", "bookmark", "collection", "similar verses", "report", "share", "tap verse", "long press"] },
      { index: 16, slug: "footnotes-references", image: IMG("footnotes", 788, 1550), keywords: ["footnote", "footnotes", "superscript", "sup", "quick reference", "referenced verse", "preview", "inline", "chapter info", "surah info", "revelation"] },
    ],
  },
  {
    id: "navigation-discovery",
    titleKey: "navigationDiscovery",
    items: [
      { index: 17, slug: "browse-quran", image: IMG("browse-quran", 788, 1550), keywords: ["navigate", "jump", "chapter", "surah", "juz", "para", "hizb", "page", "verse", "index", "go to"] },
      { index: 18, slug: "search", keywords: ["search", "find", "lookup", "voice search", "arabic search", "filter", "history", "surah", "verse", "matching"] },
      { index: 19, slug: "bookmarks-collections", image: IMG("bookmarks-collections", 788, 1550), keywords: ["bookmarks", "collections", "notes", "read history", "history", "save verse", "range", "library", "last read"] },
      { index: 20, slug: "quranic-topics", keywords: ["topics", "ontology", "theme", "subjects", "explore", "search topics"] },
      { index: 21, slug: "featured-collections", keywords: ["duas", "prophets", "prophetic duas", "etiquette", "solutions", "major sins", "science", "from the quran", "reference"] },
    ],
  },
  {
    id: "audio-recitations",
    titleKey: "audioRecitations",
    items: [
      { index: 22, slug: "audio-options", keywords: ["reciter", "qari", "audio option", "quran only", "translation audio", "both", "group size", "translation only", "player"] },
      { index: 23, slug: "playback-speed", keywords: ["speed", "playback speed", "faster", "slower", "rate", "tempo", "1.5x", "0.75x"] },
      { index: 24, slug: "repeat-end-behaviour", keywords: ["repeat", "loop", "memorize", "hifz", "times", "once", "twice", "end behaviour", "next chapter", "stop", "auto play"] },
      { index: 25, slug: "spotlight-mode", keywords: ["spotlight", "focus", "fullscreen", "lyrics", "karaoke", "highlight", "sync", "player"] },
      { index: 26, slug: "recitations", image: IMG("recitations", 788, 1343), keywords: ["recitation", "audio", "mp3", "qari", "reciter", "listen", "sound", "voice", "download", "offline", "surah", "chapter", "playback", "tilawat", "murottal"] },
    ],
  },
  {
    id: "sharing-widgets",
    titleKey: "sharingWidgets",
    items: [
      { index: 27, slug: "share-as-image", keywords: ["share", "image", "picture", "card", "template", "social", "whatsapp", "instagram", "copy text", "export verse"] },
      { index: 28, slug: "widget", keywords: ["widget", "home screen", "launcher", "player widget", "shortcut", "mini player"] },
    ],
  },
  {
    id: "data-advanced",
    titleKey: "dataAdvanced",
    items: [
      { index: 29, slug: "storage-cleanup", image: IMG("storage-cleanup", 788, 893), keywords: ["storage", "cleanup", "clean", "delete", "remove", "free up space", "disk", "size", "mb", "gb", "clear", "cache"] },
      { index: 30, slug: "backup-export", image: IMG("backup-export", 788, 893), keywords: ["backup", "auto backup", "export", "import", "restore", "transfer", "new phone", "file", "save", "bookmarks", "collections", "settings"] },
      { index: 31, slug: "download-source", image: IMG("download-source", 788, 733), keywords: ["download source", "mirror", "proxy", "server", "slow download", "failed", "connection", "network", "cdn"] },
      { index: 32, slug: "app-logs", image: IMG("app-logs", 788, 733), keywords: ["logs", "crash", "error", "bug", "report", "debug", "diagnostics"] },
      { index: 33, slug: "developer-mode", image: IMG("developer-mode", 788, 733), keywords: ["developer mode", "custom translation", "import translation", "dev", "advanced"] },
    ],
  },
];

export function normalizeHelpStep(step: HelpStep): HelpStepRich {
  return typeof step === "string" ? { text: step } : step;
}

export function getHelpSearchText(entry: HelpGuideEntry, extraKeywords: string[] = []): string {
  const parts = [entry.title, ...extraKeywords];
  if (entry.summary) parts.push(entry.summary);
  if (entry.note?.title) parts.push(entry.note.title);
  if (entry.note?.text) parts.push(entry.note.text);
  for (const s of entry.steps) {
    if (typeof s === "string") {
      parts.push(s);
    } else {
      parts.push(s.text);
      if (s.tip) parts.push(s.tip);
    }
  }
  return parts.join(" ").toLowerCase();
}
