/**
 * OAuth access tokens for the hidden Drive app data folder (Kotlin `DriveAuthorizer`) through
 * `@react-native-google-signin/google-signin`: `signInSilently()` + `getTokens()` for a token without UI,
 * `signIn()` for Google's consent UI, `clearCachedAccessToken()` to drop a rejected token.
 *
 * No client ID is passed (`webClientId` is only needed for ID tokens / server auth codes, which aren't used): Google
 * matches the package name and signing certificate against an "Android" OAuth client in the Google Cloud project.
 * The library keeps the signed-in Google account locally, so disconnecting also signs out ([signOut]).
 */
import { GoogleSignin, type SignInSuccessResponse } from '@react-native-google-signin/google-signin';

export const DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

let configured = false;

function client(): typeof GoogleSignin {
  if (!configured) {
    GoogleSignin.configure({ scopes: [DRIVE_APPDATA_SCOPE] });
    configured = true;
  }
  return GoogleSignin;
}

/** The signed-in account's access token, or `null` when it hasn't granted the Drive scope. */
async function tokenOf(result: SignInSuccessResponse): Promise<string | null> {
  if (!result.data.scopes.includes(DRIVE_APPDATA_SCOPE)) return null;
  const tokens = await GoogleSignin.getTokens();
  return tokens.accessToken;
}

/**
 * A fresh token without UI when access was already granted; `null` when the user must grant (or re-grant) access in
 * Google's UI ([requestConsent]) — background work can't recover from that. Throws when Google Play services fail.
 */
export async function authorize(): Promise<string | null> {
  const silent = await client().signInSilently();
  if (silent.type !== 'success') return null;
  return tokenOf(silent);
}

export type Consent =
  | { readonly granted: true; readonly response: SignInSuccessResponse }
  | { readonly granted: false };

/** Google's consent UI (Kotlin: the authorization `PendingIntent`); a failing UI counts as not granted. */
export async function requestConsent(): Promise<Consent> {
  try {
    const response = await client().signIn();
    return response.type === 'success' ? { granted: true, response } : { granted: false };
  } catch (e) {
    console.warn('[drive] Google Drive consent UI failed', e);
    return { granted: false };
  }
}

/** The token from a granted consent; `null` when the account didn't grant the Drive scope. */
export function authorizationFromConsent(response: SignInSuccessResponse): Promise<string | null> {
  return tokenOf(response);
}

/** Removes a token from Google Play services' cache so the next [authorize] returns a new one (never throws). */
export async function invalidate(accessToken: string): Promise<void> {
  try {
    await GoogleSignin.clearCachedAccessToken(accessToken);
  } catch (e) {
    console.warn('[drive] Failed to clear Google Drive token', e);
  }
}

/** Forgets the locally signed-in Google account. */
export async function signOut(): Promise<void> {
  await client().signOut();
}
