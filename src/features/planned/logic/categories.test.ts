import { describe, expect, it } from 'vitest';
import { category } from '../../../../test/fixtures/planned';
import { toDomainCategory } from './categories';

describe('toDomainCategory (Kotlin CategoryMapper.toDomain)', () => {
  it('maps a valid row (trimmed name, lower-case icon)', () => {
    const c = toDomainCategory(category({ name: '  Food ', icon: 'Groceries', color: 7, orderNum: 3 }));
    expect(c?.id.value).toBe('cat');
    expect(c?.name.value).toBe('Food');
    expect(c?.icon?.id).toBe('groceries');
    expect(c?.color.value).toBe(7);
    expect(c?.orderNum).toBe(3);
  });

  it('drops deleted rows and blank names', () => {
    expect(toDomainCategory(category({ isDeleted: true }))).toBeNull();
    expect(toDomainCategory(category({ name: '   ' }))).toBeNull();
  });

  it('an invalid icon becomes null', () => {
    expect(toDomainCategory(category({ icon: 'two words' }))?.icon).toBeNull();
    expect(toDomainCategory(category({ icon: ' ' }))?.icon).toBeNull();
    expect(toDomainCategory(category({ icon: null }))?.icon).toBeNull();
  });
});
