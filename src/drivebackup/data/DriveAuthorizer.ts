import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { GoogleSignin, type SignInResponse } from '@react-native-google-signin/google-signin';
import { Context } from '@ivy/android/content/Context';
import { Timber } from '@ivy/android/util/Log';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { injectable } from '@ivy/di/Hilt';
import { tryCatch } from '@ivy/kotlin/coroutines';
import { checkNotNull } from '@ivy/kotlin/Kotlin';

/**
 * NOTE(port): `android.content.Intent` — the data the consent UI returns. With
 * `@react-native-google-signin/google-signin` that's the `GoogleSignin.signIn()` response.
 */
export type Intent = SignInResponse;

/** NOTE(port): `android.app.Activity.RESULT_OK` / `RESULT_CANCELED` */
export const RESULT_OK = -1;
export const RESULT_CANCELED = 0;

/**
 * NOTE(port): `androidx.activity.result.ActivityResult` — what the launched consent UI returns
 * (`ActivityResultContracts.StartIntentSenderForResult`).
 */
export interface ActivityResult {
  readonly resultCode: number;
  readonly data: Intent | null;
}

/**
 * NOTE(port): `android.app.PendingIntent` — the Google consent UI. Only the UI launches it
 * (`pendingIntent.launch()`, the equivalent of `consentLauncher.launch(IntentSenderRequest…)`), and the result
 * goes back to the ViewModel as `DriveBackupUiEvent.ConsentResult(granted = resultCode == RESULT_OK, data)`.
 * It runs `GoogleSignin.signIn()` (which asks for the Drive app data scope configured in [DriveAuthorizer]).
 */
export interface PendingIntent {
  launch(): Promise<ActivityResult>;
}

export type DriveAuthorization = DriveAuthorization.Granted | DriveAuthorization.ConsentRequired;

export namespace DriveAuthorization {
  export interface Granted {
    readonly _tag: 'Granted';
    readonly accessToken: string;
  }

  export function Granted(p: Omit<Granted, '_tag'>): Granted {
    return { _tag: 'Granted', ...p };
  }

  /**
   * The user must grant (or re-grant) access in a Google UI.
   * Only an Activity can launch [pendingIntent], so background work can't recover from this.
   */
  export interface ConsentRequired {
    readonly _tag: 'ConsentRequired';
    readonly pendingIntent: PendingIntent;
  }

  export function ConsentRequired(p: Omit<ConsentRequired, '_tag'>): ConsentRequired {
    return { _tag: 'ConsentRequired', ...p };
  }
}

/**
 * Obtains OAuth access tokens for the hidden Drive app data folder
 * using the Google Identity Services Authorization API.
 *
 * No client ID is needed in code: Google matches the app's package name and signing
 * certificate against an "Android" OAuth client in the Google Cloud project.
 *
 * NOTE(port): the Identity Services Authorization API → `@react-native-google-signin/google-signin`
 * (Google Sign-In for Android under the hood): `GoogleSignin.configure({ scopes: [DRIVE_APPDATA_SCOPE] })`,
 * `signInSilently()` + `getTokens()` for the silent token, `signIn()` for the consent UI and
 * `clearCachedAccessToken()` for `GoogleAuthUtil.clearToken`. Like the Kotlin code, no client ID is passed
 * (`webClientId` is only needed for ID tokens / server auth codes, which aren't used): an "Android" OAuth client
 * for `com.fernwallet.app` + the signing certificate's SHA-1 must exist in the Google Cloud project.
 * Unlike the Authorization API, the library keeps a signed-in Google account locally, so [signOut] was added for
 * `DriveBackupUseCase.disconnect()` to forget it.
 */
export class DriveAuthorizer {
  static readonly Tag = EffectContext.Service<DriveAuthorizer>('com.ivy.drivebackup.data.DriveAuthorizer');
  static readonly layer: Layer.Layer<DriveAuthorizer> = injectable(
    DriveAuthorizer.Tag,
    () => [Context, DispatchersProvider] as const,
    (context, dispatchers) => new DriveAuthorizer(context, dispatchers),
  );

  constructor(
    /** @ApplicationContext */
    private readonly context: Context,
    private readonly dispatchers: DispatchersProvider,
  ) {}

  // AuthorizationRequest.builder().setRequestedScopes(listOf(Scope(DRIVE_APPDATA_SCOPE))).build()
  // NOTE(port): a getter, since the companion constant is declared (initialized) below.
  private get request(): { scopes: string[] } {
    return { scopes: [DriveAuthorizer.DRIVE_APPDATA_SCOPE] };
  }

  private configured = false;

  /** NOTE(port): `Identity.getAuthorizationClient(context)` — the library must be configured once with [request]. */
  private authorizationClient(): typeof GoogleSignin {
    if (!this.configured) {
      GoogleSignin.configure(this.request);
      this.configured = true;
    }
    return GoogleSignin;
  }

  /** The consent UI (`AuthorizationResult.pendingIntent`). */
  private readonly consentIntent: PendingIntent = {
    launch: async (): Promise<ActivityResult> => {
      try {
        const response = await this.authorizationClient().signIn();
        return {
          resultCode: response.type === 'success' ? RESULT_OK : RESULT_CANCELED,
          data: response,
        };
      } catch (e) {
        Timber.w(e, 'Google Drive consent UI failed');
        return { resultCode: RESULT_CANCELED, data: null };
      }
    },
  };

  /**
   * Returns a fresh token without UI when access was already granted.
   * @throws Exception when Google Play services fail.
   */
  authorize(): Effect.Effect<DriveAuthorization> {
    return Effect.gen({ self: this }, function* () {
      // Identity.getAuthorizationClient(context).authorize(request).await()
      const client = this.authorizationClient();
      const silent = yield* Effect.promise(() => client.signInSilently());
      if (silent.type !== 'success') {
        return this.toAuthorization(null);
      }
      return yield* this.authorizationOf(silent);
    });
  }

  /**
   * Parses the result of the consent UI launched from [DriveAuthorization.ConsentRequired].
   * @throws com.google.android.gms.common.api.ApiException when the user didn't grant access.
   *
   * NOTE(port): non-suspend in Kotlin (the result intent already carries the token); here the access token is
   * fetched after sign-in (`GoogleSignin.getTokens()`), so it returns an Effect.
   */
  authorizationFromIntent(data: Intent | null): Effect.Effect<DriveAuthorization> {
    return Effect.gen({ self: this }, function* () {
      const result = checkNotNull(data, () => 'No authorization result');
      if (result.type !== 'success') {
        return yield* Effect.die(new Error('ApiException: 16: Google Drive access was not granted'));
      }
      return yield* this.authorizationOf(result);
    });
  }

  /**
   * Removes a token from Google Play services' cache so the next [authorize] returns a new one.
   */
  invalidate(accessToken: string): Effect.Effect<void> {
    // withContext(dispatchers.io)
    return tryCatch(
      Effect.asVoid(Effect.promise(() => GoogleSignin.clearCachedAccessToken(accessToken))),
      (e) => {
        Timber.w(e, 'Failed to clear Google Drive token');
      },
    );
  }

  /**
   * NOTE(port): not in Kotlin (see the class note) — forgets the locally signed-in Google account.
   */
  signOut(): Effect.Effect<void> {
    return Effect.asVoid(Effect.promise(() => this.authorizationClient().signOut()));
  }

  /** NOTE(port): `AuthorizationResult` → the signed-in user + their access token for the granted scopes. */
  private authorizationOf(result: SignInResponse & { type: 'success' }): Effect.Effect<DriveAuthorization> {
    return Effect.gen({ self: this }, function* () {
      if (!result.data.scopes.includes(DriveAuthorizer.DRIVE_APPDATA_SCOPE)) {
        return this.toAuthorization(null);
      }
      const tokens = yield* Effect.promise(() => GoogleSignin.getTokens());
      return this.toAuthorization(tokens.accessToken);
    });
  }

  /**
   * NOTE(port): `AuthorizationResult.toAuthorization()` — `hasResolution()` ⇔ no signed-in account with the
   * Drive scope (`accessToken == null` here).
   */
  private toAuthorization(accessToken: string | null): DriveAuthorization {
    const consentIntent = this.consentIntent;
    if (accessToken == null) {
      return DriveAuthorization.ConsentRequired({ pendingIntent: consentIntent });
    }
    const token = checkNotNull(accessToken, () => "Google didn't return an access token");
    return DriveAuthorization.Granted({ accessToken: token });
  }

  static readonly DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
}
