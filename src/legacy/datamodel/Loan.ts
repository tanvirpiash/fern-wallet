import { LoanEntity } from '@ivy/data/db/entity/LoanEntity';
import type { LoanType } from '@ivy/data/model/LoanType';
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

export function toEntity(self: Loan): LoanEntity {
  return LoanEntity.create({
    name: self.name,
    amount: self.amount,
    type: self.type,
    color: self.color,
    icon: self.icon,
    orderNum: self.orderNum,
    accountId: self.accountId,
    note: self.note,
    isSynced: self.isSynced,
    isDeleted: self.isDeleted,
    id: self.id,
    dateTime: self.dateTime,
  });
}
