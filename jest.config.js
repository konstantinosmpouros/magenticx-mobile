/** Unit tests: `tests/` mirrors `src/`. Nothing under `src/app` may be a test, every file there is a route. */
const preset = require("jest-expo/jest-preset");

/** `marked` ships as an ES module, so Babel has to read it too. */
const [packages, ...others] = preset.transformIgnorePatterns;

module.exports = {
  preset: "jest-expo",
  resolver: "react-native-reanimated/jest/resolver",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
  testMatch: ["<rootDir>/tests/**/*.test.ts?(x)"],
  transformIgnorePatterns: [packages.replace("(.pnpm|", "(.pnpm|marked|"), ...others],
  moduleNameMapper: {
    // The avatars' models and page: only their names matter here.
    "^@/assets/avatar/.*\\.(glb|html)$": "<rootDir>/tests/file.ts",
    "^@/assets/(.*)$": "<rootDir>/assets/$1",
    "^@/(.*)$": "<rootDir>/src/$1",
  },
};
