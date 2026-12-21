// Regenerates src/data/appInventory.json from a QuranApp (Android) checkout.
// Usage: node scripts/sync-app-inventory.mjs [path-to-QuranApp-repo]
// Without a path (or QURANAPP_REPO), the latest app source is shallow-cloned from GitHub.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, execSync } from "node:child_process";

const siteRoot = process.cwd();
const stats = JSON.parse(fs.readFileSync(path.join(siteRoot, "src/data/stats.json"), "utf8"));

let appRoot = process.argv[2] ?? process.env.QURANAPP_REPO;
if (!appRoot) {
  appRoot = fs.mkdtempSync(path.join(os.tmpdir(), "quranapp-src-"));
  const cloneDir = appRoot;
  process.on("exit", () => fs.rmSync(cloneDir, { recursive: true, force: true }));
  console.log(`Cloning ${stats.links.github} (shallow)...`);
  execFileSync("git", ["clone", "--depth", "1", "--quiet", `${stats.links.github}.git`, cloneDir], { stdio: "inherit" });
}
if (!fs.existsSync(path.join(appRoot, "inventory"))) {
  console.error(`${appRoot} is not a QuranApp checkout (no inventory/ directory).`);
  console.error("Usage: node scripts/sync-app-inventory.mjs [path-to-QuranApp-repo]");
  process.exit(1);
}

const siteLocales = ["en", "ar", "fr", "id", "ur", "de", "tr"];
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(appRoot, rel), "utf8"));
// The app's legacy inventory uses "in" for Indonesian.
const normalizeLang = (code) => (code === "in" ? "id" : code);

function groupByLanguage(entries) {
  const map = new Map();
  for (const { lang, name } of entries) {
    const code = normalizeLang(lang);
    if (!map.has(code)) map.set(code, []);
    map.get(code).push(name);
  }
  return [...map].map(([lang, names]) => ({ lang, names }));
}

const translationsInfo = readJson("inventory/translations/available_translations_info.json").translations;
const translations = groupByLanguage(
  Object.values(translationsInfo).flatMap((books) =>
    Object.values(books).map((b) => ({ lang: b.langCode, name: b.displayName || b.book })),
  ),
);

// The API only lists tafsirs supported by the requesting app version.
const appVersionCode = fs
  .readFileSync(path.join(appRoot, "gradle.properties"), "utf8")
  .match(/^quranapp\.versionCode=(\d+)/m)?.[1];

async function loadTafsirs() {
  if (!appVersionCode) throw new Error("quranapp.versionCode not found in gradle.properties");
  const res = await fetch("https://api.alfaazplus.com/quran/tafsirs", {
    headers: { "X-QuranApp-Version": appVersionCode },
  });
  if (!res.ok) throw new Error(`Tafsir API request failed: HTTP ${res.status}`);
  return Object.values((await res.json()).tafsirs).flat().map((t) => ({ lang: t.lang_code, name: t.name }));
}
const tafsirs = groupByLanguage(await loadTafsirs());

// Google Play embeds the live rating as SoftwareApplication JSON-LD on the listing page.
async function loadPlayRating() {
  const url = new URL(stats.links.playStore);
  url.searchParams.set("hl", "en");
  url.searchParams.set("gl", "US");
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Google Play request failed: HTTP ${res.status}`);
  const html = await res.text();
  const rating = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map(([, json]) => JSON.parse(json).aggregateRating)
    .find(Boolean);
  const ratingValue = Math.round(Number(rating?.ratingValue) * 10) / 10;
  const ratingCount = parseInt(rating?.ratingCount, 10);
  if (!ratingValue || !ratingCount) throw new Error("aggregateRating not found on the Google Play listing");
  return { ratingValue, bestRating: 5, ratingCount };
}
const playRating = await loadPlayRating();

const reciters = readJson("inventory/recitations/available_recitations_info_v2.json").reciters.map((r) => {
  const names = { en: r.translations?.en ?? r.reciter };
  for (const lang of siteLocales) {
    const localized = r.translations?.[lang === "id" ? "in" : lang];
    if (localized) names[lang] = localized;
  }
  return { id: r.id, names, style: r.style ?? null };
});

const translationAudio = groupByLanguage(
  readJson("inventory/recitations/available_recitation_translations_info_v2.json").reciters.map((r) => ({
    lang: r.lang_code,
    name: r.book || r.reciter,
  })),
);

const wbw = readJson("inventory/wbw/available_wbw_info_v2.json").wbw.map((w) => ({
  lang: normalizeLang(w.lang_code),
  transliteration: Boolean(w.has_transliteration),
}));

// App-provided script names are only reliable in Arabic-script locales.
const scriptNames = (entry) => {
  const names = { en: entry.name };
  for (const lang of ["ar", "ur"]) if (entry.translations?.[lang]) names[lang] = entry.translations[lang];
  return names;
};
const scripts = readJson("inventory/fonts/available_fonts_info.json").fonts.flatMap((font) => {
  const variants = font.variants ?? [];
  const base = { id: font.id, names: scriptNames(font), tajweed: Boolean(font.tajweed) };
  return variants.length
    ? variants.map((v) => ({ id: v.id, names: scriptNames(v), tajweed: base.tajweed }))
    : [base];
});

const resDir = path.join(appRoot, "shared/src/commonMain/composeResources");
const appLanguages = [
  "en",
  ...fs
    .readdirSync(resDir)
    .filter((d) => d.startsWith("values-"))
    .map((d) => d.slice("values-".length).replace(/-r([A-Z]{2})$/, "-$1")),
];

function readStrings(locale) {
  const file = path.join(resDir, locale === "en" ? "values" : `values-${locale}`, "strings.xml");
  if (!fs.existsSync(file)) return {};
  const xml = fs.readFileSync(file, "utf8");
  return Object.fromEntries(
    [...xml.matchAll(/<string name="([^"]+)"[^>]*>([^<]*)<\/string>/g)].map(([, k, v]) => [k, v.replace(/\\'/g, "'")]),
  );
}

const PROPHET_ALIASES = {
  ibrahim: ["Abraham"],
  ishaq: ["Isaac"],
  ismail: ["Ishmael"],
  yaqub: ["Jacob"],
  yusuf: ["Joseph"],
  musa: ["Moses"],
  harun: ["Aaron"],
  dawud: ["David"],
  sulayman: ["Solomon"],
  isa: ["Jesus"],
  nuh: ["Noah"],
  yunus: ["Jonah"],
  ayyub: ["Job"],
  idrees: ["Enoch", "Idris"],
  lut: ["Lot"],
  zakariyya: ["Zechariah", "Zachariah"],
  yahya: ["John the Baptist"],
  iliyas: ["Elijah", "Ilyas"],
  alyasaa: ["Elisha"],
  saleh: ["Salih"],
  muhammad: ["Mohammed"],
};
// The app's Arabic prophet strings use Persian letterforms (and "إسمایل" drops the ع).
const ARABIC_PROPHET_NAMES = {
  alyasaa: "اليسع",
  ayyub: "أيوب",
  ibrahim: "إبراهيم",
  iliyas: "إلياس",
  isa: "عيسى",
  ismail: "إسماعيل",
  musa: "موسى",
  shuaib: "شعيب",
  sulayman: "سليمان",
  yahya: "يحيى",
  yaqub: "يعقوب",
  yunus: "يونس",
  yusuf: "يوسف",
  zakariyya: "زكريا",
};
const stringsByLocale = Object.fromEntries(siteLocales.map((l) => [l, readStrings(l)]));
const prophets = Object.keys(stringsByLocale.en)
  .filter((k) => /^prophet[A-Z]/.test(k))
  .map((key) => {
    const id = key.slice("prophet".length).toLowerCase();
    const names = {};
    for (const lang of siteLocales) if (stringsByLocale[lang][key]) names[lang] = stringsByLocale[lang][key];
    if (ARABIC_PROPHET_NAMES[id]) names.ar = ARABIC_PROPHET_NAMES[id];
    return { id, names, aliases: PROPHET_ALIASES[id] ?? [] };
  });

let commit = null;
try {
  commit = execSync("git rev-parse --short HEAD", { cwd: appRoot }).toString().trim();
} catch {}

const inventory = { sourceCommit: commit, translations, tafsirs, reciters, translationAudio, wbw, scripts, appLanguages, prophets };
const outFile = path.join(siteRoot, "src/data/appInventory.json");
fs.writeFileSync(outFile, JSON.stringify(inventory, null, 2) + "\n");

const count = (groups) => groups.reduce((n, g) => n + g.names.length, 0);
const report = [
  ["translationsCount", count(translations)],
  ["translationLanguagesCount", translations.length],
  ["recitationsCount", reciters.length],
  ["translationAudioCount", count(translationAudio)],
  ["tafsirsCount", count(tafsirs)],
  ["tafsirLanguagesCount", tafsirs.length],
  ["wbwLanguagesCount", wbw.length],
  ["appLanguagesCount", appLanguages.length],
];
console.log(`Wrote ${path.relative(siteRoot, outFile)} (QuranApp ${commit ?? "unknown commit"})`);
console.log("Updated src/data/stats.json:");
for (const [key, actual] of report) {
  const previous = stats[key];
  // "61+" reads as "more than 61", so open-ended counts sit one below the real total.
  stats[key] = String(previous).endsWith("+") ? `${actual - 1}+` : String(actual);
  const change = stats[key] === previous ? "" : `  (was ${previous})`;
  console.log(`  ${key.padEnd(26)} app: ${String(actual).padEnd(4)} -> ${stats[key]}${change}`);
}
for (const [key, value] of Object.entries(playRating)) {
  const change = stats[key] === value ? "" : `  (was ${stats[key]})`;
  stats[key] = value;
  console.log(`  ${key.padEnd(26)} Play:${String(value).padEnd(4)} -> ${value}${change}`);
}
fs.writeFileSync(path.join(siteRoot, "src/data/stats.json"), JSON.stringify(stats, null, 2) + "\n");
console.log(`  prophets: ${prophets.length}, scripts: ${scripts.length}`);
