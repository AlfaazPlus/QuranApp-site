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

  // Search Console: one permanent redirect per page, slash-only sitemap, robots.txt pointing at it
  const siteUrl = "https://quran.alfaazplus.com";
  const pagePaths = htmlFiles.map((f) => "/" + path.relative(distDir, f).replace(/\\/g, "/").replace(/index\.html$/, ""));
  const redirectsPath = path.join(distDir, "_redirects");
  const redirects = fs.existsSync(redirectsPath) ? fs.readFileSync(redirectsPath, "utf8").split("\n") : [];
  if (!redirects.length) errors.push("dist/_redirects not found");
  for (const page of pagePaths) {
    if (page !== "/" && !redirects.includes(`${page.slice(0, -1)} ${page} 301`)) {
      errors.push(`dist/_redirects has no permanent redirect for ${page.slice(0, -1)}`);
    }
  }

  const sitemapPath = path.join(distDir, "sitemap-0.xml");
  if (!fs.existsSync(sitemapPath)) {
    errors.push("dist/sitemap-0.xml not found");
  } else {
    const locs = [...fs.readFileSync(sitemapPath, "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const expected = new Set(pagePaths.map((p) => siteUrl + p));
    for (const loc of locs) if (!expected.has(loc)) errors.push(`Sitemap URL is not a built page: ${loc}`);
    if (locs.length !== expected.size) errors.push(`Sitemap lists ${locs.length} URLs, expected ${expected.size}`);
  }

  const finderItems = (fs.readFileSync(path.join(distDir, "features/index.html"), "utf8").match(/data-finder-item/g) || []).length;
  for (const page of ["index.html", "offline-quran-app/index.html"]) {
    if (!fs.readFileSync(path.join(distDir, page), "utf8").includes(`Search ${finderItems} features`)) {
      errors.push(`Feature finder link on ${page} doesn't show the ${finderItems} entries rendered on /features/`);
    }
  }

  const robots = fs.readFileSync(path.join(distDir, "robots.txt"), "utf8");
  if (!robots.includes(`Sitemap: ${siteUrl}/sitemap-index.xml`)) errors.push("robots.txt does not reference sitemap-index.xml");

  const tokenRe = new RegExp(`\\{(${Object.keys(tokenMap).join("|")})\\}`);
  const ownUrlRe = /<(?:link|meta)\b[^>]*?(?:href|content)="(https:\/\/quran\.alfaazplus\.com[^"]*)"/g;
  const anyHrefRe = /\bhref="(\/[^"#?]*)"/g;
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

    // Canonical, hreflang, og:url and internal links must use the trailing-slash URL
    let u;
    while ((u = ownUrlRe.exec(html)) !== null) {
      const urlPathname = new URL(u[1]).pathname;
      if (!urlPathname.endsWith("/") && !urlPathname.split("/").pop().includes(".")) {
        errors.push(`URL without trailing slash in <head> of ${rel}: ${u[1]}`);
      }
    }
    while ((u = anyHrefRe.exec(html)) !== null) {
      if (!u[1].endsWith("/") && !u[1].split("/").pop().includes(".")) {
        errors.push(`Internal link without trailing slash in ${rel}: ${u[1]}`);
      }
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
