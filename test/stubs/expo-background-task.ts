/** `expo-background-task` for unit tests (aliased in vitest.config.mts): registrations are kept in memory. */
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
/** Registered task names (tests read and reset it). */
export const registeredTasksStub = new Set<string>();
export async function registerTaskAsync(taskName: string, _options?: { minimumInterval?: number }): Promise<void> {
  registeredTasksStub.add(taskName);
}
export async function unregisterTaskAsync(taskName: string): Promise<void> {
  registeredTasksStub.delete(taskName);
}
export async function triggerTaskWorkerForTestingAsync(): Promise<boolean> {
  return false;
}
