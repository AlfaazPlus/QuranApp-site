import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import { satteri } from "@astrojs/markdown-satteri";
import sitemap, { ChangeFreqEnum } from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import trailingSlash from "./src/integrations/trailingSlash.mjs";
import { statTokensPlugin } from "./src/data/tokens.mjs";
import guides from "./src/data/guides.json" with { type: "json" };

const locales = ["en", "ar", "fr", "id", "ur", "de", "tr"];
const localePrefix = new RegExp(`^/(${locales.filter((l) => l !== "en").join("|")})(?=/)`);
const guideUpdated = new Map(Object.values(guides).map((g) => [g.path, g.updated]));
const latestGuideUpdate = [...guideUpdated.values()].sort().at(-1);

// lastmod only where we know the real content date; a build-time date on every URL would be noise.
function lastmodFor(url) {
  const path = new URL(url).pathname.replace(localePrefix, "");
  if (guideUpdated.has(path)) return guideUpdated.get(path);
  if (path === "/guides/") return latestGuideUpdate;
}

export default defineConfig({
  site: "https://quran.alfaazplus.com",
  trailingSlash: "always",
  i18n: {
    defaultLocale: "en",
    locales,
    routing: {
      prefixDefaultLocale: false,
    },
  },
  integrations: [
    trailingSlash(),
    mdx({ processor: satteri({ mdastPlugins: [statTokensPlugin] }) }),
    sitemap({
      filter: (page) => !/\/404\/?$/.test(new URL(page).pathname),
      changefreq: ChangeFreqEnum.MONTHLY,
      serialize(item) {
        const lastmod = lastmodFor(item.url);
        return lastmod ? { ...item, lastmod } : item;
      },
      i18n: {
        defaultLocale: "en",
        locales: {
          en: "en",
          ar: "ar",
          fr: "fr",
          id: "id",
          ur: "ur",
          de: "de",
          tr: "tr",
        },
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
