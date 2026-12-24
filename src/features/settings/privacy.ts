/** A copy of everything the person has on the platform, as one file. */
import { exportDownloadUrl, getExportStatus, requestExportToken } from "@/core";
import { bringLarge, handOver } from "@/shared/files";
import { attempt } from "@/shared/workspace";

import { held } from "./held";

/** `waits`: the last one was not long ago, and the platform makes one now and then. */
export const exports = held("exports", async (userId) => {
  const status = await getExportStatus(userId);
  const next = status.availableAt ? new Date(status.availableAt) : null;
  return { ...status, next, waits: next !== null && next.getTime() > Date.now() };
});

/** Made, brought to the phone and handed over. False when that did not happen. */
export async function exportData(attachments: boolean): Promise<boolean> {
  const { done: uri } = await attempt(async (userId) => {
    const { token } = await requestExportToken(userId, attachments);
    const day = new Date().toISOString().slice(0, 10);
    return bringLarge(`magenticx-${day}.zip`, exportDownloadUrl(userId, token));
  });
  // The next one may have to wait now.
  void exports.bring();
  if (!uri) return false;
  return handOver({ name: "magenticX", uri, mime: "application/zip" });
}
