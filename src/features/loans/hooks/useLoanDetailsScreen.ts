/**
 * Loan details screen state (Kotlin `LoanDetailsViewModel`): the loan, its records and amounts, the loan and record
 * sheets, the delete dialog and the "recalculating" overlay; actions to edit / delete the loan, add / edit / delete
 * records and create an account from a sheet.
 */
import { useScreenQuery } from '@fern/core/screenQuery';
import type { LocalDateTime } from '@js-joda/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { ACCOUNTS_TABLE } from '@fern/features/accounts/data/accounts';
import { EXCHANGE_RATES_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import { SETTINGS_TABLE } from '@fern/features/settings/data/settings';
import { TRANSACTIONS_TABLE } from '@fern/features/transactions/data/transactions';
import type { CreateAccountData } from '@fern/features/accounts/logic/accountCreator';
import { LOANS_TABLE, type Loan } from '../data/loans';
import { LOAN_RECORDS_TABLE, type LoanRecord } from '../data/loanRecords';
import { createAccount } from '@fern/features/accounts/logic/accountCreator';
import { loadLoanDetails, type DisplayLoanRecord } from '../logic/loanDetails';
import {
  addLoanRecord,
  editLoan,
  editLoanRecord,
  removeLoan,
  removeLoanRecord,
  type LoanRecordEdit,
  type NewLoanRecordData,
} from '../logic/loanWrites';
import { LoanModalData, LoanRecordModalData } from '../logic/modals';
import { pickLoanDate, pickLoanTime, pickRecordDate, pickRecordTime } from './loanDateTime';
import { nowInstant, toUTC } from '@fern/core/time/clock';
import { runAction } from '@fern/core/failures';
import { useHoldBack } from '@fern/navigation/routing';

/** Fire-and-forget like Kotlin's `viewModelScope.launch`: a failure is logged and shown. */
function launch(work: Promise<unknown>): void {
  runAction('loans', work);
}

export function useLoanDetailsScreen(loanId: string) {
  const holdBack = useHoldBack();
  const data = useScreenQuery({
    queryKey: ['loanDetails', loanId],
    meta: {
      tables: [
        SETTINGS_TABLE,
        ACCOUNTS_TABLE,
        LOANS_TABLE,
        LOAN_RECORDS_TABLE,
        TRANSACTIONS_TABLE,
        EXCHANGE_RATES_TABLE,
      ],
    },
    queryFn: () => loadLoanDetails(loanId),
  }).data;

  const [loanModalData, setLoanModalData] = useState<LoanModalData | null>(null);
  const [loanRecordModalData, setLoanRecordModalData] = useState<LoanRecordModalData | null>(null);
  const [isDeleteModalVisible, setDeleteModalVisible] = useState(false);
  // Kotlin raises `waitModalVisible` before an account-changing edit and never lowers it; the overlay went away once
  // the edited loan had been reloaded. Here it's lowered when that edit is done.
  const [waitModalVisible, setWaitModalVisible] = useState(false);
  /** the date-time picked for a new record */
  const [dateTime, setDateTime] = useState(() => nowInstant());

  const baseCurrency = data?.baseCurrency ?? '';
  const loan = data?.loan ?? null;
  const selectedLoanAccount = data?.selectedLoanAccount ?? null;
  const createLoanTransaction = data?.createLoanTransaction ?? false;

  /** Kotlin `updateLoanDateTime`: the edited loan gets the new date-time. */
  const updateLoanDateTime = (newDateTime: LocalDateTime): void => {
    if (loanModalData == null) return;
    setLoanModalData((current) =>
      current == null
        ? current
        : { ...current, loan: current.loan != null ? { ...current.loan, dateTime: newDateTime } : null },
    );
    setDateTime(toUTC(newDateTime));
  };

  /** Kotlin `updateDateTime`: an edited record gets the new date-time; the screen keeps it for a new one. */
  const updateRecordDateTime = (newDateTime: LocalDateTime): void => {
    if (loanRecordModalData == null) return;
    const newDateTimeUtc = toUTC(newDateTime);
    setLoanRecordModalData((current) =>
      current == null
        ? current
        : {
            ...current,
            loanRecord: current.loanRecord != null ? { ...current.loanRecord, dateTime: newDateTimeUtc } : null,
          },
    );
    setDateTime(newDateTimeUtc);
  };

  const loanModal = (autoOpenAmountModal: boolean): LoanModalData =>
    LoanModalData({
      loan,
      baseCurrency,
      autoFocusKeyboard: false,
      autoOpenAmountModal,
      selectedAccount: selectedLoanAccount,
      createLoanTransaction,
    });

  return {
    baseCurrency,
    loan,
    displayLoanRecords: data?.displayLoanRecords ?? [],
    loanTotalAmount: data?.loanTotalAmount ?? 0.0,
    amountPaid: data?.amountPaid ?? 0.0,
    loanAmountPaid: data?.loanAmountPaid ?? 0.0,
    /** currencies of records left out of the amounts (no exchange rate) */
    missingCurrencies: data?.missingCurrencies ?? [],
    accounts: data?.accounts ?? [],
    selectedLoanAccount,
    loanModalData,
    loanRecordModalData,
    waitModalVisible,
    isDeleteModalVisible,
    dateTime,

    // ---------------------------------------------------------------- screen
    onAmountClick: () => setLoanModalData(loanModal(true)),
    onEditLoanClick: () => setLoanModalData(loanModal(false)),
    onAddRecord: () => {
      // a new record starts now (not when the screen was opened)
      setDateTime(nowInstant());
      setLoanRecordModalData(
        LoanRecordModalData({ loanRecord: null, baseCurrency, selectedAccount: selectedLoanAccount }),
      );
    },
    createAccount: (accountData: CreateAccountData) => launch(createAccount(accountData)),

    // ---------------------------------------------------------------- loan sheet
    dismissLoanModal: () => {
      setLoanModalData(null);
      setDateTime(nowInstant());
    },
    editLoan: (editedLoan: Loan, createTransaction: boolean) =>
      launch(editLoan(loan, editedLoan, createTransaction).finally(() => setWaitModalVisible(false))),
    performCalculation: () => setWaitModalVisible(true),
    changeLoanDate: () => void pickLoanDate(loanModalData, dateTime, updateLoanDateTime),
    changeLoanTime: () => void pickLoanTime(loanModalData, dateTime, updateLoanDateTime),

    // ---------------------------------------------------------------- record sheet
    onClickLoanRecord: (record: DisplayLoanRecord) =>
      setLoanRecordModalData(
        LoanRecordModalData({
          loanRecord: record.loanRecord,
          baseCurrency: record.loanRecordCurrencyCode,
          selectedAccount: record.account,
          createLoanRecordTransaction: record.loanRecordTransaction,
          isLoanInterest: record.loanRecord.interest,
          loanAccountCurrencyCode: record.loanCurrencyCode,
        }),
      ),
    createLoanRecord: (recordData: NewLoanRecordData) => {
      if (loan != null) launch(addLoanRecord(loan, recordData));
    },
    editLoanRecord: (edit: LoanRecordEdit) => {
      if (loan != null) launch(editLoanRecord(loan, edit));
    },
    deleteLoanRecord: (record: LoanRecord) => {
      if (loan != null) launch(removeLoanRecord(record));
    },
    dismissLoanRecordModal: () => {
      setLoanRecordModalData(null);
      setDateTime(nowInstant());
    },
    changeRecordDate: () => void pickRecordDate(loanRecordModalData, dateTime, updateRecordDateTime),
    changeRecordTime: () => void pickRecordTime(loanRecordModalData, dateTime, updateRecordDateTime),

    // ---------------------------------------------------------------- delete dialog
    showDeleteModal: setDeleteModalVisible,
    deleteLoan: () => {
      if (loan != null) {
        launch(
          holdBack(removeLoan(loan)).then((deleted) => {
            if (deleted) router.back(); // close screen
          }),
        );
      }
      setDeleteModalVisible(false);
    },
  };
}
