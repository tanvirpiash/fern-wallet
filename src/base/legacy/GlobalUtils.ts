import { requestWidgetUpdate, type RequestWidgetUpdateProps } from 'react-native-android-widget';
import { appContext as androidAppContext, type Context, type StringResId } from '@ivy/android/content/Context';

/**
 * @deprecated Legacy. Will be removed.
 *
 * NOTE(port): `lateinit var` — there's a single application `Context` in the Expo app, so it starts initialized.
 * Assign it with `setAppContext(…)` (ES module bindings can't be assigned from other modules).
 */
export let appContext: Context = androidAppContext;

/** NOTE(port): Kotlin `appContext = value` */
export function setAppContext(value: Context): void {
  appContext = value;
}

/** @deprecated Legacy. Will be removed. */
export function stringRes(id: StringResId, ...args: string[]): string {
  // I don't want strings.xml to handle something different than String at this point
  return appContext.getString(id, ...args);
}

/**
 * @deprecated Legacy. Will be removed.
 *
 * NOTE(port): `widgetReceiver: Class<*>` → the widget's receiver object, which carries its react-native-android-widget
 * `widgetName` and `renderWidget`. Sending `ACTION_APPWIDGET_UPDATE` to every widget id becomes `requestWidgetUpdate`.
 */
export function refreshWidget(widgetReceiver: {
  readonly widgetName: string;
  readonly renderWidget: RequestWidgetUpdateProps['renderWidget'];
}): void {
  requestWidgetUpdate({
    widgetName: widgetReceiver.widgetName,
    renderWidget: widgetReceiver.renderWidget,
  }).catch((e: unknown) => console.error(e));
}
