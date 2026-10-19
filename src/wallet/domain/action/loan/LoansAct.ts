import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { LoanDao } from '@ivy/data/db/dao/read/LoanDao';
import type { LoanEntity } from '@ivy/data/db/entity/LoanEntity';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { thenMap } from '@ivy/frp/action/CompositionMap';
import { then } from '@ivy/frp/Composition';
import { type ImmutableList, toImmutableList } from '@ivy/kotlin/collections';
import type { Loan } from '@ivy/legacy/datamodel/Loan';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/LoanExt';

export class LoansAct extends FPAction<void, ImmutableList<Loan>> {
  static readonly Tag = Context.Service<LoansAct>('com.ivy.wallet.domain.action.loan.LoansAct');
  static readonly layer: Layer.Layer<LoansAct> = injectable(
    LoansAct.Tag,
    () => [LoanDao] as const,
    (loanDao) => new LoansAct(loanDao),
  );

  constructor(
    private readonly loanDao: LoanDao,
  ) {
    super();
  }

  protected override compose(_input: void): () => Effect.Effect<ImmutableList<Loan>> {
    return then(
      thenMap(
        () =>
          Effect.gen({ self: this }, function* () {
            return yield* this.loanDao.findAll();
          }),
        (it: LoanEntity) => toLegacyDomain(it),
      ),
      (it: readonly Loan[]) => toImmutableList(it),
    );
  }
}
