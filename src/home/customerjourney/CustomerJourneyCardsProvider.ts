import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { PlannedPaymentRuleDao } from '@ivy/data/db/dao/read/PlannedPaymentRuleDao';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { Gradient, Green, GreenLight, Ivy, Orange, Red } from '@ivy/design/l0_system/Colors';
import { injectable } from '@ivy/di/Hilt';
import { LocalDate } from '@ivy/java/time';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { MainTab } from '@ivy/legacy/data/model/MainTab';
import type { Navigation } from '@ivy/navigation/Navigation';
import { EditPlannedScreen, PieChartStatisticScreen, PollScreen } from '@ivy/navigation/Screens';
import { PollRepository } from '@ivy/poll/data/PollRepository';
import { PollId } from '@ivy/poll/data/model/PollModel';
import { R } from '@ivy/R';
import { AddTransactionWidgetCompact } from '@ivy/widget/transaction/AddTransactionWidgetCompact';
import { CustomerJourneyCardModel, CustomerJourneyDeps } from './CustomerJourneyCardModel';

/** @deprecated Legacy code */
export class CustomerJourneyCardsProvider {
  static readonly Tag = Context.Service<CustomerJourneyCardsProvider>(
    'com.ivy.home.customerjourney.CustomerJourneyCardsProvider',
  );
  static readonly layer: Layer.Layer<CustomerJourneyCardsProvider> = injectable(
    CustomerJourneyCardsProvider.Tag,
    () => [TransactionRepository, PlannedPaymentRuleDao, SharedPrefs, IvyWalletCtx, PollRepository, TimeProvider] as const,
    (transactionRepository, plannedPaymentRuleDao, sharedPrefs, ivyContext, pollRepository, timeProvider) =>
      new CustomerJourneyCardsProvider(
        transactionRepository,
        plannedPaymentRuleDao,
        sharedPrefs,
        ivyContext,
        pollRepository,
        timeProvider,
      ),
  );

  constructor(
    private readonly transactionRepository: TransactionRepository,
    private readonly plannedPaymentRuleDao: PlannedPaymentRuleDao,
    private readonly sharedPrefs: SharedPrefs,
    private readonly ivyContext: IvyWalletCtx,
    private readonly pollRepository: PollRepository,
    private readonly timeProvider: TimeProvider,
  ) {}

  loadCards(): Effect.Effect<readonly CustomerJourneyCardModel[]> {
    return Effect.gen({ self: this }, function* () {
      const trnCount = (yield* this.transactionRepository.countHappenedTransactions()).value;
      const plannedPaymentsCount = yield* this.plannedPaymentRuleDao.countPlannedPayments();
      const deps = CustomerJourneyDeps({
        pollRepository: this.pollRepository,
        timeProvider: this.timeProvider,
      });

      // `ACTIVE_CARDS.filter { it.condition(…) && !isCardDismissed(it) }` (sequential, like Kotlin)
      return yield* Effect.filter(CustomerJourneyCardsProvider.ACTIVE_CARDS, (it) =>
        Effect.gen({ self: this }, function* () {
          return (
            (yield* it.condition(trnCount, plannedPaymentsCount, this.ivyContext, deps)) &&
            !this.isCardDismissed(it)
          );
        }),
      );
    });
  }

  private isCardDismissed(cardData: CustomerJourneyCardModel): boolean {
    return this.sharedPrefs.getBoolean(this.sharedPrefsKey(cardData), false);
  }

  dismissCard(cardData: CustomerJourneyCardModel): void {
    this.sharedPrefs.putBoolean(this.sharedPrefsKey(cardData), true);
  }

  private sharedPrefsKey(cardData: CustomerJourneyCardModel): string {
    return `${cardData.id}${SharedPrefs._CARD_DISMISSED}`;
  }

  // companion object

  private static activeCards: readonly CustomerJourneyCardModel[] | null = null;

  /**
   * NOTE(port): a lazily initialized static (the JVM initializes the companion on first access), so the
   * `stringRes(…)` lookups don't run at module load.
   */
  static get ACTIVE_CARDS(): readonly CustomerJourneyCardModel[] {
    if (CustomerJourneyCardsProvider.activeCards == null) {
      CustomerJourneyCardsProvider.activeCards = [
        CustomerJourneyCardsProvider.adjustBalanceCard(),
        CustomerJourneyCardsProvider.addPlannedPaymentCard(),
        CustomerJourneyCardsProvider.didYouKnow_pinAddTransactionWidgetCard(),
        CustomerJourneyCardsProvider.didYouKnow_expensesPieChart(),
        CustomerJourneyCardsProvider.voteCard(),
      ];
    }
    return CustomerJourneyCardsProvider.activeCards;
  }

  static adjustBalanceCard(): CustomerJourneyCardModel {
    return CustomerJourneyCardModel({
      id: 'adjust_balance',
      condition: (trnCount, _plannedPaymentsCount, _ivyContext, _deps) => Effect.succeed(trnCount === 0),
      title: stringRes(R.string.adjust_initial_balance),
      description: stringRes(R.string.adjust_initial_balance_description),
      cta: stringRes(R.string.to_accounts),
      ctaIcon: R.drawable.ic_custom_account_s,
      background: Gradient.solid(Ivy),
      hasDismiss: false,
      onAction: (_nav, ivyContext, _rootScreen) => {
        ivyContext.selectMainTab(MainTab.ACCOUNTS);
      },
    });
  }

  static addPlannedPaymentCard(): CustomerJourneyCardModel {
    return CustomerJourneyCardModel({
      id: 'add_planned_payment',
      condition: (trnCount, plannedPaymentCount, _ivyContext, _deps) =>
        Effect.succeed(trnCount >= 1 && plannedPaymentCount === 0),
      title: stringRes(R.string.create_first_planned_payment),
      description: stringRes(R.string.create_first_planned_payment_description),
      cta: stringRes(R.string.add_planned_payment),
      ctaIcon: R.drawable.ic_planned_payments,
      background: Gradient.solid(Orange),
      hasDismiss: true,
      onAction: (navigation, _ivyContext, _rootScreen) => {
        navigation.navigateTo(
          EditPlannedScreen({
            type: TransactionType.EXPENSE,
            plannedPaymentRuleId: null,
          }),
        );
      },
    });
  }

  static didYouKnow_pinAddTransactionWidgetCard(): CustomerJourneyCardModel {
    return CustomerJourneyCardModel({
      id: 'add_transaction_widget',
      condition: (trnCount, _plannedPaymentsCount, _ivyContext, _deps) => Effect.succeed(trnCount >= 3),
      title: stringRes(R.string.did_you_know),
      description: stringRes(R.string.widget_description),
      cta: stringRes(R.string.add_widget),
      ctaIcon: R.drawable.ic_custom_atom_s,
      background: Gradient.solid(GreenLight),
      hasDismiss: true,
      onAction: (_nav, _ivyContext, ivyActivity) => {
        // `ivyActivity.pinWidget(AddTransactionWidgetCompact::class.java)`
        ivyActivity.pinWidget(AddTransactionWidgetCompact);
      },
    });
  }

  static didYouKnow_expensesPieChart(): CustomerJourneyCardModel {
    return CustomerJourneyCardModel({
      id: 'expenses_pie_chart',
      condition: (trnCount, _plannedPaymentsCount, _ivyContext, _deps) => Effect.succeed(trnCount >= 7),
      title: stringRes(R.string.did_you_know),
      description: stringRes(R.string.you_can_see_a_piechart),
      cta: stringRes(R.string.expenses_piechart),
      ctaIcon: R.drawable.ic_custom_bills_s,
      background: Gradient.solid(Red),
      hasDismiss: true,
      onAction: (navigation, _ivyContext, _rootScreen) => {
        navigation.navigateTo(PieChartStatisticScreen({ type: TransactionType.EXPENSE }));
      },
    });
  }

  static rateUsCard(): CustomerJourneyCardModel {
    return CustomerJourneyCardModel({
      id: 'rate_us',
      condition: (trnCount, _plannedPaymentsCount, _ivyContext, _deps) => Effect.succeed(trnCount >= 10),
      title: stringRes(R.string.review_ivy_wallet),
      description: stringRes(R.string.review_ivy_wallet_description),
      cta: stringRes(R.string.rate_us_on_google_play),
      ctaIcon: R.drawable.ic_custom_star_s,
      background: Gradient.solid(Green),
      hasDismiss: true,
      onAction: (_nav, _ivyContext, ivyActivity) => {
        ivyActivity.reviewIvyWallet(/* dismissReviewCard = */ true);
      },
    });
  }

  // @Suppress("MaxLineLength", "NoImplicitFunctionReturnType")
  private static voteCard(): CustomerJourneyCardModel {
    return CustomerJourneyCardModel({
      id: 'vote_card',
      // to users that haven't voted
      condition: (trnCount, _plannedPaymentsCount, _ivyContext, deps) =>
        Effect.gen(function* () {
          const expiry = LocalDate.of(2025, 7, 28);
          return (
            trnCount > 3 &&
            // set expiration
            deps.timeProvider.localDateNow().isBefore(expiry) &&
            !(yield* deps.pollRepository.hasVoted(PollId.PaidIvy))
          );
        }),
      title: 'How much are you willing to pay for Ivy Wallet?',
      description:
        "Google Play requires us to update Ivy Wallet to target API level 35 (Android 15). We'd like to know if you will be interested to pay on a subscription basis so we can maintain the app.",
      cta: 'Vote',
      ctaIcon: R.drawable.ic_telegram_24dp,
      hasDismiss: false,
      background: Gradient.solid(Ivy),
      // navigate to PollScreen
      onAction: (navigation: Navigation, _ivyContext, _rootScreen) => {
        navigation.navigateTo(PollScreen);
      },
    });
  }
}
