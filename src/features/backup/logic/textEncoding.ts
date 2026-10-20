/** How Ivy Wallet files are encoded: Java's `Charsets.UTF_16` (big-endian BOM) for backups and CSV exports. */
import { strFromU8 } from 'fflate';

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
    codes.push(littleEndian ? bytes[i] | (bytes[i + 1] << 8) : (bytes[i] << 8) | bytes[i + 1]);
    if (codes.length >= 8192) {
      out += String.fromCharCode(...codes);
      codes.length = 0;
    }
  }
  if (i < bytes.length) codes.push(0xfffd); // a dangling byte: malformed input
  return out + String.fromCharCode(...codes);
}

/**
 * A backup file's text, its lines joined with `\n` (Kotlin's `readLine()` loop). Ivy Wallet writes UTF-16 with a BOM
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
