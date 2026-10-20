import { UUID } from '@ivy/kotlin/UUID';

/**
 * @deprecated Legacy data model. Will be deleted
 * @Immutable
 */
export interface Account {
  readonly name: string;
  readonly color: number;
  readonly currency: string | null;
  readonly icon: string | null;
  readonly orderNum: number;
  readonly includeInBalance: boolean;

  readonly isSynced: boolean;
  readonly isDeleted: boolean;

  readonly id: UUID;
}

/** @deprecated Legacy data model. Will be deleted */
export function Account(p: Pick<Account, 'name' | 'color'> & Partial<Omit<Account, 'name' | 'color'>>): Account {
  return {
    currency: null,
    icon: null,
    orderNum: 0.0,
    includeInBalance: true,
    isSynced: false,
    isDeleted: false,
    ...p,
    id: p.id ?? UUID.randomUUID(),
  };
}
