/**
 * The companies whose models the agents run on, each with the person's own key. Keys only
 * change in the browser: that needs a fresh sign-in, which the platform ties to its cookies.
 */
import { getProviders, setProviderEnabled, testProvider, type Provider } from "@/core";
import { attempt, type SendProblem } from "@/shared/workspace";

import { held } from "./held";

export const providers = held("providers", getProviders);

/** The states it can be switched on or off from: the others need a check or a key first. */
export const canSwitch = ({ state }: Provider): boolean =>
  state === "active" || state === "validated" || state === "inactive";

const put = (next: Provider) =>
  providers.change((all) => all.map((one) => (one.id === next.id ? next : one)));

/** Shown at once, and taken back if the platform refuses. */
export async function switchProvider(
  provider: Provider,
  on: boolean,
): Promise<SendProblem | undefined> {
  put({ ...provider, state: on ? "active" : "inactive" });
  const { done, problem } = await attempt((userId) => setProviderEnabled(userId, provider.id, on));
  put(done ?? provider);
  return problem;
}

export async function checkProvider(id: string): Promise<SendProblem | undefined> {
  const { done, problem } = await attempt((userId) => testProvider(userId, id));
  if (done) put(done);
  return problem;
}
