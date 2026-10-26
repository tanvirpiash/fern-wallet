/**
 * Manual CSV import screen state (Kotlin `CSVViewModel`): the picked file, the column mappings with how well each
 * mapped column parses over the first rows, whether Continue is possible, the import's progress / result; picking the
 * file, mapping columns, importing and finishing (opened from onboarding: hands back to it).
 */
import { router } from 'expo-router';
import { useMemo } from 'react';
import { pickFile } from '@fern/core/files';
import { importFinished } from '@fern/features/onboarding/logic/onboardingFlow';
import type { ColumnMapping, ColumnMappings, CsvRow, MappingField, MappingStatus } from '../logic/columnMapping';
import {
  clearFile,
  continueImport,
  filePicked,
  importSucceeded,
  mapColumn,
  setMetadata,
  showMapping,
  useCsvImport,
} from '../logic/csvImportStore';
import {
  parseAccount,
  parseAccountCurrency,
  parseAmount,
  parseCategory,
  parseDateLocal,
  parseDescription,
  parseTitle,
  parseToAccount,
  parseToAccountCurrency,
  parseTransactionType,
} from '../logic/parseFields';
import { parseStatus, SAMPLE_SIZE } from '../logic/parseStatus';
import { runAction } from '@fern/core/failures';

export type MappingStatuses = Record<MappingField, MappingStatus>;

function useStatus<M>(
  sample: readonly CsvRow[] | null,
  mapping: ColumnMapping<M>,
  parse: (value: string, metadata: M) => unknown,
): MappingStatus | null {
  return useMemo(() => (sample != null ? parseStatus(sample, mapping, parse) : null), [sample, mapping, parse]);
}

/** Each mapping's status over the sample rows; null until a file is loaded. */
function useStatuses(sample: readonly CsvRow[] | null, m: ColumnMappings): MappingStatuses | null {
  const amount = useStatus(sample, m.amount, parseAmount);
  const type = useStatus(sample, m.type, parseTransactionType);
  const date = useStatus(sample, m.date, parseDateLocal);
  const account = useStatus(sample, m.account, parseAccount);
  const accountCurrency = useStatus(sample, m.accountCurrency, parseAccountCurrency);
  const toAccount = useStatus(sample, m.toAccount, parseToAccount);
  const toAccountCurrency = useStatus(sample, m.toAccountCurrency, parseToAccountCurrency);
  const toAmount = useStatus(sample, m.toAmount, parseAmount);
  const category = useStatus(sample, m.category, parseCategory);
  const title = useStatus(sample, m.title, parseTitle);
  const description = useStatus(sample, m.description, parseDescription);
  if (
    amount == null ||
    type == null ||
    date == null ||
    account == null ||
    accountCurrency == null ||
    toAccount == null ||
    toAccountCurrency == null ||
    toAmount == null ||
    category == null ||
    title == null ||
    description == null
  ) {
    return null;
  }
  return {
    amount,
    type,
    date,
    account,
    accountCurrency,
    toAccount,
    toAccountCurrency,
    toAmount,
    category,
    title,
    description,
  };
}

export function useCsvScreen(launchedFromOnboarding: boolean) {
  const { status, columns, csv, mappings } = useCsvImport();
  // the first rows after the header
  const sample = useMemo(() => (csv != null ? csv.slice(1, 1 + SAMPLE_SIZE) : null), [csv]);
  const statuses = useStatuses(sample, mappings);
  const continueEnabled =
    statuses != null &&
    statuses.account.success &&
    statuses.amount.success &&
    statuses.type.success &&
    statuses.date.success;

  return {
    status,
    columns,
    csv,
    mappings,
    statuses,
    continueEnabled,

    pickFile: (): void => {
      runAction(
        'read CSV file',
        pickFile().then((uri) => {
          if (uri != null) filePicked(uri);
        }),
      );
    },
    mapColumn,
    setMetadata,
    continueImport: (): void => void continueImport().catch((e: unknown) => console.error('[csv] import failed', e)),
    /** back from the result: to the mapping again */
    showMapping,
    finish: (): void => {
      if (launchedFromOnboarding) {
        importFinished(importSucceeded());
        router.back();
      }
      router.back();
      clearFile();
    },
  };
}
