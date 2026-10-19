// UI: Fresh UI (Fern). Kotlin `CSVScreen(screen)` contract: `uiState()` (Idle → mapping UI, Processing → progress,
// Result → result with `FinishImport`), file pick via `ivyWalletCtx().openFile`, every mapping/metadata change is a
// `CSVEvent`, Continue enabled by `continueEnabled`. The layout is new.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { Banner, Button, Card, FText, Icon, Icons, Screen, SectionHeader, TopBar, useFern } from '@ivy/fern/ui';
import { CSVEvent } from '@ivy/importdata/csv/CSVEvent';
import type { CSVRow, CSVState, ImportantFields, OptionalFields, TransferFields } from '@ivy/importdata/csv/CSVState';
import { CSVViewModel } from '@ivy/importdata/csv/CSVViewModel';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import type { CSVScreen as CSVScreenArgs } from '@ivy/navigation/Screens';
import { OnboardingViewModel } from '@ivy/onboarding/viewmodel/OnboardingViewModel';
import { R } from '@ivy/R';
import { ImportProgressView } from '../import/ImportProgressView';
import { ImportResultView } from '../import/ImportResultView';
import { trimIndent } from '../shared/components';
import { AreaIcons } from '../shared/icons';
import { CsvPreview } from './CsvPreview';
import { AmountMultiplierEditor, DateMetadataEditor, MappingCard, TypeMetadataEditor } from './MappingCard';

/** Kotlin `CSVScreen(screen)`; both VMs from the activity-wide store (Kotlin `viewModel()`). */
export const CSVScreen = composable(function CSVScreen({ screen }: { screen: CSVScreenArgs }): ReactNode {
  const viewModel = screenScopedViewModel(CSVViewModel);
  const state = viewModel.uiState();
  const onboardingViewModel = screenScopedViewModel(OnboardingViewModel);
  const onEvent = (event: CSVEvent): void => viewModel.onEvent(event);

  const ui = state.uiState;
  switch (ui._tag) {
    case 'Processing':
      return <ImportProgressView progressPercent={ui.percent} />;
    case 'Result':
      return (
        <ImportResultView
          result={ui.importResult}
          isManualCsvImport
          launchedFromOnboarding={screen.launchedFromOnboarding}
          // NOTE: Kotlin's result had no back button; back here returns to the mapping (`ResetState`).
          onBack={() => onEvent(CSVEvent.ResetState)}
          onTryAgain={null}
          onFinish={() =>
            onEvent(
              CSVEvent.FinishImport({
                launchedFromOnboarding: screen.launchedFromOnboarding,
                onboardingViewModel,
              }),
            )
          }
        />
      );
    case 'Idle':
      return <ImportUI state={state} launchedFromOnboarding={screen.launchedFromOnboarding} onEvent={onEvent} />;
  }
});

const ImportUI = composable(function ImportUI({
  state,
  launchedFromOnboarding,
  onEvent,
}: {
  state: CSVState;
  launchedFromOnboarding: boolean;
  onEvent: (event: CSVEvent) => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const nav = navigation();
  const ivyContext = ivyWalletCtx();
  const pickFile = (): void => ivyContext.openFile((uri) => onEvent(CSVEvent.FilePicked({ uri })));
  const csv = state.csv;
  const columns = state.columns;

  return (
    <Screen
      scroll
      topBar={<TopBar title={stringResource(R.string.manual_csv_import)} onBack={() => nav.onBackPressed()} border />}
      footer={
        <Button
          label={stringResource(R.string.import_csv_continue)}
          iconRight={Icons.ArrowRight}
          onPress={() => onEvent(CSVEvent.Continue)}
          disabled={!state.continueEnabled}
          size="l"
          fullWidth
        />
      }
    >
      {/* file */}
      <Card style={{ marginTop: space.l, gap: space.l }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: radius.m,
              backgroundColor: colors.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon icon={AreaIcons.Spreadsheet} size={22} color="onPrimarySoft" />
          </View>
          <View style={{ flex: 1, gap: space.xxs }}>
            <FText variant="bodyStrong">
              {csv != null ? 'CSV file loaded' : stringResource(R.string.import_csv_file)}
            </FText>
            <FText variant="caption" color="textMuted">
              {csv != null
                ? `${Math.max(0, csv.length - 1)} rows · ${columns?.values.length ?? 0} columns`
                : launchedFromOnboarding
                  ? stringResource(R.string.import_a_csv_file_to_continue)
                  : 'Pick a .csv file, then match its columns.'}
            </FText>
          </View>
        </View>
        <Button
          label={csv != null ? 'Choose another file' : stringResource(R.string.import_csv_file)}
          icon={Icons.Import}
          onPress={pickFile}
          variant={csv != null ? 'secondary' : 'primary'}
          fullWidth
        />
      </Card>

      {!launchedFromOnboarding && <DuplicatesWarning />}

      {csv != null && (
        <>
          <SectionHeader title="Preview" />
          <CsvPreview csv={csv} />
        </>
      )}

      {columns != null && state.important != null && (
        <ImportantSection columns={columns} fields={state.important} onEvent={onEvent} />
      )}
      {columns != null && state.transfer != null && (
        <TransferSection columns={columns} fields={state.transfer} onEvent={onEvent} />
      )}
      {columns != null && state.optional != null && (
        <OptionalSection columns={columns} fields={state.optional} onEvent={onEvent} />
      )}
    </Screen>
  );
});

/** `R.string.warning_import_csv_file` as a warning banner (first line = title). */
function DuplicatesWarning(): ReactNode {
  const { space } = useFern();
  const [first, ...rest] = trimIndent(stringResource(R.string.warning_import_csv_file)).split('\n');
  const title = first.replace(/^(?:[!\s]|\u26A0\uFE0F?)+/u, '').replace(/[!\s]+$/, '');
  return <Banner tone="warning" title={title} message={rest.join('\n')} style={{ marginTop: space.m }} />;
}

function SectionIntro({ title }: { title: string }): ReactNode {
  const { space } = useFern();
  return (
    <View style={{ marginTop: space.l, marginBottom: space.m }}>
      <SectionHeader title={title} style={{ paddingBottom: space.xs }} />
      <FText variant="caption" color="textMuted">
        Match each field with the right CSV column. When its values parse, the card turns green.
      </FText>
    </View>
  );
}

function ImportantSection({
  columns,
  fields,
  onEvent,
}: {
  columns: CSVRow;
  fields: ImportantFields;
  onEvent: (e: CSVEvent) => void;
}): ReactNode {
  const { space } = useFern();
  return (
    <>
      <SectionIntro title="Important" />
      <View style={{ gap: space.m }}>
        <MappingCard
          columns={columns}
          mapping={fields.amount}
          status={fields.amountStatus}
          onMapTo={(index, name) => onEvent(CSVEvent.MapAmount({ index, name }))}
        >
          <AmountMultiplierEditor
            multiplier={fields.amount.metadata}
            onChange={(multiplier) => onEvent(CSVEvent.AmountMultiplier({ multiplier }))}
          />
        </MappingCard>
        <MappingCard
          columns={columns}
          mapping={fields.type}
          status={fields.typeStatus}
          onMapTo={(index, name) => onEvent(CSVEvent.MapType({ index, name }))}
        >
          <TypeMetadataEditor
            metadata={fields.type.metadata}
            onChange={(meta) => onEvent(CSVEvent.TypeMetaChange({ meta }))}
          />
        </MappingCard>
        <MappingCard
          columns={columns}
          mapping={fields.date}
          status={fields.dateStatus}
          onMapTo={(index, name) => onEvent(CSVEvent.MapDate({ index, name }))}
        >
          <DateMetadataEditor
            metadata={fields.date.metadata}
            onChange={(meta) => onEvent(CSVEvent.DataMetaChange({ meta }))}
          />
        </MappingCard>
        <MappingCard
          columns={columns}
          mapping={fields.account}
          status={fields.accountStatus}
          onMapTo={(index, name) => onEvent(CSVEvent.MapAccount({ index, name }))}
        />
        <MappingCard
          columns={columns}
          mapping={fields.accountCurrency}
          status={fields.accountCurrencyStatus}
          onMapTo={(index, name) => onEvent(CSVEvent.MapAccountCurrency({ index, name }))}
        />
      </View>
    </>
  );
}

function TransferSection({
  columns,
  fields,
  onEvent,
}: {
  columns: CSVRow;
  fields: TransferFields;
  onEvent: (e: CSVEvent) => void;
}): ReactNode {
  const { space } = useFern();
  return (
    <>
      <SectionIntro title="Transfer fields" />
      <View style={{ gap: space.m }}>
        <MappingCard
          columns={columns}
          mapping={fields.toAccount}
          status={fields.toAccountStatus}
          onMapTo={(index, name) => onEvent(CSVEvent.MapToAccount({ index, name }))}
        />
        <MappingCard
          columns={columns}
          mapping={fields.toAccountCurrency}
          status={fields.toAccountCurrencyStatus}
          onMapTo={(index, name) => onEvent(CSVEvent.MapToAccountCurrency({ index, name }))}
        />
        <MappingCard
          columns={columns}
          mapping={fields.toAmount}
          status={fields.toAmountStatus}
          onMapTo={(index, name) => onEvent(CSVEvent.MapToAmount({ index, name }))}
        >
          <AmountMultiplierEditor
            multiplier={fields.toAmount.metadata}
            onChange={(multiplier) => onEvent(CSVEvent.ToAmountMetaChange({ multiplier }))}
          />
        </MappingCard>
      </View>
    </>
  );
}

function OptionalSection({
  columns,
  fields,
  onEvent,
}: {
  columns: CSVRow;
  fields: OptionalFields;
  onEvent: (e: CSVEvent) => void;
}): ReactNode {
  const { space } = useFern();
  return (
    <>
      <SectionIntro title="Optional fields" />
      <View style={{ gap: space.m }}>
        <MappingCard
          columns={columns}
          mapping={fields.category}
          status={fields.categoryStatus}
          onMapTo={(index, name) => onEvent(CSVEvent.MapCategory({ index, name }))}
        />
        <MappingCard
          columns={columns}
          mapping={fields.title}
          status={fields.titleStatus}
          onMapTo={(index, name) => onEvent(CSVEvent.MapTitle({ index, name }))}
        />
        <MappingCard
          columns={columns}
          mapping={fields.description}
          status={fields.descriptionStatus}
          onMapTo={(index, name) => onEvent(CSVEvent.MapDescription({ index, name }))}
        />
      </View>
    </>
  );
}
