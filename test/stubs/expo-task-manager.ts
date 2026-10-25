/**
 * `expo-task-manager` for unit tests (aliased in vitest.config.mts): defined tasks are kept in memory and run only by
 * `runTaskStub`; registrations come from the `expo-background-task` stub.
 */
import { registeredTasksStub } from './expo-background-task';

const tasks = new Map<string, (body: unknown) => unknown>();

export function defineTask<T = unknown>(taskName: string, task: (body: { data: T; error: unknown }) => unknown): void {
  tasks.set(taskName, task as (body: unknown) => unknown);
}
export function isTaskDefined(taskName: string): boolean {
  return tasks.has(taskName);
}
/** Tests: runs a defined task like the background worker does. */
export async function runTaskStub(taskName: string): Promise<unknown> {
  const task = tasks.get(taskName);
  if (task == null) throw new Error(`Task ${taskName} is not defined`);
  return task({ data: null, error: null });
}
export async function isTaskRegisteredAsync(taskName: string): Promise<boolean> {
  return registeredTasksStub.has(taskName);
}
export async function unregisterAllTasksAsync(): Promise<void> {}
export async function isAvailableAsync(): Promise<boolean> {
  return true;
}
