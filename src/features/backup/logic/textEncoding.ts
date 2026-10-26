/**
 * How the app's files are encoded: Java's `Charsets.UTF_16` (big-endian BOM) for backups and CSV exports; CSV files
 * of other apps are read as UTF-8 (`decodeText`).
 */
import { strFromU8 } from 'fflate';

/** The two charsets the app reads files in (Java `Charsets.UTF_8` / `Charsets.UTF_16`). */
export type Charset = 'UTF-8' | 'UTF-16';

/** Java's `String.toByteArray(Charsets.UTF_16)`: a big-endian BOM (FE FF), then UTF-16BE code units. */
export function encodeUtf16(text: string): Uint8Array {
  const out = new Uint8Array(2 + text.length * 2);
  out[0] = 0xfe;
  out[1] = 0xff;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    out[2 + i * 2] = c >> 8;
    out[3 + i * 2] = c & 0xff;
  }
  return out;
}

function decodeUtf16(bytes: Uint8Array, start: number, littleEndian: boolean): string {
  let out = '';
  const codes: number[] = [];
  let i = start;
  for (; i + 1 < bytes.length; i += 2) {
    codes.push(littleEndian ? bytes[i]! | (bytes[i + 1]! << 8) : (bytes[i]! << 8) | bytes[i + 1]!);
    if (codes.length >= 8192) {
      out += String.fromCharCode(...codes);
      codes.length = 0;
    }
  }
  if (i < bytes.length) codes.push(0xfffd); // a dangling byte: malformed input
  return out + String.fromCharCode(...codes);
}

/**
 * Java's `String(bytes, charset)`: UTF-16 honours a BOM (big-endian without one, a dangling byte → U+FFFD); UTF-8
 * replaces malformed sequences with U+FFFD. Bytes that start with a UTF-16 BOM are UTF-16 whatever is asked for (FE /
 * FF never occur in UTF-8): the manual CSV import reads UTF-8 first and would get garbage from a Fern export.
 */
export function decodeText(bytes: Uint8Array, charset: Charset): string {
  const utf16Bom =
    bytes.length >= 2 && ((bytes[0] === 0xfe && bytes[1] === 0xff) || (bytes[0] === 0xff && bytes[1] === 0xfe));
  if (charset === 'UTF-16' || utf16Bom) {
    if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return decodeUtf16(bytes, 2, false);
    if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return decodeUtf16(bytes, 2, true);
    return decodeUtf16(bytes, 0, false);
  }
  return decodeUtf8(bytes);
}

function decodeUtf8(bytes: Uint8Array): string {
  const Decoder = (globalThis as { TextDecoder?: new (label: string) => { decode(b: Uint8Array): string } })
    .TextDecoder;
  if (Decoder) return new Decoder('utf-8').decode(bytes);
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i]!;
    let cp = 0xfffd;
    let n = 1;
    if (b < 0x80) cp = b;
    else if (b >= 0xc2 && b < 0xe0 && i + 1 < bytes.length && (bytes[i + 1]! & 0xc0) === 0x80) {
      cp = ((b & 0x1f) << 6) | (bytes[i + 1]! & 0x3f);
      n = 2;
    } else if (
      b >= 0xe0 &&
      b < 0xf0 &&
      i + 2 < bytes.length &&
      (bytes[i + 1]! & 0xc0) === 0x80 &&
      (bytes[i + 2]! & 0xc0) === 0x80
    ) {
      cp = ((b & 0x0f) << 12) | ((bytes[i + 1]! & 0x3f) << 6) | (bytes[i + 2]! & 0x3f);
      n = 3;
    } else if (
      b >= 0xf0 &&
      b < 0xf5 &&
      i + 3 < bytes.length &&
      (bytes[i + 1]! & 0xc0) === 0x80 &&
      (bytes[i + 2]! & 0xc0) === 0x80 &&
      (bytes[i + 3]! & 0xc0) === 0x80
    ) {
      cp = ((b & 0x07) << 18) | ((bytes[i + 1]! & 0x3f) << 12) | ((bytes[i + 2]! & 0x3f) << 6) | (bytes[i + 3]! & 0x3f);
      n = 4;
    }
    out += String.fromCodePoint(cp);
    i += n;
  }
  return out;
}

/**
 * A backup file's text, its lines joined with `\n` (Kotlin's `readLine()` loop). The app writes UTF-16 with a BOM
 * (read like Java's UTF-16 decoder: the BOM decides the byte order, big-endian without one). A file without a BOM
 * whose first byte isn't 0 can't be UTF-16 JSON (its first char would be ≥ U+0100), so it's read as UTF-8 (BOM
 * stripped) — Kotlin failed on such files.
 */
export function decodeBackupText(bytes: Uint8Array): string {
  let text: string;
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) text = decodeUtf16(bytes, 2, false);
  else if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) text = decodeUtf16(bytes, 2, true);
  else if (bytes.length >= 1 && bytes[0] !== 0) {
    const start = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
    text = strFromU8(bytes.subarray(start));
  } else text = decodeUtf16(bytes, 0, false);
  const lines = text.split(/\r\n|\r|\n/);
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines.map((line) => `${line}\n`).join('');
}
