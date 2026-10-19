import {
  requestWidgetUpdate,
  type HexColor,
  type RequestWidgetUpdateProps,
  type WidgetInfo,
  type WidgetTaskHandlerProps,
} from 'react-native-android-widget';
import type { Context } from '@ivy/android/content/Context';
import { Timber } from '@ivy/android/util/Log';
import { type FernColors, palettes } from '@ivy/fern/ui/theme/tokens';

/**
 * NOTE(port): `widget: Class<T>` (an `AppWidgetProvider` class) -> the widget's provider object, carrying its
 * react-native-android-widget `widgetName` (app.json) and `renderWidget` (how to draw one instance).
 */
export interface WidgetClass {
  readonly widgetName: string;
  readonly renderWidget: RequestWidgetUpdateProps['renderWidget'];
}

export class WidgetBase {
  /**
   * NOTE(port): the `ACTION_APPWIDGET_UPDATE` broadcast to every app widget id of `widget` (`getAppWidgetIds`) ->
   * `requestWidgetUpdate`, which re-renders every instance of `widget.widgetName` on the home screen (no-op when
   * none is added).
   */
  static updateBroadcast(_context: Context, widget: WidgetClass): void {
    Timber.d('update()');
    requestWidgetUpdate({
      widgetName: widget.widgetName,
      renderWidget: widget.renderWidget,
    }).catch((e: unknown) => console.error(`[WidgetBase] update of ${widget.widgetName} failed`, e));
  }

  // private fun getAppWidgetIds(…) — NOTE(port): done by react-native-android-widget inside requestWidgetUpdate.
}

/**
 * NOTE(port): `android.appwidget.AppWidgetProvider` stand-in. react-native-android-widget delivers every widget
 * broadcast to one JS task handler (`IvyAndroidApp.widgetTaskHandler`), which calls the provider's `onReceive`;
 * this base `onReceive` (Kotlin `super.onReceive`) dispatches to the lifecycle callbacks like Android does.
 * `appWidgetManager.updateAppWidget(id, rv)` -> the task's `renderWidget(widget)`.
 */
export abstract class AppWidgetProvider {
  onEnabled(_context: Context): void {}

  onUpdate(_context: Context, _widgetInfo: WidgetInfo, _renderWidget: RenderWidget): Promise<void> | void {}

  onDeleted(_context: Context, _widgetInfo: WidgetInfo): void {}

  onReceive(context: Context, props: WidgetTaskHandlerProps): Promise<void> | void {
    switch (props.widgetAction) {
      case 'WIDGET_ADDED':
        // NOTE(port): Android sends ACTION_APPWIDGET_ENABLED only for the first instance; the task handler can't
        // tell, so onEnabled runs for every added instance.
        this.onEnabled(context);
        return this.onUpdate(context, props.widgetInfo, props.renderWidget);
      case 'WIDGET_UPDATE':
      case 'WIDGET_RESIZED':
        return this.onUpdate(context, props.widgetInfo, props.renderWidget);
      case 'WIDGET_DELETED':
        this.onDeleted(context, props.widgetInfo);
        return;
      case 'WIDGET_CLICK':
        return;
    }
  }
}

export type RenderWidget = WidgetTaskHandlerProps['renderWidget'];

// ------------------------------------------------------------------------------------------------------------------
// Fresh widget visuals (UI is not ported from the legacy RemoteViews/Glance layouts). Shared by all widgets.
// ------------------------------------------------------------------------------------------------------------------

/** Widget colors per system scheme, taken from the Fern palettes (widgets follow the launcher's light/dark mode). */
export interface WidgetColors {
  readonly bg: HexColor;
  readonly surfaceAlt: HexColor;
  readonly border: HexColor;
  readonly text: HexColor;
  readonly textMuted: HexColor;
  readonly primary: HexColor;
  readonly onPrimary: HexColor;
  readonly income: HexColor;
  readonly incomeSoft: HexColor;
  readonly expense: HexColor;
  readonly expenseSoft: HexColor;
  readonly transfer: HexColor;
  readonly transferSoft: HexColor;
}

function hex(c: string): HexColor {
  return c as HexColor;
}

function widgetColorsOf(p: FernColors): WidgetColors {
  return {
    bg: hex(p.surface),
    surfaceAlt: hex(p.surfaceAlt),
    border: hex(p.border),
    text: hex(p.text),
    textMuted: hex(p.textMuted),
    primary: hex(p.primary),
    onPrimary: hex(p.onPrimary),
    income: hex(p.income),
    incomeSoft: hex(p.incomeSoft),
    expense: hex(p.expense),
    expenseSoft: hex(p.expenseSoft),
    transfer: hex(p.transfer),
    transferSoft: hex(p.transferSoft),
  };
}

export const widgetColors = {
  light: widgetColorsOf(palettes.light),
  dark: widgetColorsOf(palettes.dark),
} as const;

/**
 * Manrope files registered for widgets in app.json (`react-native-android-widget.fonts`, assets/fonts/*.ttf);
 * a widget `fontFamily` is the font file's base name.
 */
export const widgetFont = {
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
} as const;

/** Card radius / padding shared by all widgets. */
export const widgetShape = {
  radius: 24,
  padding: 10,
} as const;

function strokeIcon(paths: string, color: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" ` +
    `stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
  );
}

/** Stroke icons (lucide geometry, ISC) for the transaction types. */
export const widgetIcons = {
  /** money in: arrow-down-left */
  income: (color: string) => strokeIcon('<path d="M17 7 7 17"/><path d="M17 17H7V7"/>', color),
  /** money out: arrow-up-right */
  expense: (color: string) => strokeIcon('<path d="M7 7h10v10"/><path d="M7 17 17 7"/>', color),
  /** arrow-left-right */
  transfer: (color: string) =>
    strokeIcon('<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>', color),
  /** lock */
  lock: (color: string) =>
    strokeIcon('<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', color),
} as const;
