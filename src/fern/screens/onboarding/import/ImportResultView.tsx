// UI: Fresh UI (Fern). Kotlin `ImportResultUI(result, launchedFromOnboarding, isManualCsvImport, onTryAgain,
// onFinish)`: success/failure, imported % + counts, failed % + unrecognized rows, the "try manual CSV import" hint and
// button (not for the manual importer), Finish, optional Try again. New: the failed rows themselves are listed
// (Kotlin: "TODO: Implement See failed imports").
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import type { ImportResult } from '@ivy/data/backup/ImportResult';
import { Button, Card, Divider, FText, Icon, Icons, Screen, SectionHeader, TopBar, useFern } from '@ivy/fern/ui';
import { navigation } from '@ivy/navigation/NavigationRoot';
import { CSVScreen } from '@ivy/navigation/Screens';
import { R } from '@ivy/R';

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
  const { colors, space } = useFern();
  const nav = navigation();
  const [showAllFailed, setShowAllFailed] = useState(false);

  const importSuccess = result.transactionsImported > 0 && result.transactionsImported > result.rowsFound / 2;
  const successPercent = result.rowsFound > 0 ? (result.transactionsImported / result.rowsFound) * 100 : 0;
  const notRecognized = result.rowsFound - result.transactionsImported;
  const failedRows = showAllFailed ? result.failedRows : result.failedRows.slice(0, FAILED_ROWS_PREVIEW);

  return (
    <Screen
      scroll
      topBar={<TopBar onBack={onBack} />}
      footer={
        <View style={{ gap: space.s }}>
          <Button label={stringResource(R.string.finish)} icon={Icons.Check} onPress={onFinish} size="l" fullWidth />
          {onTryAgain != null && (
            <Button
              label={tryAgainLabel ?? stringResource(R.string.try_again)}
              icon={Icons.Refresh}
              onPress={onTryAgain}
              variant="ghost"
              fullWidth
            />
          )}
        </View>
      }
    >
      <View style={{ alignItems: 'center', gap: space.m, paddingTop: space.l, paddingBottom: space.xxl }}>
        <View
          style={{
            width: 88,
            height: 88,
            borderRadius: 44,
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
          {importSuccess ? stringResource(R.string.success) : stringResource(R.string.failure)}
        </FText>
      </View>

      <Card style={{ gap: space.m }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <FText variant="overline" color="income">
            {stringResource(R.string.imported)}
          </FText>
          <FText variant="amountL" color="income">{`${successPercent.toFixed(2)}%`}</FText>
        </View>
        <Divider />
        <CountRow
          icon={Icons.Receipt}
          label={stringResource(R.string.transactions_imported, result.transactionsImported)}
        />
        <CountRow icon={Icons.Accounts} label={stringResource(R.string.accounts_imported, result.accountsImported)} />
        <CountRow
          icon={Icons.Categories}
          label={stringResource(R.string.categories_imported, result.categoriesImported)}
        />
      </Card>

      <Card style={{ gap: space.m, marginTop: space.m }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <FText variant="overline" color="expense">
            {stringResource(R.string.failed)}
          </FText>
          <FText variant="amountL" color="expense">{`${(100 - successPercent).toFixed(2)}%`}</FText>
        </View>
        <FText variant="body" color="textMuted">
          {stringResource(R.string.rows_from_csv_not_recognized, notRecognized)}
        </FText>
      </Card>

      {result.failedRows.length > 0 && (
        <>
          <SectionHeader
            title={`Failed rows (${result.failedRows.length})`}
            action={
              result.failedRows.length > FAILED_ROWS_PREVIEW ? (showAllFailed ? 'Show less' : 'Show all') : undefined
            }
            onAction={() => setShowAllFailed(!showAllFailed)}
          />
          <Card padding={0}>
            {failedRows.map((row, i) => (
              <View key={`${row.index}:${i}`}>
                {i > 0 && <Divider inset={space.l} />}
                <View
                  style={{ flexDirection: 'row', gap: space.m, paddingHorizontal: space.l, paddingVertical: space.m }}
                >
                  <FText variant="amountS" color="textSubtle" style={{ minWidth: 40 }}>
                    {`#${row.index}`}
                  </FText>
                  <FText variant="caption" color="textMuted" numberOfLines={2} style={{ flex: 1 }}>
                    {row.content.join(', ')}
                  </FText>
                </View>
              </View>
            ))}
          </Card>
        </>
      )}

      {!isManualCsvImport && (
        <Card tone="alt" style={{ gap: space.m, marginTop: space.xxl }}>
          <FText variant="body">{stringResource(R.string.csv_import_failed)}</FText>
          <Button
            label={stringResource(R.string.manual_csv_import)}
            icon={Icons.List}
            onPress={() => nav.navigateTo(CSVScreen({ launchedFromOnboarding }))}
            variant="secondary"
          />
        </Card>
      )}
    </Screen>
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
