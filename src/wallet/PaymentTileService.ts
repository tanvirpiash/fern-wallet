/**
 * NOTE(port): Android Quick Settings tiles (`TileService`) have no Expo/React Native equivalent and can't be written
 * in JS. The real tile is generated natively by the config plugin `plugins/withFernAndroid.js`
 * (`<pkg>.PaymentTileService`, same behavior: tapping it opens the app). This class only keeps the Kotlin shape for
 * the side-by-side review; it is **not registered** anywhere.
 */
import * as Linking from 'expo-linking';
import { rootIntentUri } from './IvyAppStarter';

export class PaymentTileService {
  // Called when the user adds your tile.
  onTileAdded(): void {}

  // Called when your app can update your tile.
  onStartListening(): void {}

  // Called when your app can no longer update your tile.
  onStopListening(): void {}

  // Called when the user taps on your tile in an active or inactive state.
  onClick(): void {
    this.startRootActivity();
  }

  // Called when the user removes your tile.
  onTileRemoved(): void {}

  /**
   * NOTE(port): `startActivityAndCollapse(PendingIntent | Intent)` with `FLAG_ACTIVITY_NEW_TASK` -> open the root deep
   * link (the native tile does the real work).
   */
  private startRootActivity(): void {
    Linking.openURL(rootIntentUri()).catch((e: unknown) => console.error(e));
  }
}
