/** `@expo/ui/jetpack-compose/modifiers` for unit tests (aliased in vitest.config.mts): modifiers as plain records. */
export const size = (width: number, height: number) => ({ $type: 'size', width, height });
export const padding = (start: number, top: number, end: number, bottom: number) => ({
  $type: 'padding',
  start,
  top,
  end,
  bottom,
});
export const paddingAll = (all: number) => ({ $type: 'paddingAll', all });
