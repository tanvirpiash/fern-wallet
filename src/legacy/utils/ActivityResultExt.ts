/**
 * NOTE(port): Android's Activity Result API (`registerForActivityResult` + `Intent`s) doesn't exist in React
 * Native. The launchers keep their names and callback shape, but `launch()` runs the Expo equivalent of the
 * intent's action:
 *   - `Intent.ACTION_OPEN_DOCUMENT`   -> expo-document-picker `getDocumentAsync({ type })`
 *   - `Intent.ACTION_CREATE_DOCUMENT` -> expo-file-system `Directory.pickDirectoryAsync()` + `createFile(EXTRA_TITLE, type)`
 * and calls `onActivityResult(RESULT_OK, intentWithData)` / `onActivityResult(RESULT_CANCELED, null)`.
 * `ComponentActivity` / `Fragment` receivers become an (unused) `Context` stand-in.
 */
import { getDocumentAsync } from 'expo-document-picker';
import { Directory } from 'expo-file-system';
import type { Context } from '@ivy/android/content/Context';

/** NOTE(port): minimal `android.content.Intent` stand-in; `data` is the result URI (string form of `Uri`). */
export interface Intent {
  readonly action: string;
  readonly type?: string | null;
  readonly extras?: Readonly<Record<string, unknown>>;
  readonly data?: string | null;
}

/** NOTE(port): `Intent` action / extra constants used with these launchers. */
export const Intent = {
  ACTION_OPEN_DOCUMENT: 'android.intent.action.OPEN_DOCUMENT',
  ACTION_CREATE_DOCUMENT: 'android.intent.action.CREATE_DOCUMENT',
  EXTRA_TITLE: 'android.intent.extra.TITLE',
} as const;

/** `Activity.RESULT_OK` / `Activity.RESULT_CANCELED` */
export const RESULT_OK = -1;
export const RESULT_CANCELED = 0;

/** NOTE(port): `androidx.activity.result.ActivityResultLauncher<I>` stand-in. */
export interface ActivityResultLauncher<I> {
  launch(input: I): void;
}

/** NOTE(port): `ComponentActivity` / `Fragment` receivers: anything with a `Context` (unused). */
type ActivityLike = Context | object;

export function simpleActivityForResultLauncher(
  self: ActivityLike,
  intent: Intent,
  onActivityResult: (resultCode: number, data: Intent | null) => void,
): ActivityResultLauncher<void> {
  return activityForResultLauncher<void>(
    self,
    (_context, _input) => intent,
    onActivityResult,
  );
}

export function activityForResultLauncher<I>(
  self: ActivityLike,
  createIntent: (context: ActivityLike, input: I) => Intent,
  onActivityResult: (resultCode: number, data: Intent | null) => void,
): ActivityResultLauncher<I> {
  return registerForActivityResult(self, activityResultContract(createIntent, onActivityResult));
}

interface ActivityResultContract<I> {
  createIntent(context: ActivityLike, input: I): Intent;
  parseResult(resultCode: number, data: Intent | null): void;
}

function activityResultContract<I>(
  createIntent: (context: ActivityLike, input: I) => Intent,
  onActivityResult: (resultCode: number, data: Intent | null) => void,
): ActivityResultContract<I> {
  return {
    createIntent(context: ActivityLike, input: I): Intent {
      return createIntent(context, input);
    },
    parseResult(resultCode: number, data: Intent | null): void {
      onActivityResult(resultCode, data);
    },
  };
}

/** NOTE(port): replaces `ComponentActivity.registerForActivityResult(contract) {}` (see the file header). */
function registerForActivityResult<I>(self: ActivityLike, contract: ActivityResultContract<I>): ActivityResultLauncher<I> {
  return {
    launch(input: I): void {
      const intent = contract.createIntent(self, input);
      runIntent(intent)
        .then((resultUri) => {
          if (resultUri != null) {
            contract.parseResult(RESULT_OK, { ...intent, data: resultUri });
          } else {
            contract.parseResult(RESULT_CANCELED, null);
          }
        })
        .catch((e: unknown) => {
          console.error('[ActivityResultExt] launch failed', e);
          contract.parseResult(RESULT_CANCELED, null);
        });
    },
  };
}

async function runIntent(intent: Intent): Promise<string | null> {
  switch (intent.action) {
    case Intent.ACTION_OPEN_DOCUMENT: {
      const result = await getDocumentAsync({ type: intent.type ?? '*/*', copyToCacheDirectory: true });
      return result.canceled ? null : (result.assets[0]?.uri ?? null);
    }
    case Intent.ACTION_CREATE_DOCUMENT: {
      const title = intent.extras?.[Intent.EXTRA_TITLE];
      const directory = await Directory.pickDirectoryAsync();
      const file = directory.createFile(typeof title === 'string' ? title : 'file', intent.type ?? null);
      return file.uri;
    }
    default:
      throw new Error(`ActivityNotFoundException: No Activity found to handle Intent { act=${intent.action} }`);
  }
}
