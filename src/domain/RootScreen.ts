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

  /**
   * NOTE(port): `fun <T> pinWidget(widget: Class<T>)` → the widget object carrying its react-native-android-widget
   * `widgetName` (used with `requestPinWidget`).
   */
  pinWidget(widget: { readonly widgetName: string }): void;
}
