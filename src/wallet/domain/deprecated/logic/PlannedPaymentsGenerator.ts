import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { nn } from '@ivy/kotlin/Kotlin';
import { toBigDecimal } from '@ivy/java/math';
import type { Instant } from '@ivy/java/time';
import { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import type { PlannedPaymentRule } from '@ivy/legacy/datamodel/PlannedPaymentRule';
import { toDomain } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { incrementDate } from '@ivy/legacy/IntervalTypeExt';

export class PlannedPaymentsGenerator {
  static readonly Tag = Context.Service<PlannedPaymentsGenerator>('com.ivy.wallet.domain.deprecated.logic.PlannedPaymentsGenerator');
  static readonly layer: Layer.Layer<PlannedPaymentsGenerator> = injectable(
    PlannedPaymentsGenerator.Tag,
    () => [TransactionMapper, TransactionRepository] as const,
    (transactionMapper, transactionRepository) => new PlannedPaymentsGenerator(transactionMapper, transactionRepository),
  );

  constructor(
    private readonly transactionMapper: TransactionMapper,
    private readonly transactionRepository: TransactionRepository,
  ) {}

  private static readonly GENERATED_INSTANCES_LIMIT = 72;

  generate(rule: PlannedPaymentRule): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // delete all not happened transactions
      yield* this.transactionRepository.deletedByRecurringRuleIdAndNoDateTime(
        rule.id,
      );

      if (rule.oneTime) {
        yield* this.generateOneTime(rule);
      } else {
        yield* this.generateRecurring(rule);
      }
    });
  }

  private generateOneTime(rule: PlannedPaymentRule): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const trns = yield* this.transactionRepository.findAllByRecurringRuleId(rule.id);

      if (trns.length === 0) {
        yield* this.generateTransaction(rule, nn(rule.startDate));
      }
    });
  }

  /** @Suppress("MagicNumber") */
  private generateRecurring(rule: PlannedPaymentRule): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const startDate = nn(rule.startDate);
      const endDate = startDate.plusSeconds(94_608_000);

      const trns = yield* this.transactionRepository.findAllByRecurringRuleId(rule.id);
      let trnsToSkip = trns.length;

      let generatedTransactions = 0;

      let date = startDate;
      while (date.isBefore(endDate)) {
        if (generatedTransactions >= PlannedPaymentsGenerator.GENERATED_INSTANCES_LIMIT) {
          break;
        }

        if (trnsToSkip > 0) {
          // skip first N happened transactions
          trnsToSkip--;
        } else {
          // generate transaction
          yield* this.generateTransaction(
            rule,
            date,
          );
          generatedTransactions++;
        }

        const intervalN = nn(rule.intervalN);
        date = incrementDate(
          nn(rule.intervalType),
          date,
          intervalN,
        );
      }
    });
  }

  private generateTransaction(rule: PlannedPaymentRule, dueDate: Instant): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const domain = yield* toDomain(
        Transaction({
          type: rule.type,
          accountId: rule.accountId,
          recurringRuleId: rule.id,
          categoryId: rule.categoryId,
          amount: toBigDecimal(rule.amount),
          title: rule.title,
          description: rule.description,
          dueDate: dueDate,
          dateTime: null,
          toAccountId: null,
          isSynced: false,
        }),
        this.transactionMapper,
      );
      if (domain != null) {
        yield* this.transactionRepository.save(domain);
      }
    });
  }
}
