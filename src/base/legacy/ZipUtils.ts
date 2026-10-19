import { unzipSync, zipSync, type Zippable } from 'fflate';
import { Directory, File, Paths } from 'expo-file-system';
import { Context } from '@ivy/android/content/Context';
import { IllegalStateException } from '@ivy/kotlin/Kotlin';

// NOTE(port): `java.util.zip` streams → `fflate` (`zipSync`/`unzipSync`) on whole byte arrays; `java.io.File` →
// expo-file-system `File`/`Directory`; `android.net.Uri` → its string form. The content resolver's file
// descriptor becomes `new File(uri)` (expo-file-system reads/writes `content://` URIs directly).

const MODE_WRITE = 'w';
const MODE_READ = 'r';

export function zip(context: Context, zipFile: string, files: readonly (File | Directory)[]): void {
  void context;
  void MODE_WRITE;
  const outStream: Zippable = {};
  zipEntries(outStream, files);
  new File(zipFile).writeSync(zipSync(outStream));
}

/** NOTE(port): the private `zip(outStream, files, includeParentFolder)` overload */
function zipEntries(outStream: Zippable, files: readonly (File | Directory)[], includeParentFolder = false): void {
  files.forEach((file) => {
    if (file instanceof Directory) {
      // `file.mkdir()` on an existing directory is a no-op
      zipEntries(outStream, file.exists ? file.list() : [], /* includeParentFolder = */ true);
    } else {
      const parent = parentPath(file);
      const fileLoc: string =
        parent == null || parent.length === 0 || !includeParentFolder
          ? file.name
          : parent.substring(parent.lastIndexOf('/')) + '/' + file.name;

      outStream[fileLoc] = file.bytesSync();
    }
  });
}

/** `java.io.File.parent` (path of the parent directory, no trailing separator) */
function parentPath(file: File): string | null {
  const uri = file.uri.replace(/\/+$/, '');
  const i = uri.lastIndexOf('/');
  return i >= 0 ? uri.substring(0, i) : null;
}

export function unzip(context: Context, zipFile: string, location: Directory): void;
export function unzip(fileInputStream: Uint8Array, location: Directory): void;
export function unzip(...args: [Context, string, Directory] | [Uint8Array, Directory]): void {
  if (args[0] instanceof Context) {
    const [, zipFile, location] = args as [Context, string, Directory];
    void MODE_READ;
    unzip(new File(zipFile).bytesSync(), location);
    return;
  }
  const [fileInputStream, location] = args as [Uint8Array, Directory];

  const zipInputStream = unzipSync(fileInputStream);
  const info = Paths.info(location.uri);
  if (info.exists && !info.isDirectory) {
    throw new IllegalStateException('Location file must be directory or not exist');
  }

  if (!info.isDirectory) location.create({ intermediates: true, idempotent: true });

  const locationPath = ((it: string) => (!it.endsWith('/') ? `${it}/` : it))(location.uri);

  let unzipFile: string;
  let unzipParentDir: Directory | null;

  for (const [zipEntryName, zipEntryBytes] of Object.entries(zipInputStream)) {
    unzipFile = locationPath + zipEntryName;
    if (zipEntryName.endsWith('/')) {
      // zipEntry.isDirectory
      const dir = new Directory(unzipFile);
      if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    } else {
      const file = new File(unzipFile);
      unzipParentDir = file.parentDirectory;
      if (unzipParentDir != null && !unzipParentDir.exists) {
        unzipParentDir.create({ intermediates: true, idempotent: true });
      }
      if (!file.exists) file.create();
      file.writeSync(zipEntryBytes);
    }
  }
}
