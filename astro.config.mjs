import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import trailingSlash from "./src/integrations/trailingSlash.mjs";

export default defineConfig({
  site: "https://quran.alfaazplus.com",
  trailingSlash: "always",
  i18n: {
    defaultLocale: "en",
    locales: ["en", "ar", "fr", "id", "ur", "de", "tr"],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  integrations: [
    trailingSlash(),
    sitemap({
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
