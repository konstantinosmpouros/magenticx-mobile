/** Expo's own settings, and the avatars' page as a file of the app. */
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push("html");

// Zod brings its error messages in every language and runs them all at start. It sets English
// up by itself and nobody reads the rest: our words come from i18next.
const ZOD_LANGUAGES = /[\\/]zod[\\/]v4[\\/]locales[\\/]index\.c?js$/;
config.resolver.resolveRequest = (context, name, platform) => {
  const found = context.resolveRequest(context, name, platform);
  return ZOD_LANGUAGES.test(found.filePath ?? "") ? { type: "empty" } : found;
};

module.exports = config;
