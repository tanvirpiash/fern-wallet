import * as Result from 'effect/Result';
import type { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { NonZeroDouble } from '@ivy/data/model/primitive/NonZeroDouble';
import { PositiveDouble } from '@ivy/data/model/primitive/PositiveDouble';

export class BalanceBuilder {
  private readonly balance = new Map<AssetCode, NonZeroDouble>();

  /**
   * Updates `balance` with deposits from income and transfers in.
   *
   * @param incomes Deposit amounts from income sources.
   * @param transfersIn Deposit amounts from transfer in sources.
   */
  processDeposits(
    incomes: ReadonlyMap<AssetCode, PositiveDouble>,
    transfersIn: ReadonlyMap<AssetCode, PositiveDouble>,
  ): void {
    this.combine(incomes, transfersIn).forEach((amount, asset) => {
      const result = NonZeroDouble.from((this.balance.get(asset)?.value ?? 0.0) + amount.value);
      if (Result.isSuccess(result)) {
        const newValue = result.success;
        this.balance.set(asset, newValue);
      }
    });
  }

  /**
   * Updates `balance` with withdrawals from expenses and transfers out.
   *
   * @param expenses Deposit amounts from expense sources.
   * @param transfersOut Deposit amounts from transfer out sources.
   */
  processWithdrawals(
    expenses: ReadonlyMap<AssetCode, PositiveDouble>,
    transfersOut: ReadonlyMap<AssetCode, PositiveDouble>,
  ): void {
    this.combine(expenses, transfersOut).forEach((amount, asset) => {
      const sub = (this.balance.get(asset)?.value ?? 0.0) - amount.value;
      const result = NonZeroDouble.from(sub);
      if (Result.isFailure(result)) {
        if (sub === 0.0) {
          this.balance.delete(asset);
        }
      }
      if (Result.isSuccess(result)) {
        const newValue = result.success;
        this.balance.set(asset, newValue);
      }
    });
  }

  /**
   * Combines two maps by summing their values. If the sum results in an error,
   * the value from the `a` map is used.
   *
   * @return A map with combined values from the two input maps.
   */
  private combine(
    a: ReadonlyMap<AssetCode, PositiveDouble>,
    b: ReadonlyMap<AssetCode, PositiveDouble>,
  ): ReadonlyMap<AssetCode, PositiveDouble> {
    const c = new Map(a);
    b.forEach((amount, asset) => {
      // Java `Map.merge(key, value) { old, new -> … }`
      const existing = c.get(asset);
      if (existing === undefined) {
        c.set(asset, amount);
      } else {
        // NOTE(port): the lambda's `b`/`c` are (old value, new value), so on error the value from the `b` map is
        // kept (not `a` as the KDoc says). Ported as is.
        const [bOld, cNew] = [existing, amount];
        c.set(
          asset,
          Result.match(PositiveDouble.from(bOld.value + cNew.value), {
            onFailure: () => cNew,
            onSuccess: (it) => it,
          }),
        );
      }
    });
    return c;
  }

  build(): ReadonlyMap<AssetCode, NonZeroDouble> {
    return this.balance;
  }
}
