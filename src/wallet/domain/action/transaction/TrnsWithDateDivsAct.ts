import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import type { AccountEntity } from '@ivy/data/db/entity/AccountEntity';
import type { TagId } from '@ivy/data/model/Tag';
import type { Transaction as DomainTransaction } from '@ivy/data/model/Transaction';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { TagRepository } from '@ivy/data/repository/TagRepository';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import type { UUID } from '@ivy/kotlin/UUID';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/AccountExt';
import {
  LegacyTrnDateDividers,
  transactionsWithDateDividers,
} from '@ivy/legacy/domain/pure/transaction/TrnDateDividers';
import { ExchangeAct, actInput } from '../exchange/ExchangeAct';

export class TrnsWithDateDivsAct extends FPAction<TrnsWithDateDivsAct.Input, TransactionHistoryItem[]> {
  static readonly Tag = Context.Service<TrnsWithDateDivsAct>(
    'com.ivy.wallet.domain.action.transaction.TrnsWithDateDivsAct',
  );
  static readonly layer: Layer.Layer<TrnsWithDateDivsAct> = injectable(
    TrnsWithDateDivsAct.Tag,
    () => [AccountDao, ExchangeAct, TagRepository, AccountRepository] as const,
    (accountDao, exchangeAct, tagRepository, accountRepository) =>
      new TrnsWithDateDivsAct(accountDao, exchangeAct, tagRepository, accountRepository),
  );

  constructor(
    private readonly accountDao: AccountDao,
    private readonly exchangeAct: ExchangeAct,
    private readonly tagRepository: TagRepository,
    private readonly accountRepository: AccountRepository,
  ) {
    super();
  }

  protected override compose(input: TrnsWithDateDivsAct.Input): () => Effect.Effect<TransactionHistoryItem[]> {
    return () =>
      Effect.gen({ self: this }, function* () {
        return yield* transactionsWithDateDividers(
          input.transactions,
          input.baseCurrency,
          this.accountRepository,
          then(
            (id: UUID) => this.accountDao.findById(id),
            (it: AccountEntity | null) => (it != null ? toLegacyDomain(it) : null),
          ),
          then(actInput, this.exchangeAct),
          (tagIds: readonly TagId[]) => this.tagRepository.findByIds(tagIds),
        );
      });
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace TrnsWithDateDivsAct {
  export interface Input {
    readonly baseCurrency: string;
    readonly transactions: readonly DomainTransaction[];
  }

  export function Input(p: Input): Input {
    return p;
  }
}

/** @deprecated Uses legacy Transaction */
export class LegacyTrnsWithDateDivsAct extends FPAction<LegacyTrnsWithDateDivsAct.Input, TransactionHistoryItem[]> {
  static readonly Tag = Context.Service<LegacyTrnsWithDateDivsAct>(
    'com.ivy.wallet.domain.action.transaction.LegacyTrnsWithDateDivsAct',
  );
  static readonly layer: Layer.Layer<LegacyTrnsWithDateDivsAct> = injectable(
    LegacyTrnsWithDateDivsAct.Tag,
    () => [AccountDao, ExchangeAct, TimeConverter] as const,
    (accountDao, exchangeAct, timeConverter) => new LegacyTrnsWithDateDivsAct(accountDao, exchangeAct, timeConverter),
  );

  constructor(
    private readonly accountDao: AccountDao,
    private readonly exchangeAct: ExchangeAct,
    private readonly timeConverter: TimeConverter,
  ) {
    super();
  }

  protected override compose(input: LegacyTrnsWithDateDivsAct.Input): () => Effect.Effect<TransactionHistoryItem[]> {
    return () =>
      Effect.gen({ self: this }, function* () {
        return yield* LegacyTrnDateDividers.transactionsWithDateDividers(
          input.transactions,
          input.baseCurrency,
          this.timeConverter,

          then(
            (id: UUID) => this.accountDao.findById(id),
            (it: AccountEntity | null) => (it != null ? toLegacyDomain(it) : null),
          ),
          then(actInput, this.exchangeAct),
        );
      });
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace LegacyTrnsWithDateDivsAct {
  export interface Input {
    readonly baseCurrency: string;
    readonly transactions: readonly Transaction[];
  }

  export function Input(p: Input): Input {
    return p;
  }
}
