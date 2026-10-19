/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Charset } from './file/FileSystem';

/**
 * NOTE(port): `java.io.File` returned by `testResource` — only `path` and `readText(charset)` are used by the tests.
 * Test resources (`src/test/resources/…` in Kotlin) live in `test/resources/…` and are read with `node:fs`.
 */
export interface TestResourceFile {
  readonly path: string;
  /** `File.readText(charset)` — Java's UTF-16 decoder honours a BOM (default big-endian). */
  readText(charset?: Charset): string;
}

export function testResource(resPath: string): TestResourceFile {
  try {
    // classLoader.getResource(resPath)
    const filePath = path.resolve(import.meta.dirname, '../../test/resources', resPath);
    if (!existsSync(filePath)) {
      throw new TestResourceLoadException(resPath, null, 'The fileUrl is null!');
    }
    return {
      path: filePath,
      readText: (charset = 'UTF-8') => decode(readFileSync(filePath), charset),
    };
  } catch (e) {
    throw new TestResourceLoadException(resPath, e);
  }
}

export class TestResourceLoadException extends Error {
  constructor(resPath: string, e: unknown = null, message = 'Check your test setup.') {
    super(`Could not load "${resPath}" test resource. ${message}`, { cause: e ?? undefined });
    this.name = 'TestResourceLoadException';
  }
}

function decode(bytes: Uint8Array, charset: Charset): string {
  if (charset === 'UTF-16') {
    const littleEndian = bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe;
    return new TextDecoder(littleEndian ? 'utf-16le' : 'utf-16be').decode(bytes);
  }
  return new TextDecoder('utf-8').decode(bytes);
}
