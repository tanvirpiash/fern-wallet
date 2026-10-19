/** `expo-background-task` for unit tests (aliased in vitest.config.mts): registration is a no-op. */
export enum BackgroundTaskStatus {
  Restricted = 1,
  Available = 2,
}
export enum BackgroundTaskResult {
  Success = 1,
  Failed = 2,
}
export async function getStatusAsync(): Promise<BackgroundTaskStatus> {
  return BackgroundTaskStatus.Available;
}
export async function registerTaskAsync(_taskName: string, _options?: { minimumInterval?: number }): Promise<void> {}
export async function unregisterTaskAsync(_taskName: string): Promise<void> {}
export async function triggerTaskWorkerForTestingAsync(): Promise<boolean> {
  return false;
}
