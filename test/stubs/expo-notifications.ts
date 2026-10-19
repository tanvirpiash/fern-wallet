/** `expo-notifications` for unit tests (aliased in vitest.config.mts): nothing is shown. */
export enum AndroidImportance {
  UNKNOWN = 0,
  UNSPECIFIED = 1,
  NONE = 2,
  MIN = 3,
  LOW = 4,
  DEFAULT = 5,
  HIGH = 6,
  MAX = 7,
}
export enum AndroidNotificationPriority {
  MIN = 'min',
  LOW = 'low',
  DEFAULT = 'default',
  HIGH = 'high',
  MAX = 'max',
}

let nextId = 0;
export async function scheduleNotificationAsync(request: { identifier?: string }): Promise<string> {
  return request.identifier ?? `test-notification-${++nextId}`;
}
export async function dismissNotificationAsync(_identifier: string): Promise<void> {}
export async function cancelScheduledNotificationAsync(_identifier: string): Promise<void> {}
export async function setNotificationChannelAsync(_channelId: string, _channel: unknown): Promise<null> {
  return null;
}
export function setNotificationHandler(_handler: unknown): void {}
export async function getPermissionsAsync() {
  return { granted: true, status: 'granted' as const };
}
export async function requestPermissionsAsync(_permissions?: unknown) {
  return { granted: true, status: 'granted' as const };
}
