/** Stand-ins for the native parts a test cannot run. Reanimated brings its own, through the resolver. */
process.env.EXPO_PUBLIC_API_URL = "http://localhost:8050";
require("react-native-gesture-handler/jestSetup");
require("react-native-reanimated").setUpTests();

// Gestures reach for the UI thread's runtime as they load, and a test has none.
jest.mock(
  "react-native-gesture-handler/lib/module/handlers/gestures/installUIRuntimeBindings",
  () => ({
    installUIRuntimeBindings: () => undefined,
  }),
);
jest.mock("react-native-keyboard-controller", () =>
  require("react-native-keyboard-controller/jest"),
);
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
// The streaming fetch is native too. In a test both are the same stand-in.
jest.mock("expo/fetch", () => ({ fetch: (...request) => globalThis.fetch(...request) }));
// No microphone and no speaker in a test, and nobody to allow them.
jest.mock("expo-audio", () => ({
  AudioModule: {},
  getRecordingPermissionsAsync: async () => ({ granted: false }),
  requestRecordingPermissionsAsync: async () => ({ granted: false }),
  setAudioModeAsync: async () => undefined,
}));
jest.mock("expo-file-system", () => ({ File: class {}, Paths: {} }));
jest.mock("react-native-webview", () => ({ WebView: () => null }));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: async () => undefined,
  deactivateKeepAwake: async () => undefined,
}));
// Skia is native code: the tests draw the still body, as the web preview does.
jest.mock("@/shared/ui/pet/LiquidBody", () => jest.requireActual("@/shared/ui/pet/LiquidBody.web"));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// The remembered choices are read once at start: every test begins after that, as every screen does.
beforeAll(async () => {
  const { usePreferences } = require("@/shared/preferences");
  if (!usePreferences.persist.hasHydrated()) await usePreferences.persist.rehydrate();
});

// A test begins once the way into the app is over. The way in has tests of its own.
beforeEach(() => require("@/shared/ui/arrival").useArrival.setState({ stage: "here" }));
