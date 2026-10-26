/**
 * Single-call Expo modules for unit tests (aliased in vitest.config.mts): `expo-haptics`, `expo-screen-capture`,
 * `expo-sharing`, `expo-document-picker`. All inert; the user cancels every picker.
 */

// expo-haptics
export async function selectionAsync(): Promise<void> {}
export async function impactAsync(_style?: unknown): Promise<void> {}
export async function notificationAsync(_type?: unknown): Promise<void> {}

// expo-screen-capture
export async function preventScreenCaptureAsync(_key?: string): Promise<void> {}
export async function allowScreenCaptureAsync(_key?: string): Promise<void> {}

// expo-sharing
export async function isAvailableAsync(): Promise<boolean> {
  return false;
}
export async function shareAsync(_url: string, _options?: unknown): Promise<void> {}

// expo-document-picker
export async function getDocumentAsync(_options?: unknown) {
  return { canceled: true as const, assets: null };
}
