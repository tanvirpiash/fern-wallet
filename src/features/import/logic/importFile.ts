/**
 * "Import from another app" (Kotlin `ImportViewModel.uploadFile`): a `.csv` file goes through the CSV importer with
 * the app's mapping; anything else is an Ivy backup (zip / JSON), imported by the legacy `BackupDataUseCase` (the
 * backup format is its own).
 */
import * as Effect from 'effect/Effect';
import { File } from 'expo-file-system';
import { runLegacy } from '@ivy/core/legacy';
import { BackupDataUseCase } from '@ivy/data/backup/BackupDataUseCase';
import type { ImportResult } from '@ivy/data/backup/ImportResult';
import { bytesToString, type Charset, Charsets } from '@ivy/java/nio/charset';
import { isBlank } from '@ivy/kotlin/Kotlin';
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
  return runLegacy(
    Effect.gen(function* () {
      const backupDataUseCase = yield* BackupDataUseCase.Tag;
      return yield* backupDataUseCase.importBackupFile(uri, (progressPercent) =>
        Effect.sync(() => onProgress(progressPercent)),
      );
    }),
  );
}

/** Ivy Wallet writes its CSV export as UTF-16; other apps' files are read as UTF-8. Errors → an empty result. */
export async function importCsvFile(
  uri: string,
  importType: ImportType,
  onProgress: ProgressListener,
): Promise<ImportResult> {
  const rawCsv = readTextFile(uri, importType === ImportType.IVY ? Charsets.UTF_16 : Charsets.UTF_8);
  if (rawCsv == null || isBlank(rawCsv)) return EMPTY_IMPORT_RESULT;

  const normalizedCsv = normalizeCsv(rawCsv, importType);
  const mapping = sourceMapping(importType, normalizedCsv.split('\n')[0] ?? null);
  try {
    const result = await importSourceCsv(normalizedCsv, mapping, onProgress);
    if (result.failedRows.length > 0) console.error(`Import failed rows: ${JSON.stringify(result.failedRows)}`);
    return result;
  } catch (e) {
    console.error(e);
    return EMPTY_IMPORT_RESULT;
  }
}

function hasCsvExtension(uri: string): boolean {
  return fileName(uri)?.toLowerCase().endsWith('.csv') ?? false;
}

/**
 * The file's text, its lines joined with `\n` (also after the last line, like Kotlin's `readLine()` loop); null
 * when it can't be read.
 */
export function readTextFile(uri: string, charset: Charset): string | null {
  try {
    const file = new File(uri);
    if (!file.exists) return null;
    const lines = bytesToString(file.bytesSync(), charset).split(/\r\n|\r|\n/);
    if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
    return lines.map((line) => `${line}\n`).join('');
  } catch {
    return null;
  }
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
  rest = rest.split('#')[0].split('?')[0];
  let path: string;
  try {
    path = decodeURIComponent(rest);
  } catch {
    path = rest;
  }
  return path.substring(path.lastIndexOf('/') + 1);
}
