import * as Effect from 'effect/Effect';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { processByType } from '@ivy/base/model/LoanRecordType';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { LaunchedEffect, mutableStateOf, type MutableState } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { LoanRecordDao } from '@ivy/data/db/dao/read/LoanRecordDao';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { WriteLoanDao } from '@ivy/data/db/dao/write/WriteLoanDao';
import { LoanType } from '@ivy/data/model/LoanType';
import { TestIdlingResource } from '@ivy/frp/test/TestIdlingResource';
import type { Instant, LocalDateTime } from '@ivy/java/time';
import { persistentListOf, toImmutableList, type ImmutableList } from '@ivy/kotlin/collections';
import { Unit, type Pair } from '@ivy/kotlin/Kotlin';
import { UUID } from '@ivy/kotlin/UUID';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { toEntity, type Loan } from '@ivy/legacy/datamodel/Loan';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { ioThread } from '@ivy/legacy/utils/MVVMExt';
import { getDefaultFIATCurrency } from '@ivy/legacy/utils/UtilExt';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { DateTimePicker } from '@ivy/ui/time/impl/DateTimePicker';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { LoansAct } from '@ivy/wallet/domain/action/loan/LoansAct';
import { LoanCreator } from '@ivy/wallet/domain/deprecated/logic/LoanCreator';
import { LoanTransactionsLogic } from '@ivy/wallet/domain/deprecated/logic/loantrasactions/LoanTransactionsLogic';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateLoanData } from '@ivy/wallet/domain/deprecated/logic/model/CreateLoanData';
import { LoanModalData } from '@ivy/wallet/ui/theme/modal/LoanModal';
import { DisplayLoan } from './data/DisplayLoan';
import type { LoanScreenEvent } from './LoanScreenEvent';
import { LoanScreenState } from './LoanScreenState';
import { LoanTab } from './LoanTab';

// @Stable
// @HiltViewModel
export class LoanViewModel extends ComposeViewModel<LoanScreenState, LoanScreenEvent> {
  static readonly make = viewModelFactory(
    () =>
      [
        LoanRecordDao,
        SettingsDao,
        LoanCreator,
        SharedPrefs,
        AccountCreator,
        LoanTransactionsLogic,
        LoansAct,
        AccountsAct,
        WriteLoanDao,
        TimeConverter,
        TimeProvider,
        DateTimePicker,
      ] as const,
    (
      loanRecordDao,
      settingsDao,
      loanCreator,
      sharedPrefs,
      accountCreator,
      loanTransactionsLogic,
      loansAct,
      accountsAct,
      loanWriter,
      timeConverter,
      timeProvider,
      dateTimePicker,
    ) =>
      new LoanViewModel(
        loanRecordDao,
        settingsDao,
        loanCreator,
        sharedPrefs,
        accountCreator,
        loanTransactionsLogic,
        loansAct,
        accountsAct,
        loanWriter,
        timeConverter,
        timeProvider,
        dateTimePicker,
      ),
  );
  static readonly deps = viewModelDeps(() => [
    LoanRecordDao,
    SettingsDao,
    LoanCreator,
    SharedPrefs,
    AccountCreator,
    LoanTransactionsLogic,
    LoansAct,
    AccountsAct,
    WriteLoanDao,
    TimeConverter,
    TimeProvider,
    DateTimePicker,
  ]);

  private readonly baseCurrencyCode = mutableStateOf(getDefaultFIATCurrency().currencyCode);
  private readonly completedLoans = mutableStateOf<ImmutableList<DisplayLoan>>(persistentListOf());
  private readonly pendingLoans = mutableStateOf<ImmutableList<DisplayLoan>>(persistentListOf());
  private readonly accounts = mutableStateOf<ImmutableList<Account>>(persistentListOf());
  private readonly selectedAccount = mutableStateOf<Account | null>(null);
  private readonly loanModalData = mutableStateOf<LoanModalData | null>(null);
  private readonly reorderModalVisible = mutableStateOf(false);
  // NOTE(port): initialized in the constructor (it reads the injected `timeProvider`).
  private readonly dateTime: MutableState<Instant>;
  private readonly selectedTab = mutableStateOf(LoanTab.PENDING);

  /** If true paid off loans will be visible */
  private readonly paidOffLoanVisibility = mutableStateOf(true);

  /** Contains all loans including both paidOff and pending*/
  private allLoans: ImmutableList<DisplayLoan> = persistentListOf();
  private defaultCurrencyCode = '';
  private totalOweAmount = 0.0;
  private totalOwedAmount = 0.0;

  constructor(
    private readonly loanRecordDao: LoanRecordDao,
    private readonly settingsDao: SettingsDao,
    private readonly loanCreator: LoanCreator,
    private readonly sharedPrefs: SharedPrefs,
    private readonly accountCreator: AccountCreator,
    private readonly loanTransactionsLogic: LoanTransactionsLogic,
    private readonly loansAct: LoansAct,
    private readonly accountsAct: AccountsAct,
    private readonly loanWriter: WriteLoanDao,
    private readonly timeConverter: TimeConverter,
    private readonly timeProvider: TimeProvider,
    private readonly dateTimePicker: DateTimePicker,
  ) {
    super();
    this.dateTime = mutableStateOf<Instant>(timeProvider.utcNow());
  }

  /** @Composable */
  override uiState(): LoanScreenState {
    LaunchedEffect([Unit], () =>
      Effect.sync(() => {
        this.start();
      }),
    );

    return LoanScreenState({
      baseCurrency: this.getBaseCurrencyCode(),
      accounts: this.getAccounts(),
      selectedAccount: this.getSelectedAccount(),
      loanModalData: this.getLoanModalData(),
      reorderModalVisible: this.getReorderModalVisible(),
      totalOweAmount: this.getTotalOweAmount(this.totalOweAmount, this.defaultCurrencyCode),
      totalOwedAmount: this.getTotalOwedAmount(this.totalOwedAmount, this.defaultCurrencyCode),
      paidOffLoanVisibility: this.getPaidOffLoanVisibility(),
      dateTime: this.dateTime.value,
      selectedTab: this.getSelectedTab(),
      completedLoans: this.getCompletedLoans(),
      pendingLoans: this.getPendingLoans(),
    });
  }

  setTab(tab: LoanTab): void {
    this.selectedTab.value = tab;
  }

  /** @Composable */
  private getSelectedTab(): LoanTab {
    return this.selectedTab.value;
  }

  /** @Composable */
  private getCompletedLoans(): ImmutableList<DisplayLoan> {
    return this.completedLoans.value;
  }

  /** @Composable */
  private getPendingLoans(): ImmutableList<DisplayLoan> {
    return this.pendingLoans.value;
  }

  /** @Composable */
  private getReorderModalVisible(): boolean {
    return this.reorderModalVisible.value;
  }

  /** @Composable */
  private getLoanModalData(): LoanModalData | null {
    return this.loanModalData.value;
  }

  /** @Composable */
  private getBaseCurrencyCode(): string {
    return this.baseCurrencyCode.value;
  }

  /** @Composable */
  private getSelectedAccount(): Account | null {
    return this.selectedAccount.value;
  }

  /** @Composable */
  private getAccounts(): ImmutableList<Account> {
    return this.accounts.value;
  }

  /** @Composable */
  private getPaidOffLoanVisibility(): boolean {
    return this.paidOffLoanVisibility.value;
  }

  override onEvent(event: LoanScreenEvent): void {
    switch (event._tag) {
      case 'OnLoanCreate': {
        this.createLoan(event.createLoanData);
        break;
      }

      case 'OnAddLoan': {
        this.loanModalData.value = LoanModalData({
          loan: null,
          baseCurrency: this.baseCurrencyCode.value,
          selectedAccount: this.selectedAccount.value,
        });
        break;
      }

      case 'OnLoanModalDismiss': {
        this.loanModalData.value = null;
        this.dateTime.value = this.timeProvider.utcNow();
        break;
      }

      case 'OnReOrderModalShow': {
        this.reorderModalVisible.value = event.show;
        break;
      }

      case 'OnReordered': {
        this.reorder(event.reorderedList);
        break;
      }

      case 'OnCreateAccount': {
        this.createAccount(event.accountData);
        break;
      }

      case 'OnTogglePaidOffLoanVisibility': {
        this.updatePaidOffLoanVisibility();
        break;
      }

      case 'OnChangeDate': {
        this.handleChangeDate();
        break;
      }

      case 'OnChangeTime': {
        this.handleChangeTime();
        break;
      }

      case 'OnTabChanged': {
        this.setTab(event.tab);
        break;
      }
    }
  }

  private start(): void {
    // NOTE(port): `launch(Dispatchers.Default)` -> `launch` (no dispatchers in JS).
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();

        this.dateTime.value = this.timeProvider.utcNow();

        const currency = yield* ioThread(() => Effect.map(this.settingsDao.findFirst(), (it) => it.currency));
        // .also { baseCurrencyCode = it }
        this.baseCurrencyCode.value = currency;
        this.defaultCurrencyCode = currency;

        yield* this.initialiseAccounts();

        this.totalOweAmount = 0.0;
        this.totalOwedAmount = 0.0;

        this.allLoans = yield* ioThread(() =>
          Effect.gen({ self: this }, function* () {
            const loans = yield* this.loansAct.invoke(Unit);
            const displayLoans: DisplayLoan[] = [];
            for (const loan of loans) {
              const [amountPaid, loanTotalAmount] = yield* this.calculateAmountPaidAndTotalAmount(loan);
              const percentPaid = loanTotalAmount !== 0.0 ? amountPaid / loanTotalAmount : 0.0;
              const currCode = this.findCurrencyCode(this.accounts.value, loan.accountId);

              switch (loan.type) {
                case LoanType.BORROW:
                  this.totalOweAmount += loanTotalAmount - amountPaid;
                  break;
                case LoanType.LEND:
                  this.totalOwedAmount += loanTotalAmount - amountPaid;
                  break;
              }

              displayLoans.push(
                DisplayLoan({
                  loan: loan,
                  loanTotalAmount: loanTotalAmount,
                  amountPaid: amountPaid,
                  currencyCode: currCode,
                  formattedDisplayText: `${format(amountPaid, currCode)} ${currCode} / ${format(
                    loanTotalAmount,
                    currCode,
                  )} ${currCode} (${format(percentPaid * 100, 2)}%)`,
                  percentPaid: percentPaid,
                }),
              );
            }
            return toImmutableList(displayLoans);
          }),
        );
        this.loadPendingLoans();
        this.loadCompletedLoans();

        TestIdlingResource.decrement();
      }),
    );
  }

  private getTotalOwedAmount(totalOwedAmount: number, currCode: string): string {
    return totalOwedAmount !== 0.0 ? `${format(totalOwedAmount, currCode)} ${currCode}` : '';
  }

  private getTotalOweAmount(totalOweAmount: number, currCode: string): string {
    return totalOweAmount !== 0.0 ? `${format(totalOweAmount, currCode)} ${currCode}` : '';
  }

  private initialiseAccounts(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const accountsList = yield* this.accountsAct.invoke(Unit);
      this.accounts.value = accountsList;
      this.selectedAccount.value = this.defaultAccountId(accountsList);
      const it = this.selectedAccount.value;
      if (it != null) {
        this.baseCurrencyCode.value = it.currency ?? this.defaultCurrencyCode;
      }
    });
  }

  private handleChangeDate(): void {
    const loanDateTime = this.loanModalData.value?.loan?.dateTime ?? null;
    this.dateTimePicker.pickDate(
      (loanDateTime != null ? this.timeConverter.toUTC(loanDateTime) : null) ?? this.timeProvider.utcNow(),
      (localDate) => {
        const dt = this.loanModalData.value?.loan?.dateTime ?? null;
        // `LocalDateTime.toLocalTime()` (java.time member, not the TimeConverter extension)
        const localTime = (dt != null ? dt.toLocalTime() : null) ?? this.timeProvider.localTimeNow();

        this.updateDateTime(localDate.atTime(localTime));
      },
    );
  }

  private handleChangeTime(): void {
    const loanDateTime = this.loanModalData.value?.loan?.dateTime ?? null;
    this.dateTimePicker.pickTime(
      (loanDateTime != null ? loanDateTime.toLocalTime() : null) ?? this.timeProvider.localTimeNow(),
      (localTime) => {
        const dt = this.loanModalData.value?.loan?.dateTime ?? null;
        // `LocalDateTime.toLocalDate()` (java.time member, not the TimeConverter extension)
        const localDate = (dt != null ? dt.toLocalDate() : null) ?? this.timeProvider.localDateNow();

        this.updateDateTime(localDate.atTime(localTime));
      },
    );
  }

  private updateDateTime(newDateTime: LocalDateTime): void {
    const newDateTimeUtc = this.timeConverter.toUTC(newDateTime);
    const currentData = this.loanModalData.value;
    if (currentData != null) {
      this.loanModalData.value = {
        ...currentData,
        loan:
          currentData.loan != null
            ? {
                ...currentData.loan,
                dateTime: newDateTime,
              }
            : null,
      };
      this.dateTime.value = newDateTimeUtc;
    }
  }

  private createLoan(data: CreateLoanData): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();

        const uuid = yield* this.loanCreator.create(data, () =>
          Effect.sync(() => {
            this.start();
          }),
        );

        if (uuid != null) {
          yield* this.loanTransactionsLogic.Loan.createAssociatedLoanTransaction(data, uuid);
        }

        TestIdlingResource.decrement();
      }),
    );
  }

  private reorder(newOrder: readonly DisplayLoan[]): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();

        yield* ioThread(() =>
          Effect.gen({ self: this }, function* () {
            for (const [index, item] of newOrder.entries()) {
              yield* this.loanWriter.save({
                ...toEntity(item.loan),
                orderNum: index,
                isSynced: false,
              });
            }
          }),
        );
        this.start();

        TestIdlingResource.decrement();
      }),
    );
  }

  private loadCompletedLoans(): void {
    this.completedLoans.value = toImmutableList(this.allLoans.filter((loan) => loan.percentPaid >= 1.0));
  }

  private loadPendingLoans(): void {
    this.pendingLoans.value = toImmutableList(this.allLoans.filter((loan) => loan.percentPaid < 1.0));
  }

  private createAccount(data: CreateAccountData): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();

        yield* this.accountCreator.createAccount(data, () =>
          Effect.gen({ self: this }, function* () {
            this.accounts.value = yield* this.accountsAct.invoke(Unit);
          }),
        );

        TestIdlingResource.decrement();
      }),
    );
  }

  private defaultAccountId(accounts: readonly Account[]): Account | null {
    const lastSelectedIdString = this.sharedPrefs.getString(SharedPrefs.LAST_SELECTED_ACCOUNT_ID, null);
    const lastSelectedId = lastSelectedIdString != null ? UUID.fromString(lastSelectedIdString) : null;

    if (lastSelectedId != null) {
      const uuid = lastSelectedId;
      return accounts.find((it) => it.id === uuid) ?? null;
    } else {
      return accounts.length > 0 ? accounts[0] : null;
    }
  }

  private findCurrencyCode(accounts: readonly Account[], accountId: UUID | null): string {
    const currency =
      accountId != null ? (accounts.find((account) => account.id === accountId)?.currency ?? null) : null;
    return currency ?? this.defaultCurrencyCode;
  }

  /**
   *  Calculates the total amount paid and the total loan amount including any changes made to the loan.
   *  @return A Pair containing the total amount paid and the total loan amount.
   */
  private calculateAmountPaidAndTotalAmount(loan: Loan): Effect.Effect<Pair<number, number>> {
    return Effect.gen({ self: this }, function* () {
      const loanRecords = yield* ioThread(() => this.loanRecordDao.findAllByLoanId(loan.id));
      const [amountPaid, loanTotalAmount] = loanRecords.reduce<Pair<number, number>>(
        (value, loanRecord) => {
          const [currentAmountPaid, currentLoanTotalAmount] = value;
          if (loanRecord.interest) return value;
          const convertedAmount = loanRecord.convertedAmount ?? loanRecord.amount;

          return processByType<Pair<number, number>>(
            loanRecord.loanRecordType,
            () => [currentAmountPaid + convertedAmount, currentLoanTotalAmount], // decreaseAction
            () => [currentAmountPaid, currentLoanTotalAmount + convertedAmount], // increaseAction
          );
        },
        [0.0, loan.amount],
      );
      return [amountPaid, loanTotalAmount] as const;
    });
  }

  private updatePaidOffLoanVisibility(): void {
    this.paidOffLoanVisibility.value = !this.paidOffLoanVisibility.value;
  }
}
