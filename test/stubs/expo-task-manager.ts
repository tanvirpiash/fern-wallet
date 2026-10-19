/** `expo-task-manager` for unit tests (aliased in vitest.config.mts): defined tasks are kept in memory, never run. */
const tasks = new Map<string, (body: unknown) => unknown>();

export function defineTask<T = unknown>(taskName: string, task: (body: { data: T; error: unknown }) => unknown): void {
  tasks.set(taskName, task as (body: unknown) => unknown);
}
export function isTaskDefined(taskName: string): boolean {
  return tasks.has(taskName);
}
export async function isTaskRegisteredAsync(_taskName: string): Promise<boolean> {
  return false;
}
export async function unregisterAllTasksAsync(): Promise<void> {}
export async function isAvailableAsync(): Promise<boolean> {
  return true;
}
