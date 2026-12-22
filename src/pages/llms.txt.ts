import type { APIRoute } from "astro";
import { allLocales, localePath, siteStats } from "../data/i18n";
import { listGuides } from "../data/guideList";

export const GET: APIRoute = async () => {
  const baseUrl = siteStats.baseUrl;
  const guideLines = (await listGuides("en")).map((g) => `- [${g.title}](${baseUrl}${g.path}): ${g.description}`).join("\n");
  const languagesList = allLocales
    .map((l) => `${l.meta.label} (\`${localePath(l.meta.code, "/")}\`)`)
    .join(", ");

  const content = `# QuranApp

> Free, open-source (${siteStats.license}), privacy-focused, and ad-free Qur'an reader for Android by AlfaazPlus.

## Key Facts
- Translations: ${siteStats.translationsCount} translations across ${siteStats.translationLanguagesCount} languages
- Recitations: ${siteStats.recitationsCount} reciters with verse-by-verse highlighting, repeat loops, and offline playback
- Features: Tafsir, word-by-word translation & transliteration, audio pronunciation, Uthmani & IndoPak scripts, spotlight mode, custom & dynamic themes, global search, bookmarks, notes, collections, local file backups
- Privacy: Zero ads, zero analytics/tracking, zero accounts, no GPS/camera/contacts permissions
- License: ${siteStats.license} (open-source since ${siteStats.openSourceSinceIso})
- Platform: Android (Google Play, official AlfaazPlus F-Droid repo, IzzyOnDroid, direct GitHub APK). iOS planned.

## Pages
- Home: ${baseUrl}/
- Download: ${baseUrl}/download/
- Features: ${baseUrl}/features/
- Screenshots: ${baseUrl}/screenshots/
- Help: ${baseUrl}/help/
- Contact: ${baseUrl}/contact/
- Guides: ${baseUrl}/guides/
- Privacy Policy: ${baseUrl}/privacy-policy/

## Guides
${guideLines}

## External Links
- Google Play: ${siteStats.links.playStore}
- Official F-Droid Repo: ${siteStats.links.fdroidSite} (repo URL: ${siteStats.fdroidRepoUrl})
- IzzyOnDroid (F-Droid): ${siteStats.links.izzyOnDroid}
- GitHub: ${siteStats.links.github}
- Companion app (Hadith): ${siteStats.links.sunnahapp}
- AlfaazPlus: ${siteStats.links.alfaazplus}
- Community: Discord ${siteStats.links.discord}, Matrix ${siteStats.links.matrix}, Telegram ${siteStats.links.telegram}
- Bug reports: ${siteStats.links.githubNewIssue}
- Email: ${siteStats.contactEmail}
- Donate: ${siteStats.links.donate}

## Languages
- ${languagesList}
`;

  return new Response(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
};
