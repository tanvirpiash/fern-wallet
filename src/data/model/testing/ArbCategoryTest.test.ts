import * as fc from 'fast-check';
import * as Option from 'effect/Option';
import { describe, expect, it } from 'vitest';
import { category } from './ArbCategory';
import { ModelFixtures } from './ModelFixtures';

describe('ArbCategoryTest', () => {
  it('generates arb category', () => {
    fc.assert(fc.property(category(), () => true));
  });

  it('arb category respects passed param', () => {
    const categoryId = ModelFixtures.CategoryId;

    fc.assert(
      fc.property(category({ categoryId: Option.some(categoryId) }), (category) => {
        expect(category.id).toBe(categoryId);
      }),
    );
  });
});
