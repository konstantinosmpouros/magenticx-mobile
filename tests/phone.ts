/** A stand-in for the phone's notifications: what Android allows, what is on the screen, and taps. */
type Data = Record<string, unknown>;
type Tap = { notification: { request: { content: { data: Data } } } };
type Decision = { shouldShowBanner: boolean };

export const phone = {
  granted: true,
  canAskAgain: true,
  /** What the person says when Android asks. */
  says: true,
  token: "fcm-1",
  away: [] as string[],
  forgotten: 0,
  asked: 0,
  channels: [] as unknown[],
  last: null as Tap | null,
  taps: new Set<(tap: Tap) => void>(),
  tokens: new Set<(token: { data: string }) => void>(),
  decide: undefined as ((notification: Tap["notification"]) => Promise<Decision>) | undefined,
  reset() {
    Object.assign(this, { granted: true, canAskAgain: true, says: true, token: "fcm-1" });
    Object.assign(this, { away: [], forgotten: 0, asked: 0, channels: [], last: null });
  },
  tap(data: Data) {
    this.last = { notification: { request: { content: { data } } } };
    this.taps.forEach((tell) => tell(this.last!));
  },
};

const status = () => ({ granted: phone.granted, canAskAgain: phone.canAskAgain });
const listen = <T>(all: Set<T>, one: T) => {
  all.add(one);
  return { remove: () => void all.delete(one) };
};

export const notifications = {
  AndroidImportance: { HIGH: 6 },
  setNotificationHandler: (handler: { handleNotification: typeof phone.decide }) =>
    void (phone.decide = handler.handleNotification),
  setNotificationChannelAsync: async (...channel: unknown[]) => void phone.channels.push(channel),
  getPermissionsAsync: async () => status(),
  requestPermissionsAsync: async () => {
    phone.asked += 1;
    phone.granted = phone.says;
    phone.canAskAgain = phone.says;
    return status();
  },
  getDevicePushTokenAsync: async () => ({ type: "android", data: phone.token }),
  addPushTokenListener: (one: (token: { data: string }) => void) => listen(phone.tokens, one),
  addNotificationResponseReceivedListener: (one: (tap: Tap) => void) => listen(phone.taps, one),
  getLastNotificationResponse: () => phone.last,
  clearLastNotificationResponse: () => void (phone.last = null),
  dismissNotificationAsync: async (id: string) => void phone.away.push(id),
  dismissAllNotificationsAsync: async () => undefined,
  unregisterForNotificationsAsync: async () => void (phone.forgotten += 1),
};
