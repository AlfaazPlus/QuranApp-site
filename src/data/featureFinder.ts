import catalog from "./featureCatalog.json";
import inventory from "./appInventory.json";

// Must cover every group FeatureFinder renders: hand-written categories plus each inventory list.
export const featureFinderEntryCount =
  catalog.reduce((sum, cat) => sum + cat.items.length, 0) +
  inventory.translations.length +
  inventory.tafsirs.length +
  inventory.translationAudio.length +
  inventory.wbw.length +
  inventory.reciters.length +
  inventory.scripts.length +
  inventory.appLanguages.length +
  inventory.prophets.length;
