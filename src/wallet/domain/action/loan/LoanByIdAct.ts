import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { LoanDao } from '@ivy/data/db/dao/read/LoanDao';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Loan } from '@ivy/legacy/datamodel/Loan';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/LoanExt';

export class LoanByIdAct extends FPAction<UUID, Loan | null> {
  static readonly Tag = Context.Service<LoanByIdAct>('com.ivy.wallet.domain.action.loan.LoanByIdAct');
  static readonly layer: Layer.Layer<LoanByIdAct> = injectable(
    LoanByIdAct.Tag,
    () => [LoanDao] as const,
    (loanDao) => new LoanByIdAct(loanDao),
  );

  constructor(
    private readonly loanDao: LoanDao,
  ) {
    super();
  }

  protected override compose(input: UUID): () => Effect.Effect<Loan | null> {
    return () =>
      Effect.gen({ self: this }, function* () {
        const entity = yield* this.loanDao.findById(input);
        return entity != null ? toLegacyDomain(entity) : null;
      });
  }
}
