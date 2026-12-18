import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const distDir = path.join(root, "dist");
const i18nDir = path.join(root, "src/data/i18n");
const locales = ["en", "ar", "fr", "id", "ur", "de", "tr"];
const nonDefaultLocales = locales.filter((l) => l !== "en");
const errors = [];

// 1. i18n key parity + no hardcoded store/repo URLs
function collectKeys(obj, prefix = "") {
  const out = [];
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => out.push(...collectKeys(v, `${prefix}[${i}]`)));
  } else if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      out.push(...collectKeys(v, prefix ? `${prefix}.${k}` : k));
    }
  } else {
    out.push(prefix);
  }
  return out;
}

const enData = JSON.parse(fs.readFileSync(path.join(i18nDir, "en.json"), "utf8"));
const stats = JSON.parse(fs.readFileSync(path.join(root, "src/data/stats.json"), "utf8"));
const tokenMap = {
  translations: stats.translationsCount,
  translationLanguages: stats.translationLanguagesCount,
  recitations: stats.recitationsCount,
  surahs: stats.surahsCount,
  devMonths: stats.devMonths,
  license: stats.license,
  ratingValue: String(stats.ratingValue),
  bestRating: String(stats.bestRating),
  ratingCount: String(stats.ratingCount),
};
const interp = (s) => s.replace(/\{(\w+)\}/g, (m, k) => tokenMap[k] ?? m);
const enKeys = new Set(collectKeys(enData));

for (const lang of locales) {
  const raw = fs.readFileSync(path.join(i18nDir, `${lang}.json`), "utf8");
  if (/https?:\/\//.test(raw)) {
    errors.push(`Hardcoded URL found in src/data/i18n/${lang}.json`);
  }
  const parsed = JSON.parse(raw);
  for (const [pageKey, metaObj] of [["home", parsed.meta], ...Object.entries(parsed.pages)]) {
    const t = interp(metaObj.title || "");
    const d = interp(metaObj.description || "");
    if (t.length > 65) errors.push(`${lang}.${pageKey} title > 65 chars (${t.length}): ${t}`);
    if (d.length > 160) errors.push(`${lang}.${pageKey} description > 160 chars (${d.length})`);
  }
  if (lang !== "en") {
    const keys = new Set(collectKeys(parsed));
    const missing = [...enKeys].filter((k) => !keys.has(k));
    const extra = [...keys].filter((k) => !enKeys.has(k));
    if (missing.length) {
      errors.push(`${lang}.json missing ${missing.length} keys: ${missing.slice(0, 5).join(", ")}`);
    }
    if (extra.length) {
      errors.push(`${lang}.json has ${extra.length} extra keys: ${extra.slice(0, 5).join(", ")}`);
    }
  }
}

// 2. Collect built HTML files
function walkHtml(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkHtml(full));
    else if (entry.name.endsWith(".html")) files.push(full);
  }
  return files;
}

if (!fs.existsSync(distDir)) {
  errors.push("dist/ directory not found. Run npm run build first.");
} else {
  const htmlFiles = walkHtml(distDir);
  if (htmlFiles.length !== 70) {
    errors.push(`Expected 70 built HTML pages, found ${htmlFiles.length}`);
  }

  const llmsPath = path.join(distDir, "llms.txt");
  if (!fs.existsSync(llmsPath)) {
    errors.push("dist/llms.txt not found");
  } else {
    const llms = fs.readFileSync(llmsPath, "utf8");
    if (!llms.includes(stats.translationsCount) || !llms.includes(stats.recitationsCount) || !llms.includes(stats.license)) {
      errors.push("dist/llms.txt is out of sync with stats.json");
    }
  }

  const tokenRe = /\{(translations|translationLanguages|recitations|surahs|devMonths|license|ratingValue|bestRating|ratingCount)\}/;
  const jsonLdRe = /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  const hrefRe = /\bhref="(\/[^"#?]*)"/g;
  const srcRe = /\bsrc="(\/images\/[^"?#]+)"/g;
  const nonEnPathRe = new RegExp(`^/(${nonDefaultLocales.join("|")})/`);

  for (const file of htmlFiles) {
    const rel = path.relative(distDir, file);
    const urlPath = "/" + rel.replace(/index\.html$/, "").replace(/\\/g, "/");
    const html = fs.readFileSync(file, "utf8");

    if (tokenRe.test(html)) {
      errors.push(`Un-interpolated {token} found in ${rel}`);
    }

    // Check single <h1>
    const h1Count = (html.match(/<h1\b/gi) || []).length;
    if (h1Count !== 1) {
      errors.push(`Expected 1 <h1> in ${rel}, found ${h1Count}`);
    }

    // Parse all JSON-LD blocks
    let m;
    while ((m = jsonLdRe.exec(html)) !== null) {
      try {
        JSON.parse(m[1]);
      } catch (err) {
        errors.push(`Invalid JSON-LD in ${rel}: ${err.message}`);
      }
    }

    // Check local image src exists in dist/
    while ((m = srcRe.exec(html)) !== null) {
      const assetPath = path.join(distDir, m[1].replace(/^\//, ""));
      if (!fs.existsSync(assetPath)) {
        errors.push(`Missing image asset ${m[1]} referenced in ${rel}`);
      }
    }

    // Check internal links resolve and non-EN pages keep their /[lang]/ prefix (excluding switcher & hreflang)
    const isNonEn = nonEnPathRe.test(urlPath);
    const mainMatch = html.match(/<main[\s\S]*?<\/main>/);
    const mainHtml = mainMatch ? mainMatch[0] : "";
    while ((m = hrefRe.exec(mainHtml)) !== null) {
      const target = m[1];
      if (target.startsWith("/images/") || target.startsWith("/_astro/") || target === "/site.webmanifest") continue;
      const resolved = path.join(distDir, target.replace(/^\//, ""), "index.html");
      if (!fs.existsSync(resolved)) {
        errors.push(`Broken internal link ${target} in ${rel}`);
      }
      if (isNonEn) {
        const pageLang = urlPath.match(nonEnPathRe)[1];
        if (!target.startsWith(`/${pageLang}/`)) {
          errors.push(`Unprefixed/cross-locale link ${target} inside <main> on ${rel}`);
        }
      }
    }
  }

  console.log(`Checked ${htmlFiles.length} HTML pages and ${locales.length} locale files.`);
}

if (errors.length) {
  console.error(`\nVerification failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log("All verification checks passed!");
