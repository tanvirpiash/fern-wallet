/**
 * Loans screen state (Kotlin `LoanViewModel`): pending / completed loans, the owe totals, the selected tab, the
 * paid-off visibility, the reorder sheet and the "Add loan" sheet; actions to add and reorder loans and to create an
 * account from the loan sheet.
 */
import { useQuery } from '@tanstack/react-query';
import type { LocalDateTime } from '@js-joda/core';
import { useState } from 'react';
import { timeServices } from '@ivy/fern/components';
import { getDefaultFIATCurrency } from '@ivy/legacy/utils/UtilExt';
import { ACCOUNTS_TABLE } from '@ivy/features/accounts/data/accounts';
import { SETTINGS_TABLE } from '@ivy/features/settings/data/settings';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { LOANS_TABLE } from '../data/loans';
import { LOAN_RECORDS_TABLE } from '../data/loanRecords';
import { createAccount } from '../logic/legacyBridge';
import { loadLoans, type DisplayLoan } from '../logic/loanList';
import { addLoan, reorderLoans, type NewLoanData } from '../logic/loanWrites';
import { LoanModalData } from '../logic/modals';
import { pickLoanDate, pickLoanTime } from './loanDateTime';

export enum LoanTab {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
}

/** Fire-and-forget like Kotlin's `viewModelScope.launch`: failures are logged. */
function launch(work: Promise<unknown>): void {
  work.catch((e: unknown) => console.error(e));
}

export function useLoansScreen() {
  const { provider } = timeServices();
  const data = useQuery({
    queryKey: ['loans'],
    meta: { tables: [SETTINGS_TABLE, ACCOUNTS_TABLE, LOANS_TABLE, LOAN_RECORDS_TABLE], settings: true },
    queryFn: loadLoans,
  }).data;

  const [selectedTab, setSelectedTab] = useState(LoanTab.PENDING);
  /** If true paid off loans will be visible */
  const [paidOffLoanVisibility, setPaidOffLoanVisibility] = useState(true);
  const [reorderModalVisible, setReorderModalVisible] = useState(false);
  const [loanModalData, setLoanModalData] = useState<LoanModalData | null>(null);
  /** the date-time picked for a new loan */
  const [dateTime, setDateTime] = useState(() => provider.utcNow());

  const baseCurrency = data?.baseCurrency ?? getDefaultFIATCurrency().currencyCode;
  const selectedAccount = data?.selectedAccount ?? null;

  /** Kotlin `updateDateTime`: an edited loan gets the new date-time; the screen keeps it for a new one. */
  const updateDateTime = (newDateTime: LocalDateTime): void => {
    if (loanModalData == null) return;
    const { converter } = timeServices();
    setLoanModalData((current) =>
      current == null
        ? current
        : { ...current, loan: current.loan != null ? { ...current.loan, dateTime: newDateTime } : null },
    );
    setDateTime(converter.toUTC(newDateTime));
  };

  return {
    baseCurrency,
    accounts: data?.accounts ?? [],
    selectedAccount,
    pendingLoans: data?.pendingLoans ?? [],
    completedLoans: data?.completedLoans ?? [],
    totalOweAmount: data?.totalOweAmount ?? '',
    totalOwedAmount: data?.totalOwedAmount ?? '',
    selectedTab,
    paidOffLoanVisibility,
    reorderModalVisible,
    loanModalData,
    dateTime,

    setTab: setSelectedTab,
    togglePaidOffLoanVisibility: () => setPaidOffLoanVisibility((visible) => !visible),
    showReorderModal: setReorderModalVisible,
    reorder: (reorderedList: readonly DisplayLoan[]) => launch(reorderLoans(reorderedList.map((it) => it.loan))),
    addLoan: () => setLoanModalData(LoanModalData({ loan: null, baseCurrency, selectedAccount })),
    dismissLoanModal: () => {
      setLoanModalData(null);
      setDateTime(provider.utcNow());
    },
    createLoan: (data: NewLoanData) => launch(addLoan(data)),
    createAccount: (accountData: CreateAccountData) => launch(createAccount(accountData)),
    changeDate: () => pickLoanDate(loanModalData, updateDateTime),
    changeTime: () => pickLoanTime(loanModalData, updateDateTime),
  };
}
