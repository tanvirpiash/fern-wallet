export interface RootScreen {
  /**
   * BuildConfig.DEBUG
   */
  readonly isDebug: boolean;

  /**
   * BuildConfig.VERSION_NAME
   */
  readonly buildVersionName: string;

  /**
   * BuildConfig.VERSION_CODE
   */
  readonly buildVersionCode: number;

  reviewIvyWallet(dismissReviewCard: boolean): void;

  shareIvyWallet(): void;

  openUrlInBrowser(url: string): void;

  /** NOTE(port): `android.net.Uri` → its string form */
  shareCSVFile(fileUri: string): void;

  /** NOTE(port): `android.net.Uri` → its string form */
  shareZipFile(fileUri: string): void;

  openGooglePlayAppPage(appId: string): void;

  // NOTE(port): Kotlin `fun <T> pinWidget(widget: Class<T>)` is not ported: the home-screen widgets were removed (user
  // decision 2026-10-20).
}
