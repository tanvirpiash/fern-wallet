import { BudgetEntity } from '@ivy/data/db/entity/BudgetEntity';
import { joinToString } from '@ivy/kotlin/collections';
import { UUID } from '@ivy/kotlin/UUID';

/**
 * @deprecated Legacy data model. Will be deleted
 * @Immutable
 */
export interface Budget {
  readonly name: string;
  readonly amount: number;

  readonly categoryIdsSerialized: string | null;
  readonly accountIdsSerialized: string | null;

  readonly isSynced: boolean;
  readonly isDeleted: boolean;

  readonly orderId: number;
  readonly id: UUID;
}

/** @deprecated Legacy data model. Will be deleted */
export function Budget(
  p: Omit<Budget, 'isSynced' | 'isDeleted' | 'id'> & Partial<Pick<Budget, 'isSynced' | 'isDeleted' | 'id'>>,
): Budget {
  return {
    isSynced: false,
    isDeleted: false,
    ...p,
    id: p.id ?? UUID.randomUUID(),
  };
}

export function toEntity(self: Budget): BudgetEntity {
  return BudgetEntity.create({
    name: self.name,
    amount: self.amount,
    categoryIdsSerialized: self.categoryIdsSerialized,
    accountIdsSerialized: self.accountIdsSerialized,
    isSynced: self.isSynced,
    isDeleted: self.isDeleted,
    orderId: self.orderId,
    id: self.id,
  });
}

// companion object
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace Budget {
  export function serialize(ids: readonly UUID[]): string {
    return joinToString(ids, ',');
  }
}

export function parseCategoryIds(self: Budget): UUID[] {
  return parseIdsString(self.categoryIdsSerialized);
}

export function parseAccountIds(self: Budget): UUID[] {
  return parseIdsString(self.accountIdsSerialized);
}

function parseIdsString(idsString: string | null): UUID[] {
  try {
    if (idsString == null) return [];

    return idsString.split(',').map((it) => UUID.fromString(it));
  } catch (e) {
    console.error(e);
    return [];
  }
}

export function validate(self: Budget): boolean {
  return self.name.length > 0 && self.amount > 0.0;
}
