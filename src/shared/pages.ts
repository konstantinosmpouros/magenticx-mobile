/** Pages that open in the phone's browser, over the app. */
import * as WebBrowser from "expo-web-browser";

import { readEnv } from "@/shared/config/env";

export const openPage = (url: string) =>
  void WebBrowser.openBrowserAsync(url).catch(() => undefined);

/** What the platform has published for everyone, signed in or not. Written there, in English. */
export const LEGAL = ["terms", "privacy"] as const;
export type Legal = (typeof LEGAL)[number];

/** A run of a workflow, which the app does not show itself. The browser may ask for a sign-in. */
export const openWorkflowRun = (workflowId: string, runId: string) =>
  openPage(`${readEnv().apiUrl}/workflows/${workflowId}/runs/${runId}`);

/** How everything works, with examples. Also open to everyone. */
export const openGuide = () => openPage(`${readEnv().apiUrl}/docs`);

export const openLegal = (page: Legal) => openPage(`${readEnv().apiUrl}/${page}`);
