import { File, Paths } from 'expo-file-system';
import type { Context } from '@ivy/android/content/Context';
import { runCatching } from '@ivy/kotlin/Kotlin';

// NOTE(port): `android.net.Uri` has no runtime counterpart yet; URIs are their string form (`uri.toString()`).

/**
 * @deprecated useless
 *
 * NOTE(port): `Environment.getExternalStoragePublicDirectory(DIRECTORY_DOWNLOADS)` isn't reachable from Expo
 * without the Storage Access Framework, so the file is written to the app's documents directory instead.
 */
export function saveFile(context: Context, directoryType: string, fileName: string, content: string): void {
  void context;
  void directoryType;
  const dirPath = Paths.document;
  const newFile = new File(dirPath, fileName);
  if (!newFile.exists) newFile.create();
  newFile.writeSync(content);
}

export function writeToFile(context: Context, uri: string, content: string): void {
  void context;
  try {
    // NOTE(port): `contentResolver.openFileDescriptor(uri, "w")` + `writer(charset = Charsets.UTF_16)` →
    // expo-file-system `File(uri).writeSync` with the same bytes Java writes (BOM + UTF-16BE).
    new File(uri).writeSync(encodeUtf16(content));
  } catch (e) {
    // NOTE(port): Kotlin catches FileNotFoundException / IOException; expo-file-system errors aren't typed, so
    // every error is caught and printed (`e.printStackTrace()`).
    console.error(e);
  }
}

export function getFileName(self: Context, uri: string): string | null {
  switch (uriScheme(uri)) {
    case 'content': // ContentResolver.SCHEME_CONTENT
      return getContentFileName(self, uri);
    default: {
      const path = uriPath(uri);
      return path != null ? fileName(path) : null;
    }
  }
}

function getContentFileName(self: Context, uri: string): string | null {
  void self;
  // NOTE(port): `contentResolver.query(uri)` + `OpenableColumns.DISPLAY_NAME` → expo-file-system `File(uri).name`,
  // which resolves the display name of `content://` URIs.
  return runCatching(() => new File(uri).name).getOrNull();
}

// ---------------------------------------------------------------- NOTE(port): helpers replacing Android/Java APIs

/** `uri.scheme` */
function uriScheme(uri: string): string | null {
  return /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(uri)?.[1] ?? null;
}

/** `uri.path` (decoded) */
function uriPath(uri: string): string | null {
  let rest = uri;
  const scheme = uriScheme(uri);
  if (scheme != null) {
    rest = rest.substring(scheme.length + 1);
    if (!rest.startsWith('/')) return null; // opaque URI (e.g. `mailto:`) has no path
  }
  if (rest.startsWith('//')) {
    const slash = rest.indexOf('/', 2);
    rest = slash >= 0 ? rest.substring(slash) : '';
  }
  rest = rest.split('#')[0].split('?')[0];
  try {
    return decodeURIComponent(rest);
  } catch {
    return rest;
  }
}

/** `java.io.File(path).name` */
function fileName(path: string): string {
  return path.substring(path.lastIndexOf('/') + 1);
}

/** Java `Charsets.UTF_16` encoder: big-endian with a byte-order mark. */
function encodeUtf16(content: string): Uint8Array {
  const bytes = new Uint8Array(2 + content.length * 2);
  bytes[0] = 0xfe;
  bytes[1] = 0xff;
  for (let i = 0; i < content.length; i++) {
    const unit = content.charCodeAt(i);
    bytes[2 + i * 2] = unit >> 8;
    bytes[3 + i * 2] = unit & 0xff;
  }
  return bytes;
}
