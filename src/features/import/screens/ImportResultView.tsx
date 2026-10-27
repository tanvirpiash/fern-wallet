// UI: Fresh UI (Fern). Kotlin `ImportResultUI(result, launchedFromOnboarding, isManualCsvImport, onTryAgain,
// onFinish)`: success/failure, imported % + counts, failed % + unrecognized rows, the "try manual CSV import" hint and
// button (not for the manual importer), Finish, optional Try again. New: the failed rows themselves are listed
// (Kotlin: "TODO: Implement See failed imports"); a file whose rows are all already in the wallet shows a neutral
// "Already up to date" instead of "Failure".
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { isAlreadyUpToDate, type ImportResult } from '@fern/features/backup/logic/importResult';
import {
  Button,
  Card,
  Divider,
  FText,
  GroupedRow,
  groupPosition,
  Icon,
  Icons,
  Screen,
  SectionHeader,
  TopBar,
  useFern,
} from '@fern/fern/ui';
import { Routes } from '@fern/navigation/Screens';
import { t } from '@fern/core/i18n';

const FAILED_ROWS_PREVIEW = 20;

export function ImportResultView({
  result,
  launchedFromOnboarding,
  isManualCsvImport = false,
  onBack,
  onTryAgain,
  tryAgainLabel,
  onFinish,
}: {
  result: ImportResult;
  launchedFromOnboarding: boolean;
  isManualCsvImport?: boolean;
  /** top-bar back */
  onBack: () => void;
  onTryAgain?: (() => void) | null;
  tryAgainLabel?: string;
  onFinish: () => void;
}): ReactNode {
  const { space } = useFern();
  const [showAllFailed, setShowAllFailed] = useState(false);

  const duplicates = result.duplicateRows?.length ?? 0;
  // a file imported again (every row already there) isn't a failure: a neutral "already up to date"
  const upToDate = isAlreadyUpToDate(result);
  const failedRows = showAllFailed ? result.failedRows : result.failedRows.slice(0, FAILED_ROWS_PREVIEW);

  const header = (
    <View>
      {upToDate ? <UpToDate /> : <ImportCounts result={result} />}

      {duplicates > 0 && (
        <Card style={{ gap: space.s, marginTop: space.m }}>
          <FText variant="body" color="textMuted">
            {t('rows_already_imported', duplicates)}
          </FText>
        </Card>
      )}

      {result.failedRows.length > 0 && (
        <SectionHeader
          title={`Failed rows (${result.failedRows.length})`}
          action={
            result.failedRows.length > FAILED_ROWS_PREVIEW ? (showAllFailed ? 'Show less' : 'Show all') : undefined
          }
          onAction={() => setShowAllFailed(!showAllFailed)}
        />
      )}
    </View>
  );

  return (
    <Screen
      padded={false}
      topBar={<TopBar onBack={onBack} />}
      footer={
        <View style={{ gap: space.s }}>
          <Button label={t('finish')} icon={Icons.Check} onPress={onFinish} size="l" fullWidth />
          {onTryAgain != null && (
            <Button
              label={tryAgainLabel ?? t('try_again')}
              icon={Icons.Refresh}
              onPress={onTryAgain}
              variant="ghost"
              fullWidth
            />
          )}
        </View>
      }
    >
      {/* one list: "Show all" of a big file's failed rows mounts the rows on screen, not thousands of them */}
      <FlatList
        strictMode
        data={failedRows}
        keyExtractor={(row, i) => `${row.index}:${i}`}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxl }}
        ListHeaderComponent={header}
        renderItem={({ item: row, index }) => (
          <GroupedRow position={groupPosition(index, failedRows.length)} dividerInset={space.l}>
            <View style={{ flexDirection: 'row', gap: space.m, paddingHorizontal: space.l, paddingVertical: space.m }}>
              <FText variant="amountS" color="textSubtle" style={{ minWidth: 40 }}>
                {`#${row.index}`}
              </FText>
              <FText variant="caption" color="textMuted" numberOfLines={2} style={{ flex: 1 }}>
                {row.content.join(', ')}
              </FText>
            </View>
          </GroupedRow>
        )}
        ListFooterComponent={
          !isManualCsvImport && !upToDate ? (
            <Card tone="alt" style={{ gap: space.m, marginTop: space.xxl }}>
              <FText variant="body">{t('csv_import_failed')}</FText>
              <Button
                label={t('manual_csv_import')}
                icon={Icons.List}
                onPress={() => router.push(Routes.csv.href({ launchedFromOnboarding }))}
                variant="secondary"
              />
            </Card>
          ) : undefined
        }
      />
    </Screen>
  );
}

/** Every row of the file is already in the wallet. */
function UpToDate(): ReactNode {
  const { colors, radius, space } = useFern();
  return (
    <View style={{ alignItems: 'center', gap: space.m, paddingTop: space.l, paddingBottom: space.xl }}>
      <View
        style={{
          width: 88,
          height: 88,
          borderRadius: radius.pill,
          backgroundColor: colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon icon={Icons.Info} size={40} color="onPrimarySoft" />
      </View>
      <FText variant="h1" align="center">
        {t('import_up_to_date')}
      </FText>
      <FText variant="body" align="center" color="textMuted">
        {t('import_nothing_new')}
      </FText>
    </View>
  );
}

/** Success / failure, the imported share with the counts, the share of rows not recognized. */
function ImportCounts({ result }: { result: ImportResult }): ReactNode {
  const { colors, radius, space } = useFern();
  const importSuccess = result.transactionsImported > 0 && result.transactionsImported > result.rowsFound / 2;
  const successPercent = result.rowsFound > 0 ? (result.transactionsImported / result.rowsFound) * 100 : 0;
  const notRecognized = result.rowsFound - result.transactionsImported;
  return (
    <>
      <View style={{ alignItems: 'center', gap: space.m, paddingTop: space.l, paddingBottom: space.xxl }}>
        <View
          style={{
            width: 88,
            height: 88,
            borderRadius: radius.pill,
            backgroundColor: importSuccess ? colors.primarySoft : colors.dangerSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon
            icon={importSuccess ? Icons.Success : Icons.Error}
            size={40}
            color={importSuccess ? 'onPrimarySoft' : 'danger'}
          />
        </View>
        <FText variant="h1" align="center" color={importSuccess ? 'text' : 'danger'}>
          {importSuccess ? t('success') : t('failure')}
        </FText>
      </View>

      <Card style={{ gap: space.m }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <FText variant="overline" color="income">
            {t('imported')}
          </FText>
          <FText variant="amountL" color="income">{`${successPercent.toFixed(2)}%`}</FText>
        </View>
        <Divider />
        <CountRow icon={Icons.Receipt} label={t('transactions_imported', result.transactionsImported)} />
        <CountRow icon={Icons.Accounts} label={t('accounts_imported', result.accountsImported)} />
        <CountRow icon={Icons.Categories} label={t('categories_imported', result.categoriesImported)} />
      </Card>

      <Card style={{ gap: space.m, marginTop: space.m }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <FText variant="overline" color="expense">
            {t('failed')}
          </FText>
          <FText variant="amountL" color="expense">{`${(100 - successPercent).toFixed(2)}%`}</FText>
        </View>
        <FText variant="body" color="textMuted">
          {t('rows_from_csv_not_recognized', notRecognized)}
        </FText>
      </Card>
    </>
  );
}

function CountRow({ icon, label }: { icon: typeof Icons.Receipt; label: string }): ReactNode {
  const { space } = useFern();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
      <Icon icon={icon} size={18} color="textMuted" />
      <FText variant="bodyStrong" style={{ flex: 1 }}>
        {label}
      </FText>
    </View>
  );
}
