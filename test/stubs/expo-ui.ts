/**
 * Expo UI-shell modules for unit tests (aliased in vitest.config.mts): `expo-status-bar`, `expo-navigation-bar`,
 * `expo-font`, `expo-splash-screen`. Fonts are "loaded" immediately.
 */
import { nothing } from './host';

// expo-status-bar
export const StatusBar = nothing('StatusBar');
export function setStatusBarStyle(_style: string, _animated?: boolean): void {}

// expo-navigation-bar
export const NavigationBar = nothing('NavigationBar');

// expo-font
export function useFonts(_map: Record<string, unknown>): [boolean, Error | null] {
  return [true, null];
}
export async function loadAsync(_fontFamilyOrFontMap: unknown, _source?: unknown): Promise<void> {}
export function isLoaded(_fontFamily: string): boolean {
  return true;
}

// expo-splash-screen
export async function preventAutoHideAsync(): Promise<boolean> {
  return true;
}
export async function hideAsync(): Promise<void> {}
export function hide(): void {}
export function setOptions(_options: { duration?: number; fade?: boolean }): void {}
