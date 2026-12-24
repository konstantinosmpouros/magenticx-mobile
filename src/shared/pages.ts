/** Pages that open in the phone's browser, over the app. */
import * as WebBrowser from "expo-web-browser";

import { readEnv } from "@/shared/config/env";

export const openPage = (url: string) =>
  void WebBrowser.openBrowserAsync(url).catch(() => undefined);

/** What the platform has published for everyone, signed in or not. Written there, in English. */
export const LEGAL = ["terms", "privacy"] as const;
export type Legal = (typeof LEGAL)[number];

export const openLegal = (page: Legal) => openPage(`${readEnv().apiUrl}/${page}`);
