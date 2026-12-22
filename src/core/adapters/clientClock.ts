/**
 * Stands in for the platform's `shared/lib/clientClock`: the phone's time zone and
 * language, sent when an answer starts so the agent knows the person's local time.
 */
import { ClientClockSchema, type ClientClock } from "../platform/shared/lib/schemas";

export function clientClock(): ClientClock {
  const { timeZone, locale } = Intl.DateTimeFormat().resolvedOptions();
  return ClientClockSchema.parse({ timeZone, locale });
}
