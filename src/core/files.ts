/**
 * Files the user picks, creates or shares (Storage Access Framework via Expo modules). Each resolves `null` when the
 * user cancels.
 */
import { getDocumentAsync } from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { t } from '@fern/core/i18n';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { showToast } from '@fern/core/toast';

/**
 * Deletes the file picker's copy of a picked file (`pickFile` copies it into the cache folder) once it was read: it
 * holds the user's financial data. Files outside the cache folder are never touched.
 */
export function discardPickedCopy(uri: string): void {
  try {
    if (!uri.startsWith(Paths.cache.uri)) return;
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // ignored
  }
}

/** Lets the user pick a file (copied to the app cache); resolves its URI. */
export async function pickFile(mimeType = '*/*'): Promise<string | null> {
  try {
    const result = await getDocumentAsync({ type: mimeType, copyToCacheDirectory: true });
    return result.canceled ? null : (result.assets[0]?.uri ?? null);
  } catch (e) {
    console.warn('[files] pick failed', e);
    return null;
  }
}

/** A file the user created: its URI (a `content://` document in the picked folder) and its name. */
export interface CreatedFile {
  readonly uri: string;
  readonly name: string;
}

/**
 * Lets the user choose a folder and creates `fileName` in it. The picker opens in the folder picked last time: Android
 * keeps a lasting grant for every folder picked (expo-file-system takes one and can't give it back), so offering the
 * same folder keeps them from piling up, and saves the user the walk to it.
 * NOTE: expo-file-system has no "save as" dialog; Android's folder picker + create is the closest.
 */
export async function createFile(fileName: string, mimeType: string): Promise<CreatedFile | null> {
  try {
    const directory = await Directory.pickDirectoryAsync(prefs.getString(PrefKey.lastExportFolder, null) ?? undefined);
    prefs.setString(PrefKey.lastExportFolder, directory.uri);
    return { uri: directory.createFile(fileName, mimeType).uri, name: fileName };
  } catch (e) {
    console.warn('[files] create failed', e);
    return null;
  }
}

/**
 * Opens the system share sheet for a file. expo-sharing shares only `file://` URIs, so a document in a picked folder
 * is shared through a copy in the app cache (the previous copy is removed). A failure tells the user.
 */
export async function shareFile(file: CreatedFile, mimeType: string): Promise<void> {
  try {
    await Sharing.shareAsync(await shareableUri(file), { mimeType });
  } catch (e) {
    console.warn('[files] share failed', e);
    showToast(t('share_failed'));
  }
}

async function shareableUri({ uri, name }: CreatedFile): Promise<string> {
  if (uri.startsWith('file://')) return uri;
  const dir = new Directory(Paths.cache, 'share');
  if (dir.exists) dir.delete();
  dir.create({ intermediates: true });
  const copy = new File(dir, name);
  await new File(uri).copy(copy);
  return copy.uri;
}
