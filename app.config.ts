/**
 * The app's identity and native configuration.
 *
 * One codebase builds three apps that can sit side by side on a phone, chosen by
 * `APP_VARIANT` (set in the build: ci.yml, eas.json): development, preview, production.
 * The `ios/` and `android/` folders are generated from this file and never edited.
 *
 * The production id is permanent once the app is in a store.
 */
import type { ConfigContext, ExpoConfig } from "expo/config";
import { AndroidConfig, withAndroidManifest } from "expo/config-plugins";

import { version } from "./package.json";

const PLATFORM = "https://agents.magenticx.com";

/**
 * `signIn`: the name the bridge knows the app by, and where the browser brings a
 * sign-in back (`APP_SIGN_IN_RETURNS` there). Outside development it is a page of the
 * platform that only our app may open: any other app could claim a scheme.
 */
const VARIANTS = {
  development: {
    name: "MX Dev",
    id: "com.magenticx.app.dev",
    scheme: "magenticx-dev",
    signIn: { app: "dev", address: "magenticx-dev://sign-in" },
  },
  preview: {
    name: "MX Preview",
    id: "com.magenticx.app.preview",
    scheme: "magenticx-preview",
    signIn: { app: "app-preview", address: `${PLATFORM}/app/preview/sign-in` },
  },
  production: {
    name: "MX",
    id: "com.magenticx.app",
    scheme: "magenticx",
    signIn: { app: "app", address: `${PLATFORM}/app/sign-in` },
  },
} as const;

/** Android asks the platform whether the app may open the address (`/.well-known/assetlinks.json`). */
function verifiedLinks(address: string) {
  const { protocol, host, pathname } = new URL(address);
  if (protocol !== "https:") return [];
  return [
    {
      action: "VIEW",
      autoVerify: true,
      data: [{ scheme: "https", host, path: pathname }],
      category: ["BROWSABLE", "DEFAULT"],
    },
  ];
}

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

/**
 * Firebase gives a phone its address as soon as an app opens. Ours waits to be asked: nothing
 * goes to Google for somebody without an account, or before they said yes to notifications.
 */
const withAddressOnRequest = (config: ExpoConfig): ExpoConfig =>
  withAndroidManifest(config, (made) => {
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      AndroidConfig.Manifest.getMainApplicationOrThrow(made.modResults),
      "firebase_messaging_auto_init_enabled",
      "false",
    );
    return made;
  });

export default ({ config }: ConfigContext): ExpoConfig => {
  const name = readVariant();
  const variant = VARIANTS[name];
  return withAddressOnRequest({
    ...config,
    name: variant.name,
    slug: "magenticx-mobile",
    version,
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
      // Google Play takes each number once, and only upwards. The build on GitHub counts it.
      versionCode: Number(process.env.ANDROID_VERSION_CODE ?? 1),
      intentFilters: verifiedLinks(variant.signIn.address),
      // React Native's own menus while developing are the only ones that draw over other apps.
      blockedPermissions: name === "development" ? [] : ["android.permission.SYSTEM_ALERT_WINDOW"],
      // The Firebase project that brings our notifications. Without it the app builds, and is told nothing.
      googleServicesFile: process.env.GOOGLE_SERVICES_FILE,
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
      // In the app from the start, so its first screen does not wait for them (`useAppFonts`).
      [
        "expo-font",
        {
          android: {
            fonts: ["400Regular", "500Medium", "600SemiBold"].map(
              (cut) => `./node_modules/@expo-google-fonts/geologica/${cut}/Geologica_${cut}.ttf`,
            ),
          },
        },
      ],
      "expo-status-bar",
      // Every language of the app is read from the left. Without this an Arabic phone turns the
      // screens around by half: what stands on them, but not the way they move.
      ["expo-localization", { supportsRTL: false }],
      "expo-secure-store",
      "expo-web-browser",
      "expo-document-picker",
      [
        "expo-notifications",
        {
          icon: "./assets/images/android-notification.png",
          color: INK,
          // The one the app opens (`shared/push/phone.ts`), for a message that names none.
          defaultChannel: "conversations",
        },
      ],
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
    extra: { signIn: variant.signIn },
    experiments: { typedRoutes: true, reactCompiler: true },
  });
};
