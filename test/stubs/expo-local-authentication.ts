/** `expo-local-authentication` for unit tests (aliased in vitest.config.mts): no biometrics enrolled. */
export enum AuthenticationType {
  FINGERPRINT = 1,
  FACIAL_RECOGNITION = 2,
  IRIS = 3,
}
export enum SecurityLevel {
  NONE = 0,
  SECRET = 1,
  BIOMETRIC_WEAK = 2,
  BIOMETRIC_STRONG = 3,
}
export type LocalAuthenticationError = 'not_enrolled' | 'user_cancel' | 'not_available' | 'unknown';

export async function hasHardwareAsync(): Promise<boolean> {
  return false;
}
export async function isEnrolledAsync(): Promise<boolean> {
  return false;
}
export async function getEnrolledLevelAsync(): Promise<SecurityLevel> {
  return SecurityLevel.NONE;
}
export async function supportedAuthenticationTypesAsync(): Promise<AuthenticationType[]> {
  return [];
}
export async function authenticateAsync(_options?: unknown) {
  return { success: false as const, error: 'not_enrolled' as LocalAuthenticationError };
}
export async function cancelAuthenticate(): Promise<void> {}
