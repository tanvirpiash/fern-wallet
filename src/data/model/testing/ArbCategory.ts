import * as fc from 'fast-check';
import * as Option from 'effect/Option';
import { Category, CategoryId } from '../Category';
import { colorInt, getOrElseArb, iconAsset, maybe, notBlankTrimmedString } from './ArbUtils';

export function category({
  categoryId: categoryIdOpt = Option.none(),
}: {
  categoryId?: Option.Option<CategoryId>;
} = {}): fc.Arbitrary<Category> {
  return fc
    .record({
      id: getOrElseArb(categoryIdOpt, () => categoryId()),
      name: notBlankTrimmedString(),
      color: colorInt(),
      icon: maybe(iconAsset()),
      // NOTE(port): Kotest `Arb.double().removeEdgecases()` (no NaN/±Infinity/-0.0 edge cases, finite samples) →
      // unbiased finite `fc.double`.
      orderNum: fc.noBias(fc.double({ noNaN: true, noDefaultInfinity: true })),
    })
    .map((it) => Category(it));
}

export function categoryId(): fc.Arbitrary<CategoryId> {
  return fc.uuid({ version: 4 }).map(CategoryId);
}
