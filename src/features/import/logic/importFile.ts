/**
 * "Import from another app" (Kotlin `ImportViewModel.uploadFile`): a `.csv` file goes through the CSV importer with
 * the app's mapping; anything else is a backup (zip / JSON) (`features/backup`). An import that fails (a file that
 * isn't a valid backup or CSV, a failed write) rejects and imports nothing: the screen says so — an empty result read
 * like an empty file (NOTE: Kotlin showed "0 imported").
 */
import { File } from 'expo-file-system';
import { importBackup } from '@fern/features/backup/logic/backup';
import type { ImportResult } from '@fern/features/backup/logic/importResult';
import { decodeText, type Charset } from '@fern/features/backup/logic/textEncoding';
import { discardPickedCopy } from '@fern/core/files';
import { isBlank } from '@fern/core/text';
import { EMPTY_IMPORT_RESULT, importSourceCsv, type ProgressListener } from './csvImporter';
import { ImportType } from './importType';
import { normalizeCsv, sourceMapping } from './sourceMappings';

/** Imports the picked file `uri` exported from `importType`. */
export async function importFile(
  uri: string,
  importType: ImportType,
  onProgress: ProgressListener,
): Promise<ImportResult> {
  if (hasCsvExtension(uri)) return importCsvFile(uri, importType, onProgress);
  return importBackup(uri, onProgress);
}

/**
 * The app writes its CSV export as UTF-16; other apps' files are read as UTF-8. A blank or unreadable file imports
 * nothing (an empty result); a failing import rejects.
 */
export async function importCsvFile(
  uri: string,
  importType: ImportType,
  onProgress: ProgressListener,
): Promise<ImportResult> {
  const rawCsv = await readTextFile(uri, importType === ImportType.ORIGINAL_APP ? 'UTF-16' : 'UTF-8');
  discardPickedCopy(uri);
  if (rawCsv == null || isBlank(rawCsv)) return EMPTY_IMPORT_RESULT;

  const normalizedCsv = normalizeCsv(rawCsv, importType);
  const mapping = sourceMapping(importType, normalizedCsv.split('\n')[0] ?? null);
  const result = await importSourceCsv(normalizedCsv, mapping, onProgress);
  if (result.failedRows.length > 0) console.error(`Import failed rows: ${JSON.stringify(result.failedRows)}`);
  return result;
}

function hasCsvExtension(uri: string): boolean {
  return fileName(uri)?.toLowerCase().endsWith('.csv') ?? false;
}

/** The file's bytes, read off the JS thread; null when it can't be read. */
export async function readFileBytes(uri: string): Promise<Uint8Array | null> {
  try {
    const file = new File(uri);
    return file.exists ? await file.bytes() : null;
  } catch {
    return null;
  }
}

/**
 * The text of a file's bytes, its lines joined with `\n` (also after the last line, like Kotlin's `readLine()` loop);
 * null when it can't be decoded. A leading byte order mark is dropped (spreadsheet apps write UTF-8 CSVs with one; it
 * would stick to the first column's name).
 */
export function textLines(bytes: Uint8Array, charset: Charset): string | null {
  try {
    const lines = decodeText(bytes, charset)
      .replace(/^\uFEFF/, '')
      .split(/\r\n|\r|\n/);
    if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
    return lines.map((line) => `${line}\n`).join('');
  } catch {
    return null;
  }
}

/** The file's text (`textLines`); null when it can't be read. */
export async function readTextFile(uri: string, charset: Charset): Promise<string | null> {
  const bytes = await readFileBytes(uri);
  return bytes != null ? textLines(bytes, charset) : null;
}

/** The display name of a `content://` file, else the last path segment. */
export function fileName(uri: string): string | null {
  const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(uri)?.[1] ?? null;
  if (scheme === 'content') {
    try {
      return new File(uri).name;
    } catch {
      return null;
    }
  }
  let rest = uri;
  if (scheme != null) {
    rest = rest.substring(scheme.length + 1);
    if (!rest.startsWith('/')) return null; // opaque URI (e.g. `mailto:`) has no path
  }
  if (rest.startsWith('//')) {
    const slash = rest.indexOf('/', 2);
    rest = slash >= 0 ? rest.substring(slash) : '';
  }
  rest = rest.split('#')[0]!.split('?')[0]!;
  let path: string;
  try {
    path = decodeURIComponent(rest);
  } catch {
    path = rest;
  }
  return path.substring(path.lastIndexOf('/') + 1);
}
