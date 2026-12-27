/**
 * Expo's rules plus the one that keeps this codebase in shape: imports go one
 * way only, app → features → shared → core. Crossing it is an error, not a habit.
 */
const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");
const prettier = require("eslint-config-prettier/flat");

/** Forbid importing from the given layers. */
const forbid = (...groups) => ({
  "no-restricted-imports": [
    "error",
    { patterns: groups.map(([group, message]) => ({ group, message })) },
  ],
});

const PLATFORM = [
  ["@/core/platform/*"],
  "Import platform logic from `@/core`, its public surface.",
];
const APP = [["@/app/*"], "Routes are the top layer: nothing imports them."];
const FEATURES = [["@/features/*"], "`shared` and `core` never know a feature."];
const SHARED = [["@/shared/*"], "`core` never knows the app's own code."];

/** Newer than the phone's JavaScript engine: they work in the tests, and stop the app. */
const TOO_NEW = ["toSorted", "toReversed", "toSpliced"].map((property) => ({
  property,
  message: "Hermes does not have it. Copy the list first: `[...list].sort()`.",
}));

module.exports = defineConfig([
  {
    ignores: ["dist/**", ".expo/**", "src/core/platform/**", "tests/core/platform/**"],
  },
  expo,
  prettier,
  { rules: { "no-console": "error", "no-restricted-properties": ["error", ...TOO_NEW] } },
  { files: ["scripts/**"], rules: { "no-console": "off" } },
  {
    files: ["jest.setup.js"],
    languageOptions: {
      globals: { jest: "readonly", beforeAll: "readonly", beforeEach: "readonly" },
    },
  },
  { files: ["src/app/**"], rules: forbid(PLATFORM) },
  { files: ["src/features/**"], rules: forbid(PLATFORM, APP) },
  { files: ["src/shared/**"], rules: forbid(PLATFORM, APP, FEATURES) },
  { files: ["src/core/**"], rules: forbid(APP, FEATURES, SHARED) },
]);
