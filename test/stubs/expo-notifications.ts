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

export enum SchedulableTriggerInputTypes {
  DAILY = 'daily',
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
  YEARLY = 'yearly',
  DATE = 'date',
  TIME_INTERVAL = 'timeInterval',
}

interface ScheduledRequest {
  identifier: string;
  content: unknown;
  trigger: unknown;
}
/** What the code under test scheduled (tests read and reset it). */
export const scheduledStub = new Map<string, ScheduledRequest>();

let nextId = 0;
export async function scheduleNotificationAsync(request: {
  identifier?: string;
  content?: unknown;
  trigger?: unknown;
}): Promise<string> {
  const identifier = request.identifier ?? `test-notification-${++nextId}`;
  scheduledStub.set(identifier, { identifier, content: request.content, trigger: request.trigger });
  return identifier;
}
export async function getAllScheduledNotificationsAsync(): Promise<ScheduledRequest[]> {
  return [...scheduledStub.values()];
}
export async function dismissNotificationAsync(_identifier: string): Promise<void> {}
export async function cancelScheduledNotificationAsync(identifier: string): Promise<void> {
  scheduledStub.delete(identifier);
}
/** Channels created so far (tests read and reset it). */
export const channelsStub = new Set<string>();
export async function setNotificationChannelAsync(channelId: string, _channel: unknown): Promise<null> {
  channelsStub.add(channelId);
  return null;
}
export function setNotificationHandler(_handler: unknown): void {}
type PermissionStatus = 'granted' | 'denied' | 'undetermined';
/**
 * The notification permission (tests set it): `status`, whether the system may still show the prompt, what the user
 * answers and how often the prompt was shown (with the channels that existed then).
 */
export const permissionStub = {
  status: 'granted' as PermissionStatus,
  canAskAgain: true,
  answer: 'granted' as PermissionStatus,
  requests: [] as (readonly string[])[],
  reset(): void {
    this.status = 'granted';
    this.canAskAgain = true;
    this.answer = 'granted';
    this.requests = [];
  },
};
function permissionResponse() {
  const { status, canAskAgain } = permissionStub;
  return { granted: status === 'granted', status, canAskAgain, expires: 'never' as const };
}
export async function getPermissionsAsync() {
  return permissionResponse();
}
export async function requestPermissionsAsync(_permissions?: unknown) {
  if (permissionStub.canAskAgain && permissionStub.status !== 'granted') {
    permissionStub.requests.push([...channelsStub]);
    permissionStub.status = permissionStub.answer;
    if (permissionStub.answer === 'denied') permissionStub.canAskAgain = false;
  }
  return permissionResponse();
}
