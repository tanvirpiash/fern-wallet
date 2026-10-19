import { valueClass } from '@ivy/kotlin/ValueClass';

export interface ColorInt {
  readonly value: number;
}

export const ColorInt = valueClass<ColorInt, number>('ColorInt', 'value');
