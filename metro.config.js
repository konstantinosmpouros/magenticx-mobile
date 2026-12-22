/** Expo's own settings, and the avatars' models as files of the app. */
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push("glb", "html");

module.exports = config;
