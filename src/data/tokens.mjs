import stats from "./stats.json" with { type: "json" };

/** Values for the `{token}` placeholders used in i18n JSON and guide MDX. */
export const tokenMap = {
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
  fdroidRepoUrl: stats.fdroidRepoUrl,
  fdroidFingerprint: stats.fdroidFingerprint,
};

export const fillTokens = (text) => text.replace(/\{(\w+)\}/g, (match, key) => (key in tokenMap ? tokenMap[key] : match));

/** Sätteri MDAST plugin: turns `{recitations}`-style MDX expressions (and tokens inside inline code) into their stats.json value. */
export const statTokensPlugin = {
  name: "stat-tokens",
  mdxTextExpression(node) {
    const value = tokenMap[node.value.trim()];
    if (value !== undefined) return { type: "text", value };
  },
  inlineCode(node) {
    const value = fillTokens(node.value);
    if (value !== node.value) return { type: "inlineCode", value };
  },
};
