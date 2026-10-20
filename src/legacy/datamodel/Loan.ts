import type { LoanType } from '@ivy/features/loans/data/loans';
import type { LocalDateTime } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';

/**
 * @deprecated Legacy data model. Will be deleted
 * @Immutable
 */
export interface Loan {
  readonly name: string;
  readonly amount: number;
  readonly type: LoanType;
  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;
  readonly accountId: UUID | null;
  readonly note: string | null;

  readonly isSynced: boolean;
  readonly isDeleted: boolean;
  readonly dateTime: LocalDateTime | null;

  readonly id: UUID;
}

/** @deprecated Legacy data model. Will be deleted */
export function Loan(
  p: Pick<Loan, 'name' | 'amount' | 'type'> & Partial<Omit<Loan, 'name' | 'amount' | 'type'>>,
): Loan {
  return {
    color: 0,
    icon: null,
    orderNum: 0.0,
    accountId: null,
    note: null,
    isSynced: false,
    isDeleted: false,
    dateTime: null,
    ...p,
    id: p.id ?? UUID.randomUUID(),
  };
}
