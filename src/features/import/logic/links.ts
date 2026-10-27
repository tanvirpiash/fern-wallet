/** Opening an import source's store page and the instructions' help links. */
import * as Linking from 'expo-linking';
import { showToast } from '@fern/core/toast';

/** The app's Play Store page (store app, else the web page). */
export function openGooglePlayAppPage(appId: string): void {
  Linking.openURL(`market://details?id=${appId}`).catch(() => {
    Linking.openURL(`https://play.google.com/store/apps/details?id=${appId}`).catch((e: unknown) => console.error(e));
  });
}

export function openUrlInBrowser(url: string): void {
  Linking.openURL(url).catch((e: unknown) => {
    console.error(e);
    showToast(`No browser app found. Visit manually: ${url}`);
  });
}
