/**
 * Single-call Expo modules for unit tests (aliased in vitest.config.mts): `expo-haptics`, `expo-intent-launcher`,
 * `expo-screen-capture`, `expo-sharing`, `expo-store-review`, `expo-document-picker`. All inert; the user cancels
 * every picker / intent.
 */

// expo-haptics
export async function selectionAsync(): Promise<void> {}
export async function impactAsync(_style?: unknown): Promise<void> {}
export async function notificationAsync(_type?: unknown): Promise<void> {}

// expo-intent-launcher
export async function startActivityAsync(_activityAction: string, _params?: unknown) {
  return { resultCode: 0 };
}

// expo-screen-capture
export async function preventScreenCaptureAsync(_key?: string): Promise<void> {}
export async function allowScreenCaptureAsync(_key?: string): Promise<void> {}

// expo-sharing
export async function isAvailableAsync(): Promise<boolean> {
  return false;
}
export async function shareAsync(_url: string, _options?: unknown): Promise<void> {}

// expo-store-review (`isAvailableAsync` above is shared)
export async function requestReview(): Promise<void> {}

// expo-document-picker
export async function getDocumentAsync(_options?: unknown) {
  return { canceled: true as const, assets: null };
}
