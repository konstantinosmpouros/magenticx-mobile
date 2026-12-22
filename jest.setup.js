/** Stand-ins for the native parts a test cannot run. Reanimated brings its own, through the resolver. */
require("react-native-reanimated").setUpTests();

jest.mock("react-native-keyboard-controller", () =>
  require("react-native-keyboard-controller/jest"),
);
// Skia is native code: the tests draw the still body, as the web preview does.
jest.mock("@/shared/ui/pet/LiquidBody", () => jest.requireActual("@/shared/ui/pet/LiquidBody.web"));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
