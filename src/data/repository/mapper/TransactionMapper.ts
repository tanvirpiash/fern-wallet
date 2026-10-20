import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { TransactionType } from '@ivy/base/model/TransactionType';
import {
  toRepositoryForm,
  transactionRejection,
  type TransactionRejection,
} from '@ivy/features/transactions/logic/transactionRules';
import type { TransactionEntity } from '../../db/entity/TransactionEntity';
import { type Account, AccountId } from '../../model/Account';
import type { TagId } from '../../model/Tag';
import type { Transaction } from '../../model/Transaction';
import { PositiveDouble } from '../../model/primitive/PositiveDouble';
import { AccountRepository } from '../AccountRepository';
import { fromDomainTransaction, toDomainTransaction } from '../tableModels';

/** Kotlin data class `toString()` used in error messages (`"…: ${this@toDomain}"`). */
function entityToString(self: TransactionEntity): string {
  const fields = Object.entries(self).map(([k, v]) => `${k}=${v === null ? 'null' : String(v)}`);
  return `TransactionEntity(${fields.join(', ')})`;
}

/** Kotlin's `Either.Left` message for each rejection. */
function failure(reason: TransactionRejection, self: TransactionEntity): string {
  switch (reason) {
    case 'deleted':
      return 'Transaction is deleted';
    case 'noTime':
      return `Missing transaction time for entity: ${entityToString(self)}`;
    case 'noSourceAccount':
      return `No source account for transaction: ${entityToString(self)}`;
    case 'notPositiveAmount': {
      const amount = PositiveDouble.from(self.amount);
      return Result.isFailure(amount) ? amount.failure : '';
    }
    case 'noDestinationAccountId':
      return `No destination account id associated with transaction '${entityToString(self)}'`;
    case 'selfTransfer':
      return (
        "Self transfers aren't allowed. Source and destination accounts " +
        `must be different for transaction: ${entityToString(self)}`
      );
    case 'noDestinationAccount':
      return `No destination account associated with transaction '${entityToString(self)}'`;
  }
}

/**
 * NOTE(port): domain pass D2a — thin adapter for the legacy Acts/Logic: the rules live in
 * `@ivy/features/transactions/logic/transactionRules` (`transactionRejection` / `toRepositoryForm`), the domain model
 * conversion in `../tableModels`. The accounts are looked up through `accountRepository` in Kotlin's order (source
 * account once the row has a time, destination account last). Goes with D2b/D3.
 */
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
    return Effect.gen({ self: this }, function* () {
      // the first failure that doesn't depend on the accounts, in Kotlin's order
      const rejection = transactionRejection(self, () => true);
      if (rejection === 'deleted' || rejection === 'noTime') return Result.fail(failure(rejection, self));

      const source: Account | null = yield* this.accountRepository.findById(AccountId(self.accountId));
      if (source == null) return Result.fail(failure('noSourceAccount', self));
      if (rejection != null) return Result.fail(failure(rejection, self));

      let destination: Account | null = null;
      if (self.type === TransactionType.TRANSFER) {
        destination = yield* this.accountRepository.findById(AccountId(self.toAccountId!));
        if (destination == null) return Result.fail(failure('noDestinationAccount', self));
      }

      const row = toRepositoryForm(self, () => true)!;
      const currencyOf = (id: string): string =>
        id === self.accountId ? source.asset.code : (destination as Account).asset.code;
      return Result.succeed(
        toDomainTransaction(
          row,
          currencyOf,
          tags.map((it) => it.value),
        ),
      );
    });
  }

  /** `fun Transaction.toEntity(): TransactionEntity` */
  toEntity(self: Transaction): TransactionEntity {
    return fromDomainTransaction(self);
  }
}
