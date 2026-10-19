/** `react-native-android-widget` for unit tests (aliased in vitest.config.mts): no widgets are placed. */
import { host } from './host';

export const FlexWidget = host('FlexWidget');
export const TextWidget = host('TextWidget');
export const SvgWidget = host('SvgWidget');

export async function getWidgetInfo(_widgetName: string): Promise<{ widgetId: number }[]> {
  return [];
}
export async function requestPinWidget(_options: { widgetName: string }): Promise<boolean> {
  return false;
}
export async function requestWidgetUpdate(_props: { widgetName: string }): Promise<void> {}
export async function requestWidgetUpdateById(_props: { widgetName: string; widgetId: number }): Promise<void> {}
