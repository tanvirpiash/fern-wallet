/** `@expo/ui/jetpack-compose/modifiers` for unit tests (aliased in vitest.config.mts): modifiers as plain records. */
const modifier =
  (type: string, ...names: string[]) =>
  (...args: unknown[]) =>
    Object.fromEntries([['$type', type], ...names.map((name, i) => [name, args[i]])]) as Record<string, unknown>;

export const size = modifier('size', 'width', 'height');
export const width = modifier('width', 'value');
export const height = modifier('height', 'value');
export const padding = modifier('padding', 'start', 'top', 'end', 'bottom');
export const paddingAll = modifier('paddingAll', 'all');
export const fillMaxWidth = modifier('fillMaxWidth', 'fraction');
export const defaultMinSize = modifier('defaultMinSize', 'options');
export const semantics = modifier('semantics', 'params');
export const clickable = modifier('clickable', 'handler', 'options');
export const combinedClickable = modifier('combinedClickable', 'handler', 'options');
export const background = modifier('background', 'color', 'options');
export const clip = modifier('clip', 'shape');
export const Shapes = { Circle: { type: 'circle' } };
