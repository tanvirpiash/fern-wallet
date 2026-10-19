import * as Effect from 'effect/Effect';
import { router } from 'expo-router';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { LoanRecordType } from '@ivy/base/model/LoanRecordType';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { LaunchedEffect, mutableDoubleStateOf, mutableStateOf, type MutableState } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { LoanRecordDao } from '@ivy/data/db/dao/read/LoanRecordDao';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { TestIdlingResource } from '@ivy/frp/test/TestIdlingResource';
import type { Instant, LocalDateTime } from '@ivy/java/time';
import { persistentListOf, toImmutableList, type ImmutableList } from '@ivy/kotlin/collections';
import { error, nn, Unit } from '@ivy/kotlin/Kotlin';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { Loan } from '@ivy/legacy/datamodel/Loan';
import type { LoanRecord } from '@ivy/legacy/datamodel/LoanRecord';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/LoanRecordExt';
import { toLegacy } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { computationThread, ioThread } from '@ivy/legacy/utils/MVVMExt';
import { DisplayLoanRecord } from '@ivy/loans/loan/data/DisplayLoanRecord';
import type { LoanDetailsScreen } from '@ivy/navigation/Screens';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { DateTimePicker } from '@ivy/ui/time/impl/DateTimePicker';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { LoanByIdAct } from '@ivy/wallet/domain/action/loan/LoanByIdAct';
import { LoanCreator } from '@ivy/wallet/domain/deprecated/logic/LoanCreator';
import { LoanRecordCreator } from '@ivy/wallet/domain/deprecated/logic/LoanRecordCreator';
import { LoanTransactionsLogic } from '@ivy/wallet/domain/deprecated/logic/loantrasactions/LoanTransactionsLogic';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateLoanRecordData } from '@ivy/wallet/domain/deprecated/logic/model/CreateLoanRecordData';
import type { EditLoanRecordData } from '@ivy/wallet/domain/deprecated/logic/model/EditLoanRecordData';
import { LoanModalData } from '@ivy/wallet/ui/theme/modal/LoanModal';
import { LoanRecordModalData } from '@ivy/wallet/ui/theme/modal/LoanRecordModal';
import { isDeleteLoanModalEvent } from './events/DeleteLoanModalEvent';
import type { LoanDetailsScreenEvent } from './events/LoanDetailsScreenEvent';
import { isLoanModalEvent } from './events/LoanModalEvent';
import { isLoanRecordModalEvent } from './events/LoanRecordModalEvent';
import { LoanDetailsScreenState } from './LoanDetailsScreenState';

// @Stable
// @HiltViewModel
export class LoanDetailsViewModel extends ComposeViewModel<LoanDetailsScreenState, LoanDetailsScreenEvent> {
  // NOTE(port): Expo Router (user decision 2026-10-19): the Kotlin `nav: Navigation` dependency is gone; navigation
  // goes through `router`.
  static readonly make = viewModelFactory(
    () =>
      [
        LoanRecordDao,
        LoanCreator,
        LoanRecordCreator,
        SettingsDao,
        TransactionRepository,
        TransactionMapper,
        AccountCreator,
        LoanTransactionsLogic,
        AccountsAct,
        LoanByIdAct,
        TimeConverter,
        TimeProvider,
        DateTimePicker,
      ] as const,
    (
      loanRecordDao,
      loanCreator,
      loanRecordCreator,
      settingsDao,
      transactionRepository,
      transactionMapper,
      accountCreator,
      loanTransactionsLogic,
      accountsAct,
      loanByIdAct,
      timeConverter,
      timeProvider,
      dateTimePicker,
    ) =>
      new LoanDetailsViewModel(
        loanRecordDao,
        loanCreator,
        loanRecordCreator,
        settingsDao,
        transactionRepository,
        transactionMapper,
        accountCreator,
        loanTransactionsLogic,
        accountsAct,
        loanByIdAct,
        timeConverter,
        timeProvider,
        dateTimePicker,
      ),
  );
  static readonly deps = viewModelDeps(() => [
    LoanRecordDao,
    LoanCreator,
    LoanRecordCreator,
    SettingsDao,
    TransactionRepository,
    TransactionMapper,
    AccountCreator,
    LoanTransactionsLogic,
    AccountsAct,
    LoanByIdAct,
    TimeConverter,
    TimeProvider,
    DateTimePicker,
  ]);

  private readonly baseCurrency = mutableStateOf('');
  private readonly loan = mutableStateOf<Loan | null>(null);
  private readonly displayLoanRecords = mutableStateOf<ImmutableList<DisplayLoanRecord>>(persistentListOf());
  private readonly loanTotalAmount = mutableDoubleStateOf(0.0);
  private readonly amountPaid = mutableDoubleStateOf(0.0);
  private readonly accounts = mutableStateOf<ImmutableList<Account>>(persistentListOf());
  private readonly loanInterestAmountPaid = mutableDoubleStateOf(0.0);
  private readonly selectedLoanAccount = mutableStateOf<Account | null>(null);
  private associatedTransaction: Transaction | null = null;
  private readonly createLoanTransaction = mutableStateOf(false);
  private defaultCurrencyCode = '';
  private readonly loanModalData = mutableStateOf<LoanModalData | null>(null);
  private readonly loanRecordModalData = mutableStateOf<LoanRecordModalData | null>(null);
  private readonly waitModalVisible = mutableStateOf(false);
  private readonly isDeleteModalVisible = mutableStateOf(false);
  // NOTE(port): initialized in the constructor (it reads the injected `timeProvider`).
  private dateTime: MutableState<Instant>;

  // NOTE(port): `lateinit var screen: LoanDetailsScreen` -> backing field + accessors (throws when read
  // before being set, like Kotlin's UninitializedPropertyAccessException).
  private _screen: LoanDetailsScreen | null = null;

  get screen(): LoanDetailsScreen {
    return this._screen ?? error('lateinit property screen has not been initialized');
  }

  set screen(value: LoanDetailsScreen) {
    this._screen = value;
  }

  constructor(
    private readonly loanRecordDao: LoanRecordDao,
    private readonly loanCreator: LoanCreator,
    private readonly loanRecordCreator: LoanRecordCreator,
    private readonly settingsDao: SettingsDao,
    private readonly transactionRepository: TransactionRepository,
    private readonly transactionMapper: TransactionMapper,
    private readonly accountCreator: AccountCreator,
    private readonly loanTransactionsLogic: LoanTransactionsLogic,
    private readonly accountsAct: AccountsAct,
    private readonly loanByIdAct: LoanByIdAct,
    private readonly timeConverter: TimeConverter,
    private readonly timeProvider: TimeProvider,
    private readonly dateTimePicker: DateTimePicker,
  ) {
    super();
    this.dateTime = mutableStateOf<Instant>(timeProvider.utcNow());
  }

  /** @Composable */
  override uiState(): LoanDetailsScreenState {
    LaunchedEffect([Unit], () =>
      Effect.sync(() => {
        this.start();
      }),
    );

    return LoanDetailsScreenState({
      baseCurrency: this.baseCurrency.value,
      loan: this.loan.value,
      displayLoanRecords: this.displayLoanRecords.value,
      loanTotalAmount: this.loanTotalAmount.value,
      amountPaid: this.amountPaid.value,
      loanAmountPaid: this.loanInterestAmountPaid.value,
      accounts: this.accounts.value,
      selectedLoanAccount: this.selectedLoanAccount.value,
      createLoanTransaction: this.createLoanTransaction.value,
      loanModalData: this.loanModalData.value,
      loanRecordModalData: this.loanRecordModalData.value,
      waitModalVisible: this.waitModalVisible.value,
      isDeleteModalVisible: this.isDeleteModalVisible.value,
      dateTime: this.dateTime.value,
    });
  }

  override onEvent(event: LoanDetailsScreenEvent): void {
    if (isLoanRecordModalEvent(event)) this.handleLoanRecordModalEvents(event);
    else if (isLoanModalEvent(event)) this.handleLoanModalEvents(event);
    else if (isDeleteLoanModalEvent(event)) this.handleDeleteLoanModalEvents(event);
    else this.handleLoanDetailsScreenEvents(event);
  }

  private handleLoanRecordModalEvents(event: LoanDetailsScreenEvent): void {
    switch (event._tag) {
      case 'LoanRecordModalEvent.OnClickLoanRecord': {
        this.loanRecordModalData.value = LoanRecordModalData({
          loanRecord: event.displayLoanRecord.loanRecord,
          baseCurrency: event.displayLoanRecord.loanRecordCurrencyCode,
          selectedAccount: event.displayLoanRecord.account,
          createLoanRecordTransaction: event.displayLoanRecord.loanRecordTransaction,
          isLoanInterest: event.displayLoanRecord.loanRecord.interest,
          loanAccountCurrencyCode: event.displayLoanRecord.loanCurrencyCode,
        });
        break;
      }

      case 'LoanRecordModalEvent.OnCreateLoanRecord': {
        this.createLoanRecord(event.loanRecordData);
        break;
      }

      case 'LoanRecordModalEvent.OnDeleteLoanRecord': {
        this.deleteLoanRecord(event.loanRecord);
        break;
      }

      case 'LoanRecordModalEvent.OnDismissLoanRecord': {
        this.loanRecordModalData.value = null;
        this.dateTime.value = this.timeProvider.utcNow();
        break;
      }

      case 'LoanRecordModalEvent.OnEditLoanRecord': {
        this.editLoanRecord(event.loanRecordData);
        break;
      }

      case 'LoanRecordModalEvent.OnChangeDate': {
        this.handleChangeDate();
        break;
      }
      case 'LoanRecordModalEvent.OnChangeTime': {
        this.handleChangeTime();
        break;
      }
      default: {
      }
    }
  }

  private handleLoanModalEvents(event: LoanDetailsScreenEvent): void {
    switch (event._tag) {
      case 'LoanModalEvent.OnDismissLoanModal': {
        this.loanModalData.value = null;
        this.dateTime.value = this.timeProvider.utcNow();
        break;
      }

      case 'LoanModalEvent.OnEditLoanModal': {
        this.editLoan(event.loan, event.createLoanTransaction);
        break;
      }

      case 'LoanModalEvent.PerformCalculation': {
        this.waitModalVisible.value = true;
        break;
      }

      case 'LoanModalEvent.OnChangeDate': {
        this.handleLoanChangeDate();
        break;
      }

      case 'LoanModalEvent.OnChangeTime': {
        this.handleLoanChangeTime();
        break;
      }

      default: {
      }
    }
  }

  private handleDeleteLoanModalEvents(event: LoanDetailsScreenEvent): void {
    switch (event._tag) {
      case 'DeleteLoanModalEvent.OnDeleteLoan': {
        this.deleteLoan();
        this.isDeleteModalVisible.value = false;
        break;
      }

      case 'DeleteLoanModalEvent.OnDismissDeleteLoan': {
        this.isDeleteModalVisible.value = event.isDeleteModalVisible;
        break;
      }

      default: {
      }
    }
  }

  private handleLoanDetailsScreenEvents(event: LoanDetailsScreenEvent): void {
    switch (event._tag) {
      case 'LoanDetailsScreenEvent.OnAmountClick': {
        this.loanModalData.value = LoanModalData({
          loan: this.loan.value,
          baseCurrency: this.baseCurrency.value,
          autoFocusKeyboard: false,
          autoOpenAmountModal: true,
          selectedAccount: this.selectedLoanAccount.value,
          createLoanTransaction: this.createLoanTransaction.value,
        });
        break;
      }

      case 'LoanDetailsScreenEvent.OnEditLoanClick': {
        this.loanModalData.value = LoanModalData({
          loan: this.loan.value,
          baseCurrency: this.baseCurrency.value,
          autoFocusKeyboard: false,
          selectedAccount: this.selectedLoanAccount.value,
          createLoanTransaction: this.createLoanTransaction.value,
        });
        break;
      }

      case 'LoanDetailsScreenEvent.OnAddRecord': {
        this.loanRecordModalData.value = LoanRecordModalData({
          loanRecord: null,
          baseCurrency: this.baseCurrency.value,
          selectedAccount: this.selectedLoanAccount.value,
        });
        break;
      }

      case 'LoanDetailsScreenEvent.OnCreateAccount': {
        this.createAccount(event.data);
        break;
      }

      default: {
      }
    }
  }

  private start(): void {
    this.load(this.screen.loanId);
  }

  private load(loanId: UUID): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();

        this.dateTime.value = this.timeProvider.utcNow();

        const currency = yield* ioThread(() => Effect.map(this.settingsDao.findFirst(), (it) => it.currency));
        // .also { baseCurrency.value = it }
        this.baseCurrency.value = currency;
        this.defaultCurrencyCode = currency;

        this.accounts.value = yield* this.accountsAct.invoke(Unit);

        this.loan.value = yield* this.loanByIdAct.invoke(loanId);

        const loan = this.loan.value;
        if (loan != null) {
          this.selectedLoanAccount.value = this.accounts.value.find((it) => loan.accountId === it.id) ?? null;

          const acc = this.selectedLoanAccount.value;
          if (acc != null) {
            this.baseCurrency.value = acc.currency ?? this.defaultCurrencyCode;
          }
        }

        yield* computationThread(() =>
          Effect.gen({ self: this }, function* () {
            const loanRecords = yield* ioThread(() => this.loanRecordDao.findAllByLoanId(loanId));
            const records: DisplayLoanRecord[] = [];
            for (const it of loanRecords) {
              const trans = yield* ioThread(() => this.transactionRepository.findLoanRecordTransaction(it.id));

              const account = this.findAccount(this.accounts.value, it.accountId);

              records.push(
                DisplayLoanRecord({
                  loanRecord: toLegacyDomain(it),
                  account: account,
                  loanRecordTransaction: trans != null,
                  loanRecordCurrencyCode: account?.currency ?? this.defaultCurrencyCode,
                  loanCurrencyCode: this.selectedLoanAccount.value?.currency ?? this.defaultCurrencyCode,
                }),
              );
            }
            this.displayLoanRecords.value = toImmutableList(records);
          }),
        );

        yield* computationThread(() =>
          Effect.sync(() => {
            // Using a local variable to calculate the amount and then reassigning to
            // the State variable to reduce the amount of compose re-draws
            let amtPaid = 0.0;
            let loanInterestAmtPaid = 0.0;
            this.displayLoanRecords.value.forEach((it) => {
              // We do not want to calculate records that increase loan.
              if (it.loanRecord.loanRecordType === LoanRecordType.INCREASE) {
                return;
              }
              const convertedAmount = it.loanRecord.convertedAmount ?? it.loanRecord.amount;
              if (!it.loanRecord.interest) {
                amtPaid += convertedAmount;
              } else {
                loanInterestAmtPaid += convertedAmount;
              }
            });

            this.amountPaid.value = amtPaid;
            this.loanInterestAmountPaid.value = loanInterestAmtPaid;
          }),
        );

        yield* computationThread(() =>
          Effect.sync(() => {
            // Calculate total amount of loan borrowed or lent.
            // That is initial amount + each record that increased the loan.
            const totalAmount = this.displayLoanRecords.value.reduce((value, record) => {
              if (record.loanRecord.loanRecordType === LoanRecordType.INCREASE) {
                const convertedAmount = record.loanRecord.convertedAmount ?? record.loanRecord.amount;
                return value + convertedAmount;
              } else {
                return value;
              }
            }, this.loan.value?.amount ?? 0.0);
            this.loanTotalAmount.value = totalAmount;
          }),
        );

        this.associatedTransaction = yield* ioThread(() =>
          Effect.map(this.transactionRepository.findLoanTransaction(nn(this.loan.value).id), (it) =>
            it != null ? toLegacy(it, this.transactionMapper) : null,
          ),
        );

        if (this.associatedTransaction != null) {
          this.createLoanTransaction.value = true;
        } else {
          this.createLoanTransaction.value = false;
        }

        TestIdlingResource.decrement();
      }),
    );
  }

  editLoan(loan: Loan, createLoanTransaction = false): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();

        const it = this.loan.value;
        if (it != null) {
          yield* this.loanTransactionsLogic.Loan.recalculateLoanRecords(
            it.accountId, // oldLoanAccountId
            loan.accountId, // newLoanAccountId
            loan.id, // loanId
          );
        }

        yield* this.loanTransactionsLogic.Loan.editAssociatedLoanTransaction(
          loan,
          createLoanTransaction,
          this.associatedTransaction, // transaction
        );

        yield* this.loanCreator.edit(loan, (it) =>
          Effect.sync(() => {
            this.load(it.id);
          }),
        );

        TestIdlingResource.decrement();
      }),
    );
  }

  private deleteLoan(): void {
    const loan = this.loan.value;
    if (loan == null) return;

    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();

        yield* this.loanTransactionsLogic.Loan.deleteAssociatedLoanTransactions(loan.id);

        yield* this.loanCreator.delete(loan, () =>
          Effect.sync(() => {
            // close screen
            router.back();
          }),
        );

        TestIdlingResource.decrement();
      }),
    );
  }

  private createLoanRecord(data: CreateLoanRecordData): void {
    if (this.loan.value == null) return;
    const loanId = this.loan.value?.id ?? null;
    if (loanId == null) return;
    const localLoan = nn(this.loan.value);

    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();

        const modifiedData: CreateLoanRecordData = {
          ...data,
          convertedAmount: yield* this.loanTransactionsLogic.LoanRecord.calculateConvertedAmount(
            data, // data
            localLoan.accountId, // loanAccountId
          ),
        };

        const loanRecordUUID = yield* this.loanRecordCreator.create(loanId, modifiedData, () =>
          Effect.sync(() => {
            this.load(loanId);
          }),
        );

        if (loanRecordUUID != null) {
          yield* this.loanTransactionsLogic.LoanRecord.createAssociatedLoanRecordTransaction(
            localLoan, // loan
            loanRecordUUID, // loanRecordId
            modifiedData, // data
          );
        }

        TestIdlingResource.decrement();
      }),
    );
  }

  private editLoanRecord(editLoanRecordData: EditLoanRecordData): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        const loanRecord = editLoanRecordData.newLoanRecord;
        TestIdlingResource.increment();

        // NOTE(port): like Kotlin, `return@launch` here skips `TestIdlingResource.decrement()`.
        const localLoan: Loan | null = this.loan.value;
        if (localLoan == null) return;

        const convertedAmount = yield* this.loanTransactionsLogic.LoanRecord.calculateConvertedAmount(
          localLoan.accountId, // loanAccountId
          editLoanRecordData.newLoanRecord, // newLoanRecord
          editLoanRecordData.originalLoanRecord, // oldLoanRecord
          editLoanRecordData.reCalculateLoanAmount, // reCalculateLoanAmount
        );

        const modifiedLoanRecord: LoanRecord = {
          ...editLoanRecordData.newLoanRecord,
          convertedAmount: convertedAmount,
        };

        yield* this.loanTransactionsLogic.LoanRecord.editAssociatedLoanRecordTransaction(
          localLoan, // loan
          loanRecord, // loanRecord
          editLoanRecordData.createLoanRecordTransaction, // createLoanRecordTransaction
        );

        yield* this.loanRecordCreator.edit(modifiedLoanRecord, (it) =>
          Effect.sync(() => {
            this.load(it.loanId);
          }),
        );

        TestIdlingResource.decrement();
      }),
    );
  }

  private deleteLoanRecord(loanRecord: LoanRecord): void {
    const loanId = this.loan.value?.id ?? null;
    if (loanId == null) return;

    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        TestIdlingResource.increment();

        yield* this.loanRecordCreator.delete(loanRecord, () =>
          Effect.sync(() => {
            this.load(loanId);
          }),
        );

        yield* this.loanTransactionsLogic.LoanRecord.deleteAssociatedLoanRecordTransaction(loanRecord.id);

        TestIdlingResource.decrement();
      }),
    );
  }

  private handleChangeDate(): void {
    const recordDateTime = this.loanRecordModalData.value?.loanRecord?.dateTime ?? null;
    this.dateTimePicker.pickDate(
      (recordDateTime != null ? this.timeConverter.toUTC(this.timeConverter.toLocalDateTime(recordDateTime)) : null) ??
        this.timeProvider.utcNow(),
      (localDate) => {
        const dt = this.loanRecordModalData.value?.loanRecord?.dateTime ?? null;
        const localTime = (dt != null ? this.timeConverter.toLocalTime(dt) : null) ?? this.timeProvider.localTimeNow();

        this.updateDateTime(localDate.atTime(localTime));
      },
    );
  }

  private handleChangeTime(): void {
    const recordDateTime = this.loanRecordModalData.value?.loanRecord?.dateTime ?? null;
    this.dateTimePicker.pickTime(
      (recordDateTime != null ? this.timeConverter.toLocalTime(recordDateTime) : null) ??
        this.timeProvider.localTimeNow(),
      (localTime) => {
        const dt = this.loanRecordModalData.value?.loanRecord?.dateTime ?? null;
        const localDate = (dt != null ? this.timeConverter.toLocalDate(dt) : null) ?? this.timeProvider.localDateNow();

        this.updateDateTime(localDate.atTime(localTime));
      },
    );
  }

  private updateDateTime(newDateTime: LocalDateTime): void {
    const newDateTimeUtc = this.timeConverter.toUTC(newDateTime);
    const currentData = this.loanRecordModalData.value;
    if (currentData != null) {
      this.loanRecordModalData.value = {
        ...currentData,
        loanRecord:
          currentData.loanRecord != null
            ? {
                ...currentData.loanRecord,
                dateTime: newDateTimeUtc,
              }
            : null,
      };
      this.dateTime.value = newDateTimeUtc;
    }
  }

  private handleLoanChangeDate(): void {
    const loanDateTime = this.loanModalData.value?.loan?.dateTime ?? null;
    this.dateTimePicker.pickDate(
      (loanDateTime != null ? this.timeConverter.toUTC(loanDateTime) : null) ?? this.timeProvider.utcNow(),
      (localDate) => {
        const dt = this.loanModalData.value?.loan?.dateTime ?? null;
        // `LocalDateTime.toLocalTime()` (java.time member, not the TimeConverter extension)
        const localTime = (dt != null ? dt.toLocalTime() : null) ?? this.timeProvider.localTimeNow();

        this.updateLoanDateTime(localDate.atTime(localTime));
      },
    );
  }

  private handleLoanChangeTime(): void {
    const loanDateTime = this.loanModalData.value?.loan?.dateTime ?? null;
    this.dateTimePicker.pickTime(
      (loanDateTime != null ? loanDateTime.toLocalTime() : null) ?? this.timeProvider.localTimeNow(),
      (localTime) => {
        const dt = this.loanModalData.value?.loan?.dateTime ?? null;
        // `LocalDateTime.toLocalDate()` (java.time member, not the TimeConverter extension)
        const localDate = (dt != null ? dt.toLocalDate() : null) ?? this.timeProvider.localDateNow();

        this.updateLoanDateTime(localDate.atTime(localTime));
      },
    );
  }

  private updateLoanDateTime(newDateTime: LocalDateTime): void {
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

  onLoanTransactionChecked(boolean: boolean): void {
    this.createLoanTransaction.value = boolean;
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

  private findAccount(accounts: readonly Account[], accountId: UUID | null): Account | null {
    return accountId != null ? (accounts.find((acc) => acc.id === accountId) ?? null) : null;
  }
}
