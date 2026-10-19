/**
 * `android.net.Uri` — represented as its string form (content:// or file:// URIs from expo modules).
 *   Uri.parse(s) -> Uri.parse(s) (identity); uri.scheme -> Uri.scheme(uri); uri.path -> Uri.path(uri)
 */
export type Uri = string;

export const Uri = {
  parse(uriString: string): Uri {
    return uriString;
  },
  fromFile(path: string): Uri {
    return path.startsWith('file://') ? path : `file://${path}`;
  },
  scheme(uri: Uri): string | null {
    const m = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(uri);
    return m ? m[1] : null;
  },
  path(uri: Uri): string | null {
    const m = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^/]*(\/[^?#]*)?/.exec(uri);
    return m ? decodeURIComponent(m[1] ?? '') : uri;
  },
  lastPathSegment(uri: Uri): string | null {
    const p = Uri.path(uri);
    return p ? (p.split('/').filter(Boolean).pop() ?? null) : null;
  },
};
