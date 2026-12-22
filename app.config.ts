/**
 * The app's identity and native configuration.
 *
 * One codebase builds three apps that can sit side by side on a phone, chosen by
 * `APP_VARIANT` (set per profile in eas.json): development, preview, production.
 * The `ios/` and `android/` folders are generated from this file and never edited.
 *
 * The production id is permanent once the app is in a store.
 */
import type { ConfigContext, ExpoConfig } from "expo/config";

const VARIANTS = {
  development: { name: "MX Dev", id: "com.magenticx.app.dev", scheme: "magenticx-dev" },
  preview: { name: "MX Preview", id: "com.magenticx.app.preview", scheme: "magenticx-preview" },
  production: { name: "MX", id: "com.magenticx.app", scheme: "magenticx" },
} as const;

type Variant = keyof typeof VARIANTS;

/** The variant to build. An unknown name stops the build instead of shipping the wrong app. */
function readVariant(): Variant {
  const value = process.env.APP_VARIANT ?? "development";
  if (value in VARIANTS) return value as Variant;
  throw new Error(
    `Unknown APP_VARIANT "${value}". Use one of: ${Object.keys(VARIANTS).join(", ")}`,
  );
}

const INK = "#0a0a0c";
const PAPER = "#ffffff";
const MICROPHONE = "Talk to your agents.";

export default ({ config }: ConfigContext): ExpoConfig => {
  const variant = VARIANTS[readVariant()];
  return {
    ...config,
    name: variant.name,
    slug: "magenticx-mobile",
    version: "0.1.0",
    scheme: variant.scheme,
    orientation: "portrait",
    userInterfaceStyle: "automatic",
    icon: "./assets/images/icon-light.png",
    ios: {
      bundleIdentifier: variant.id,
      supportsTablet: true,
      icon: {
        light: "./assets/images/icon-light.png",
        dark: "./assets/images/icon-dark.png",
        tinted: "./assets/images/icon-tinted.png",
      },
      config: { usesNonExemptEncryption: false },
    },
    android: {
      package: variant.id,
      adaptiveIcon: {
        backgroundColor: INK,
        foregroundImage: "./assets/images/android-foreground.png",
        monochromeImage: "./assets/images/android-monochrome.png",
      },
    },
    // Only to look at a screen on the computer. The product on the web is the platform.
    web: { output: "single", favicon: "./assets/images/favicon.png" },
    plugins: [
      "expo-router",
      "expo-font",
      "expo-status-bar",
      "expo-localization",
      "expo-secure-store",
      "expo-web-browser",
      "expo-document-picker",
      [
        "expo-audio",
        {
          microphonePermission: MICROPHONE,
          // Voice lives while its screen does: nothing plays or listens behind the person's back.
          enableBackgroundPlayback: false,
          enableBackgroundRecording: false,
        },
      ],
      [
        "expo-image-picker",
        {
          cameraPermission: "Take a photo to send with your message.",
          photosPermission: "Choose photos to send with your message.",
          // Not for the pictures: a no here would take the microphone from the voice too.
          microphonePermission: MICROPHONE,
        },
      ],
      [
        "expo-splash-screen",
        {
          backgroundColor: PAPER,
          image: "./assets/images/splash-light.png",
          imageWidth: 120,
          dark: { backgroundColor: INK, image: "./assets/images/splash-dark.png" },
        },
      ],
    ],
    experiments: { typedRoutes: true, reactCompiler: true },
  };
};
