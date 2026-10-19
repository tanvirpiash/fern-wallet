import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import type { Instant } from '@ivy/java/time';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TransactionEntity } from '../../db/entity/TransactionEntity';
import { AccountId } from '../../model/Account';
import { CategoryId } from '../../model/Category';
import type { TagId } from '../../model/Tag';
import {
  Expense,
  getFromAccount,
  getToAccount,
  Income,
  TransactionId,
  TransactionMetadata,
  Transfer,
  type Transaction,
} from '../../model/Transaction';
import { PositiveValue } from '../../model/Value';
import { NotBlankTrimmedString } from '../../model/primitive/NotBlankTrimmedString';
import { PositiveDouble } from '../../model/primitive/PositiveDouble';
import { AccountRepository } from '../AccountRepository';

/** Kotlin data class `toString()` used in error messages (`"…: ${this@toDomain}"`). */
function entityToString(self: TransactionEntity): string {
  const fields = Object.entries(self).map(([k, v]) => `${k}=${v === null ? 'null' : String(v)}`);
  return `TransactionEntity(${fields.join(', ')})`;
}

export class TransactionMapper {
  static readonly Tag = Context.Service<TransactionMapper>('com.ivy.data.repository.mapper.TransactionMapper');
  static readonly layer: Layer.Layer<TransactionMapper> = injectable(
    TransactionMapper.Tag,
    () => [AccountRepository] as const,
    (accountRepository) => new TransactionMapper(accountRepository),
  );

  constructor(private readonly accountRepository: AccountRepository) {}

  /** `suspend fun TransactionEntity.toDomain(tags: List<TagId> = emptyList()): Either<String, Transaction>` */
  toDomain(self: TransactionEntity, tags: readonly TagId[] = []): Effect.Effect<Result.Result<Transaction, string>> {
    return Effect.result(
      Effect.gen({ self: this }, function* () {
        if (self.isDeleted) return yield* Effect.fail('Transaction is deleted');

        const metadata = TransactionMetadata({
          recurringRuleId: self.recurringRuleId,
          paidForDateTime: self.paidForDateTime,
          loanId: self.loanId,
          loanRecordId: self.loanRecordId,
        });

        const settled = self.dateTime != null;
        const time = yield* Effect.fromResult(this.mapTime(self));

        const accountId = AccountId(self.accountId);
        const sourceAccount = yield* this.accountRepository.findById(accountId);
        if (sourceAccount == null)
          return yield* Effect.fail(`No source account for transaction: ${entityToString(self)}`);
        const fromValue = PositiveValue({
          amount: yield* Effect.fromResult(PositiveDouble.from(self.amount)),
          asset: sourceAccount.asset,
        });

        const notBlankTitle = self.title != null ? Result.getOrNull(NotBlankTrimmedString.from(self.title)) : null;
        const notBlankDescription =
          self.description != null ? Result.getOrNull(NotBlankTrimmedString.from(self.description)) : null;
        const category = self.categoryId != null ? CategoryId(self.categoryId) : null;
        const transactionId = TransactionId(self.id);

        switch (self.type) {
          case TransactionType.INCOME: {
            return Income({
              id: transactionId,
              value: fromValue,
              account: accountId,
              title: notBlankTitle,
              description: notBlankDescription,
              category: category,
              time: time,
              settled: settled,
              metadata: metadata,
              tags: tags,
            }) as Transaction;
          }

          case TransactionType.EXPENSE: {
            return Expense({
              id: transactionId,
              account: accountId,
              value: fromValue,
              title: notBlankTitle,
              description: notBlankDescription,
              category: category,
              time: time,
              settled: settled,
              metadata: metadata,
              tags: tags,
            }) as Transaction;
          }

          case TransactionType.TRANSFER: {
            const toAccountId = self.toAccountId != null ? AccountId(self.toAccountId) : null;
            if (toAccountId == null) {
              return yield* Effect.fail(
                `No destination account id associated with transaction '${entityToString(self)}'`,
              );
            }
            if (!(accountId !== toAccountId)) {
              return yield* Effect.fail(
                "Self transfers aren't allowed. Source and destination accounts " +
                  `must be different for transaction: ${entityToString(self)}`,
              );
            }

            const toAccount = yield* this.accountRepository.findById(toAccountId);
            if (toAccount == null) {
              return yield* Effect.fail(`No destination account associated with transaction '${entityToString(self)}'`);
            }

            const toValue = PositiveValue({
              amount:
                (self.toAmount != null ? Result.getOrNull(PositiveDouble.from(self.toAmount)) : null) ??
                fromValue.amount,
              asset: toAccount.asset,
            });

            return Transfer({
              id: transactionId,
              title: notBlankTitle,
              description: notBlankDescription,
              category: category,
              time: time,
              settled: settled,
              metadata: metadata,
              fromAccount: accountId,
              fromValue: fromValue,
              toAccount: toAccountId,
              toValue: toValue,
              tags: tags,
            }) as Transaction;
          }
        }
      }),
    );
  }

  /** `private fun TransactionEntity.mapTime(): Either<String, Instant>` */
  private mapTime(self: TransactionEntity): Result.Result<Instant, string> {
    return Result.gen(function* () {
      const time = self.dateTime ?? self.dueDate;
      if (time == null) return yield* Result.fail(`Missing transaction time for entity: ${entityToString(self)}`);
      return time;
    });
  }

  /** `fun Transaction.toEntity(): TransactionEntity` */
  toEntity(self: Transaction): TransactionEntity {
    return TransactionEntity.create({
      accountId: getFromAccount(self).value,
      type: (() => {
        switch (self._tag) {
          case 'Expense':
            return TransactionType.EXPENSE;
          case 'Income':
            return TransactionType.INCOME;
          case 'Transfer':
            return TransactionType.TRANSFER;
        }
      })(),
      amount: (() => {
        switch (self._tag) {
          case 'Expense':
            return self.value.amount.value;
          case 'Income':
            return self.value.amount.value;
          case 'Transfer':
            return self.fromValue.amount.value;
        }
      })(),
      toAccountId: getToAccount(self)?.value ?? null,
      toAmount: self._tag === 'Transfer' ? self.toValue.amount.value : null,
      title: self.title?.value ?? null,
      description: self.description?.value ?? null,
      dateTime: self.settled ? self.time : null,
      categoryId: self.category?.value ?? null,
      dueDate: !self.settled ? self.time : null,
      paidForDateTime: self.metadata.paidForDateTime,
      recurringRuleId: self.metadata.recurringRuleId,
      attachmentUrl: null,
      loanId: self.metadata.loanId,
      loanRecordId: self.metadata.loanRecordId,
      isSynced: true,
      isDeleted: false,
      id: self.id.value,
    });
  }
}
