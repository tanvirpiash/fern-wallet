/**
 * Files the user picks, creates or shares (Storage Access Framework via Expo modules). Each resolves `null` when the
 * user cancels.
 */
import { getDocumentAsync } from 'expo-document-picker';
import { Directory } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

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

/**
 * Lets the user choose a folder and creates `fileName` in it; resolves the new file's URI.
 * NOTE: expo-file-system has no "save as" dialog; Android's folder picker + create is the closest.
 */
export async function createFile(fileName: string, mimeType: string): Promise<string | null> {
  try {
    const directory = await Directory.pickDirectoryAsync();
    return directory.createFile(fileName, mimeType).uri;
  } catch (e) {
    console.warn('[files] create failed', e);
    return null;
  }
}

/** Opens the system share sheet for a file. */
export async function shareFile(uri: string, mimeType: string): Promise<void> {
  try {
    await Sharing.shareAsync(uri, { mimeType });
  } catch (e) {
    console.warn('[files] share failed', e);
  }
}
