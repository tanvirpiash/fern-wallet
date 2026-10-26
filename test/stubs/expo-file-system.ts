/**
 * `expo-file-system` (File / Directory / Paths API) on `node:fs` (unit tests only; aliased in vitest.config.mts).
 * Only the subset the app uses. URIs are `file://` + absolute path; directory URIs end with `/` like on device.
 * `Paths.document` / `Paths.cache` live under the per-worker sandbox shared with the `expo-sqlite` stub.
 * Like expo-modules-core's `FilePermissionService`, the app may only write inside `files/` and `cache/` of its
 * sandbox (e.g. `no_backup/` is rejected on device with "Missing 'WRITE' permission").
 * `content://<path>` (a document in a folder the user picked) lives under the sandbox's `saf/`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { testSandboxRoot } from './expo-sqlite';

type UriPart = string | File | Directory;

function toPath(uri: string): string {
  if (uri.startsWith('content://'))
    return `${testSandboxRoot}/saf/${decodeURIComponent(uri.slice('content://'.length))}`;
  return decodeURIComponent(uri.replace(/^file:\/\//, ''));
}

function joinParts(parts: readonly UriPart[]): string {
  const segments = parts.map((p) => (typeof p === 'string' ? p : p.uri));
  const [first, ...rest] = segments;
  return path.posix.join(toPath(first ?? ''), ...rest.map(toPath));
}

function fail(message: string): never {
  throw new Error(message);
}

function checkWritable(p: string, fn: string): void {
  const inside = (dir: string) => p === dir || p.startsWith(`${dir}/`);
  if (!inside(testSandboxRoot)) return;
  if (inside(`${testSandboxRoot}/files`) || inside(`${testSandboxRoot}/cache`) || inside(`${testSandboxRoot}/saf`))
    return;
  fail(`Call to function '${fn}' has been rejected.\n→ Caused by: Missing 'WRITE' permission for accessing the file.`);
}

abstract class FileSystemEntry {
  protected readonly path: string;

  constructor(parts: readonly UriPart[]) {
    this.path = joinParts(parts).replace(/(.)\/+$/, '$1');
  }

  get name(): string {
    return path.posix.basename(this.path);
  }

  get parentDirectory(): Directory {
    return new Directory(`file://${path.posix.dirname(this.path)}`);
  }
}

export class File extends FileSystemEntry {
  constructor(...uris: UriPart[]) {
    super(uris);
  }

  get uri(): string {
    return `file://${this.path}`;
  }

  get exists(): boolean {
    try {
      return fs.statSync(this.path).isFile();
    } catch {
      return false;
    }
  }

  get size(): number {
    try {
      return fs.statSync(this.path).size;
    } catch {
      return 0;
    }
  }

  get extension(): string {
    return path.posix.extname(this.path);
  }

  create(options: { intermediates?: boolean; overwrite?: boolean } = {}): void {
    checkWritable(this.path, 'FileSystemFile.create');
    if (this.exists && !options.overwrite) fail(`Unable to create file '${this.uri}': it already exists`);
    if (options.intermediates) fs.mkdirSync(path.posix.dirname(this.path), { recursive: true });
    else if (!fs.existsSync(path.posix.dirname(this.path))) {
      fail(`Unable to create file '${this.uri}': the parent directory does not exist`);
    }
    fs.writeFileSync(this.path, new Uint8Array());
  }

  write(content: string | Uint8Array): void {
    this.writeSync(content);
  }

  writeSync(content: string | Uint8Array, options: { append?: boolean } = {}): void {
    checkWritable(this.path, 'FileSystemFile.write');
    if (options.append) fs.appendFileSync(this.path, content);
    else fs.writeFileSync(this.path, content);
  }

  bytesSync(): Uint8Array {
    if (!this.exists) fail(`Unable to read file '${this.uri}': it does not exist (ENOENT)`);
    return new Uint8Array(fs.readFileSync(this.path));
  }

  textSync(): string {
    if (!this.exists) fail(`Unable to read file '${this.uri}': it does not exist (ENOENT)`);
    return fs.readFileSync(this.path, 'utf8');
  }

  async bytes(): Promise<Uint8Array> {
    return this.bytesSync();
  }

  async text(): Promise<string> {
    return this.textSync();
  }

  delete(): void {
    if (!this.exists) fail(`Unable to delete file '${this.uri}': it does not exist`);
    fs.rmSync(this.path);
  }

  copy(destination: File | Directory): void {
    const target =
      destination instanceof Directory ? path.posix.join(toPath(destination.uri), this.name) : toPath(destination.uri);
    fs.copyFileSync(this.path, target);
  }
}

export class Directory extends FileSystemEntry {
  static pickDirectoryAsync(): Promise<Directory> {
    return Promise.reject(new Error('Directory.pickDirectoryAsync is not available in unit tests'));
  }

  constructor(...uris: UriPart[]) {
    super(uris);
  }

  get uri(): string {
    return `file://${this.path}/`;
  }

  get exists(): boolean {
    try {
      return fs.statSync(this.path).isDirectory();
    } catch {
      return false;
    }
  }

  get size(): number {
    return 0;
  }

  create(options: { intermediates?: boolean; overwrite?: boolean; idempotent?: boolean } = {}): void {
    checkWritable(this.path, 'FileSystemDirectory.create');
    if (this.exists) {
      if (options.idempotent) return;
      if (!options.overwrite) fail(`Unable to create directory '${this.uri}': it already exists`);
      fs.rmSync(this.path, { recursive: true, force: true });
    }
    fs.mkdirSync(this.path, { recursive: options.intermediates ?? false });
  }

  createFile(name: string, _mimeType: string | null): File {
    const file = new File(this, name);
    file.create();
    return file;
  }

  createDirectory(name: string): Directory {
    const dir = new Directory(this, name);
    dir.create();
    return dir;
  }

  list(): (Directory | File)[] {
    return fs
      .readdirSync(this.path, { withFileTypes: true })
      .map((d) => (d.isDirectory() ? new Directory(this, d.name) : new File(this, d.name)));
  }

  delete(): void {
    if (!this.exists) fail(`Unable to delete directory '${this.uri}': it does not exist`);
    fs.rmSync(this.path, { recursive: true, force: true });
  }
}

// oxlint-disable-next-line no-extraneous-class -- mirrors expo-file-system's static `Paths` class
export class Paths {
  static get document(): Directory {
    const dir = new Directory(`file://${testSandboxRoot}/files`);
    dir.create({ intermediates: true, idempotent: true });
    return dir;
  }

  static get cache(): Directory {
    const dir = new Directory(`file://${testSandboxRoot}/cache`);
    dir.create({ intermediates: true, idempotent: true });
    return dir;
  }

  static info(...uris: string[]): { exists: boolean; isDirectory: boolean | null } {
    try {
      const stat = fs.statSync(joinParts(uris));
      return { exists: true, isDirectory: stat.isDirectory() };
    } catch {
      return { exists: false, isDirectory: null };
    }
  }

  static join(...uris: UriPart[]): string {
    return `file://${joinParts(uris)}`;
  }
}
