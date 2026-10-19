import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { LegacyTag } from '@ivy/base/legacy/LegacyTag';
import { LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { TransactionEntity } from '@ivy/data/db/entity/TransactionEntity';
import type { Tag } from '@ivy/data/model/Tag';
import type { Transaction } from '@ivy/data/model/Transaction';
import type { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { toBigDecimal } from '@ivy/java/math';
import { persistentListOf, toImmutableList, type ImmutableList } from '@ivy/kotlin/collections';
import { kEquals } from '@ivy/kotlin/equals';
import { toEntity } from '@ivy/legacy/datamodel/TransactionExt';

export function toLegacy(self: Transaction, mapper: TransactionMapper): LegacyTransaction {
  return toLegacyDomain(mapper.toEntity(self));
}

export function toDomain(self: LegacyTransaction, mapper: TransactionMapper): Effect.Effect<Transaction | null> {
  return Effect.gen(function* () {
    return Result.getOrNull(yield* mapper.toDomain(toEntity(self)));
  });
}

export function toLegacyDomain(
  self: TransactionEntity,
  tags: ImmutableList<LegacyTag> = persistentListOf(),
): LegacyTransaction {
  return LegacyTransaction({
    accountId: self.accountId,
    type: self.type,
    amount: toBigDecimal(self.amount),
    toAccountId: self.toAccountId,
    toAmount: self.toAmount != null ? toBigDecimal(self.toAmount) : toBigDecimal(self.amount),
    title: self.title,
    description: self.description,
    dateTime: self.dateTime,
    categoryId: self.categoryId,
    dueDate: self.dueDate,
    recurringRuleId: self.recurringRuleId,
    paidFor: self.paidForDateTime,
    attachmentUrl: self.attachmentUrl,
    loanId: self.loanId,
    loanRecordId: self.loanRecordId,
    id: self.id,
    tags: tags,
  });
}

export function toLegacyTag(self: Tag): LegacyTag {
  return LegacyTag({ id: self.id.value, name: self.name.value });
}

export function toImmutableLegacyTags(self: readonly Tag[]): ImmutableList<LegacyTag> {
  return toImmutableList(self.map((it) => toLegacyTag(it)));
}

export function isIdenticalWith(self: TransactionEntity, transaction: TransactionEntity | null): boolean {
  if (transaction == null) return false;

  // Set isSynced && isDeleted to false so they aren't accounted in the equals check
  return kEquals(
    {
      ...self,
      isSynced: false,
      isDeleted: false,
    },
    {
      ...transaction,
      isSynced: false,
      isDeleted: false,
    },
  );
}
