import * as Result from 'effect/Result';
import { beforeEach, describe, expect, it } from 'vitest';
import { CategoryEntity } from '@ivy/data/db/entity/CategoryEntity';
import { Category, CategoryId as CategoryIdOf } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { CategoryMapper } from '@ivy/data/repository/mapper/CategoryMapper';
import { UUID } from '@ivy/kotlin/UUID';

// companion object
const CategoryId = CategoryIdOf(UUID.randomUUID());

const ValidEntity = CategoryEntity.create({
  name: 'Home',
  color: 42,
  icon: null,
  orderNum: 1.0,
  isSynced: true,
  isDeleted: false,
  id: CategoryId.value,
});

describe('CategoryMapperTest', () => {
  let mapper: CategoryMapper;

  beforeEach(() => {
    mapper = new CategoryMapper();
  });

  it('maps domain to entity', () => {
    // given
    const category = Category({
      name: NotBlankTrimmedString.unsafe('Home'),
      color: ColorInt(42),
      icon: null,
      orderNum: 1.0,
      id: CategoryId,
    });

    // when
    const res = mapper.toEntity(category);

    // then
    expect(res).toEqual(
      CategoryEntity.create({
        name: 'Home',
        color: 42,
        icon: null,
        orderNum: 1.0,
        isSynced: true,
        isDeleted: false,
        id: CategoryId.value,
      }),
    );
  });

  it('maps entity to domain - valid entity', () => {
    // when
    const res = mapper.toDomain(ValidEntity);

    // then
    expect(Result.isSuccess(res)).toBe(true);
    expect(Result.getOrNull(res)).toEqual(
      Category({
        name: NotBlankTrimmedString.unsafe('Home'),
        color: ColorInt(42),
        icon: null,
        orderNum: 1.0,
        id: CategoryId,
      }),
    );
  });

  it('maps entity to domain - name missing', () => {
    // given
    const corruptedEntity = { ...ValidEntity, name: '' };

    // when
    const res = mapper.toDomain(corruptedEntity);

    // then
    expect(Result.isFailure(res)).toBe(true);
  });

  it('maps entity to domain - deleted categories are not valid', () => {
    // given
    const corruptedEntity = { ...ValidEntity, isDeleted: true };

    // when
    const res = mapper.toDomain(corruptedEntity);

    // then
    expect(Result.isFailure(res)).toBe(true);
  });

  it('maps entity to domain - missing icon is okay', () => {
    // given
    const missingIconEntity = { ...ValidEntity, icon: null };

    // when
    const res = mapper.toDomain(missingIconEntity);

    // then
    expect(Result.isSuccess(res)).toBe(true);
  });

  it('maps entity to domain - invalid icon is okay', () => {
    // given
    const invalidIconEntity = { ...ValidEntity, icon: 'invalid icon' };

    // when
    const result = mapper.toDomain(invalidIconEntity);

    // then
    expect(Result.isSuccess(result)).toBe(true);
  });
});
