import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { File } from 'expo-file-system';
import { injectable } from '@ivy/di/Hilt';
import { Context as AndroidContext } from '@ivy/android/content/Context';
import { type Charset, Charsets, toByteArray, bytesToString } from '@ivy/java/nio/charset';
import { nn } from '@ivy/kotlin/Kotlin';

/**
 * NOTE(port): `android.net.Uri` is a URI string (`file://…` or `content://…`); files are accessed with
 * expo-file-system's `File` instead of `ContentResolver.openFileDescriptor`.
 */
export class FileSystem {
  static readonly Tag = Context.Service<FileSystem>('com.ivy.data.file.FileSystem');
  static readonly layer: Layer.Layer<FileSystem> = injectable(
    FileSystem.Tag,
    () => [AndroidContext] as const,
    (appContext) => new FileSystem(appContext),
  );

  constructor(private readonly appContext: AndroidContext) {}

  writeToFile(uri: string, content: string): Result.Result<void, FileSystem.Failure> {
    try {
      const file = new File(uri);
      // `openFileDescriptor(uri, "w")` creates the file if needed
      if (!file.exists) file.create({ intermediates: true });
      // `fOut.writer(charset = Charsets.UTF_16)`
      file.writeSync(toByteArray(content, Charsets.UTF_16));
      return Result.succeed(undefined);
    } catch (e) {
      if (isFileNotFound(e)) return Result.fail(FileSystem.Failure.FileNotFound({ e }));
      return Result.fail(FileSystem.Failure.IO({ e }));
    }
  }

  read(uri: string, charset: Charset = Charsets.UTF_8): Result.Result<string, FileSystem.Failure> {
    try {
      let fileContent: string | null = null;

      const file = new File(uri);
      if (!file.exists) throw new FileNotFoundException(`${uri}: open failed: ENOENT (No such file or directory)`);
      fileContent = this.readFileContent(file.bytesSync(), charset);

      return Result.succeed(nn(fileContent));
    } catch (e) {
      if (isFileNotFound(e)) return Result.fail(FileSystem.Failure.FileNotFound({ e }));
      return Result.fail(FileSystem.Failure.IO({ e }));
    }
  }

  /** @Throws(IOException::class) — `BufferedReader.readLine()` + `'\n'` per line */
  private readFileContent(fileInputStream: Uint8Array, charset: Charset): string {
    const text = bytesToString(fileInputStream, charset);
    const lines = text.split(/\r\n|\r|\n/);
    if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
    let sb = '';
    for (const line of lines) {
      sb += line;
      sb += '\n';
    }
    return sb;
  }
}

export namespace FileSystem {
  /** sealed interface Failure { val e: Throwable } */
  export type Failure = Failure.FileNotFound | Failure.IO;

  export namespace Failure {
    export interface FileNotFound {
      readonly _tag: 'FileNotFound';
      readonly e: unknown;
    }
    export function FileNotFound(p: Omit<FileNotFound, '_tag'>): FileNotFound {
      return { _tag: 'FileNotFound', ...p };
    }

    export interface IO {
      readonly _tag: 'IO';
      readonly e: unknown;
    }
    export function IO(p: Omit<IO, '_tag'>): IO {
      return { _tag: 'IO', ...p };
    }
  }
}

/** `java.io.FileNotFoundException` */
export class FileNotFoundException extends Error {
  constructor(message?: string) {
    super(message);
    this.name = 'FileNotFoundException';
  }
}

function isFileNotFound(e: unknown): boolean {
  if (e instanceof FileNotFoundException) return true;
  const msg = e instanceof Error ? e.message : String(e);
  return /not exist|no such file|ENOENT|FileNotFound/i.test(msg);
}
