/**
 * `java.nio.charset.Charset` / `kotlin.text.Charsets` — the two charsets the app uses — plus the Kotlin
 * `String` ⇄ bytes conversions that take one:
 *
 *   import java.nio.charset.Charset            -> import { type Charset } from '@ivy/java/nio/charset'
 *   Charsets.UTF_8 / Charsets.UTF_16           -> Charsets.UTF_8 / Charsets.UTF_16
 *   text.toByteArray(Charsets.UTF_16)          -> toByteArray(text, Charsets.UTF_16)
 *   String(bytes, Charsets.UTF_8)              -> bytesToString(bytes, Charsets.UTF_8)
 *
 * Java's UTF-16 encoder writes a big-endian BOM (FE FF) + UTF-16BE; its decoder honours a BOM (default BE).
 */
export type Charset = 'UTF-8' | 'UTF-16';

export const Charsets = {
  UTF_8: 'UTF-8' as Charset,
  UTF_16: 'UTF-16' as Charset,
};

/** `String.toByteArray(charset)` */
export function toByteArray(self: string, charset: Charset = Charsets.UTF_8): Uint8Array {
  if (charset === 'UTF-16') {
    const out = new Uint8Array(2 + self.length * 2);
    out[0] = 0xfe;
    out[1] = 0xff;
    for (let i = 0; i < self.length; i++) {
      const c = self.charCodeAt(i);
      out[2 + i * 2] = c >> 8;
      out[3 + i * 2] = c & 0xff;
    }
    return out;
  }
  return encodeUtf8(self);
}

/** `String(bytes, charset)` */
export function bytesToString(bytes: Uint8Array, charset: Charset = Charsets.UTF_8): string {
  if (charset === 'UTF-16') {
    let i = 0;
    let littleEndian = false;
    if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
      i = 2;
    } else if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
      i = 2;
      littleEndian = true;
    }
    const codes: number[] = [];
    let out = '';
    for (; i + 1 < bytes.length; i += 2) {
      codes.push(littleEndian ? bytes[i] | (bytes[i + 1] << 8) : (bytes[i] << 8) | bytes[i + 1]);
      if (codes.length >= 8192) {
        out += String.fromCharCode(...codes);
        codes.length = 0;
      }
    }
    if (i < bytes.length) codes.push(0xfffd); // dangling byte -> malformed-input replacement
    return out + String.fromCharCode(...codes);
  }
  return decodeUtf8(bytes);
}

function encodeUtf8(s: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
        i++;
      } else c = 0x3f; // unpaired surrogate -> '?' (Java's replacement for the encoder)
    } else if (c >= 0xd800 && c <= 0xdfff) c = 0x3f;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
  }
  return Uint8Array.from(out);
}

function decodeUtf8(bytes: Uint8Array): string {
  const Decoder = (globalThis as { TextDecoder?: new (label: string) => { decode(b: Uint8Array): string } })
    .TextDecoder;
  if (Decoder) return new Decoder('utf-8').decode(bytes);
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i];
    let cp = 0xfffd;
    let n = 1;
    if (b < 0x80) cp = b;
    else if (b >= 0xc2 && b < 0xe0 && i + 1 < bytes.length && (bytes[i + 1] & 0xc0) === 0x80) {
      cp = ((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f);
      n = 2;
    } else if (
      b >= 0xe0 &&
      b < 0xf0 &&
      i + 2 < bytes.length &&
      (bytes[i + 1] & 0xc0) === 0x80 &&
      (bytes[i + 2] & 0xc0) === 0x80
    ) {
      cp = ((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f);
      n = 3;
    } else if (
      b >= 0xf0 &&
      b < 0xf5 &&
      i + 3 < bytes.length &&
      (bytes[i + 1] & 0xc0) === 0x80 &&
      (bytes[i + 2] & 0xc0) === 0x80 &&
      (bytes[i + 3] & 0xc0) === 0x80
    ) {
      cp = ((b & 0x07) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f);
      n = 4;
    }
    out += String.fromCodePoint(cp);
    i += n;
  }
  return out;
}
