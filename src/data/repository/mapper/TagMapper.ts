import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { AndroidColor } from '@ivy/compose/ui/graphics';
import { Instant } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';
import { TagAssociationEntity } from '../../db/entity/TagAssociationEntity';
import { TagEntity } from '../../db/entity/TagEntity';
import { Tag, TagAssociation, TagId } from '../../model/Tag';
import { AssociationId } from '../../model/primitive/AssociationId';
import { ColorInt } from '../../model/primitive/ColorInt';
import { IconAsset } from '../../model/primitive/IconAsset';
import { NotBlankTrimmedString } from '../../model/primitive/NotBlankTrimmedString';

export class TagMapper {
  static readonly Tag = Context.Service<TagMapper>('com.ivy.data.repository.mapper.TagMapper');
  static readonly layer: Layer.Layer<TagMapper> = injectable(
    TagMapper.Tag,
    () => [] as const,
    () => new TagMapper(),
  );

  static createNewTagId(): TagId {
    return TagId(UUID.randomUUID());
  }

  /**
   * `fun TagEntity.toDomain(): Either<String, Tag>`
   * `fun TagAssociationEntity.toDomain(): TagAssociation`
   */
  toDomain(self: TagEntity): Result.Result<Tag, string>;
  toDomain(self: TagAssociationEntity): TagAssociation;
  toDomain(self: TagEntity | TagAssociationEntity): Result.Result<Tag, string> | TagAssociation {
    if ('associatedId' in self) {
      return TagAssociation({
        id: TagId(self.tagId),
        associatedId: AssociationId(self.associatedId),
      });
    }
    const entity = self;
    return Result.gen(function* () {
      return Tag({
        id: TagId(entity.id),
        name: yield* NotBlankTrimmedString.from(entity.name),
        description: entity.description,
        color: ColorInt(entity.color),
        icon: entity.icon != null ? Result.getOrNull(IconAsset.from(entity.icon)) : null,
        orderNum: entity.orderNum,
        creationTimestamp: entity.dateTime,
      });
    });
  }

  /**
   * `fun Tag.toEntity(): TagEntity`
   * `fun TagAssociation.toEntity(): TagAssociationEntity`
   */
  toEntity(self: Tag): TagEntity;
  toEntity(self: TagAssociation): TagAssociationEntity;
  toEntity(self: Tag | TagAssociation): TagEntity | TagAssociationEntity {
    if ('associatedId' in self) {
      return TagAssociationEntity.create({
        tagId: self.id.value,
        associatedId: self.associatedId.value,
        lastSyncedTime: Instant.EPOCH,
        isDeleted: false,
      });
    }
    return TagEntity.create({
      id: self.id.value,
      name: self.name.value,
      description: self.description,
      color: self.color.value,
      icon: self.icon?.id ?? null,
      orderNum: self.orderNum,
      dateTime: self.creationTimestamp,
      lastSyncedTime: Instant.EPOCH,
      isDeleted: false,
    });
  }

  createNewTag(tagId: TagId = TagMapper.createNewTagId(), name: NotBlankTrimmedString): Tag {
    return Tag({
      id: tagId,
      name: name,
      description: null,
      color: ColorInt(AndroidColor.TRANSPARENT),
      icon: null,
      orderNum: 0.0,
      creationTimestamp: Instant.now(),
    });
  }

  createNewTagAssociation(tagId: TagId, associationId: AssociationId): TagAssociation {
    return TagAssociation({
      id: tagId,
      associatedId: associationId,
    });
  }
}
