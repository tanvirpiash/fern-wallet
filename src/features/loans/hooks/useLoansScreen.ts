/**
 * Loans screen state (Kotlin `LoanViewModel`): pending / completed loans, the owe totals, the selected tab, the
 * paid-off visibility, the reorder sheet and the "Add loan" sheet; actions to add and reorder loans and to create an
 * account from the loan sheet.
 */
import { useScreenQuery } from '@fern/core/screenQuery';
import type { LocalDateTime } from '@js-joda/core';
import { useState } from 'react';
import { ACCOUNTS_TABLE } from '@fern/features/accounts/data/accounts';
import { RATES_IN_USE_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import { SETTINGS_TABLE } from '@fern/features/settings/data/settings';
import type { CreateAccountData } from '@fern/features/accounts/logic/accountCreator';
import { LOANS_TABLE } from '../data/loans';
import { LOAN_RECORDS_TABLE } from '../data/loanRecords';
import { createAccount } from '@fern/features/accounts/logic/accountCreator';
import { loadLoans, type DisplayLoan } from '../logic/loanList';
import { addLoan, reorderLoans, type NewLoanData } from '../logic/loanWrites';
import { LoanModalData } from '../logic/modals';
import { pickLoanDate, pickLoanTime } from './loanDateTime';
import { nowInstant, toUTC } from '@fern/core/time/clock';
import { defaultFiatCurrencyCode } from '@fern/core/money/currency';
import { runAction } from '@fern/core/failures';
import { PrefKey } from '@fern/core/storage/prefs';

/** The settings this screen's query reads (`test/settingKeys.test.ts` checks the list). */
export const LOANS_SETTINGS: readonly string[] = [PrefKey.lastSelectedAccountId];

export enum LoanTab {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
}

/** Fire-and-forget like Kotlin's `viewModelScope.launch`: a failure is logged and shown. */
function launch(work: Promise<unknown>): void {
  runAction('loans', work);
}

export function useLoansScreen() {
  const query = useScreenQuery({
    queryKey: ['loans'],
    // amounts are converted to the base currency: exchange rates too
    meta: {
      tables: [SETTINGS_TABLE, ACCOUNTS_TABLE, LOANS_TABLE, LOAN_RECORDS_TABLE, RATES_IN_USE_TABLE],
      settings: LOANS_SETTINGS,
    },
    queryFn: loadLoans,
  });
  const data = query.data;

  const [selectedTab, setSelectedTab] = useState(LoanTab.PENDING);
  /** If true paid off loans will be visible */
  const [paidOffLoanVisibility, setPaidOffLoanVisibility] = useState(true);
  const [reorderModalVisible, setReorderModalVisible] = useState(false);
  const [loanModalData, setLoanModalData] = useState<LoanModalData | null>(null);
  /** the date-time picked for a new loan */
  const [dateTime, setDateTime] = useState(() => nowInstant());

  const baseCurrency = data?.baseCurrency ?? defaultFiatCurrencyCode();
  const selectedAccount = data?.selectedAccount ?? null;

  /** Kotlin `updateDateTime`: an edited loan gets the new date-time; the screen keeps it for a new one. */
  const updateDateTime = (newDateTime: LocalDateTime): void => {
    if (loanModalData == null) return;
    setLoanModalData((current) =>
      current == null
        ? current
        : { ...current, loan: current.loan != null ? { ...current.loan, dateTime: newDateTime } : null },
    );
    setDateTime(toUTC(newDateTime));
  };

  return {
    /** true until the first load finished (the list shows skeletons) */
    loading: query.isPending,
    baseCurrency,
    accounts: data?.accounts ?? [],
    selectedAccount,
    pendingLoans: data?.pendingLoans ?? [],
    completedLoans: data?.completedLoans ?? [],
    totalOweAmount: data?.totalOweAmount ?? '',
    totalOwedAmount: data?.totalOwedAmount ?? '',
    /** currencies left out of the loans' numbers / totals (no exchange rate) */
    missingCurrencies: data?.missingCurrencies ?? [],
    selectedTab,
    paidOffLoanVisibility,
    reorderModalVisible,
    loanModalData,
    dateTime,

    setTab: setSelectedTab,
    togglePaidOffLoanVisibility: () => setPaidOffLoanVisibility((visible) => !visible),
    showReorderModal: setReorderModalVisible,
    reorder: (reorderedList: readonly DisplayLoan[]) => launch(reorderLoans(reorderedList.map((it) => it.loan))),
    addLoan: () => {
      // a new loan starts now (not when the screen was opened)
      setDateTime(nowInstant());
      setLoanModalData(LoanModalData({ loan: null, baseCurrency, selectedAccount }));
    },
    dismissLoanModal: () => {
      setLoanModalData(null);
      setDateTime(nowInstant());
    },
    createLoan: (data: NewLoanData) => launch(addLoan(data)),
    createAccount: (accountData: CreateAccountData) => launch(createAccount(accountData)),
    changeDate: () => void pickLoanDate(loanModalData, dateTime, updateDateTime),
    changeTime: () => void pickLoanTime(loanModalData, dateTime, updateDateTime),
  };
}
