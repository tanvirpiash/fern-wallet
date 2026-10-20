// UI: Fresh UI (Fern). Kotlin `CSVScreen(screen)`: the mapping UI (pick a file, match the columns, Continue when the
// required fields parse), the progress while importing, then the result (Finish). The layout is new.
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { t } from '@ivy/core/i18n';
import { trimIndent } from '@ivy/features/onboarding/screens/components';
import { Banner, Button, Card, FText, Icon, Icons, Screen, SectionHeader, TopBar, useFern } from '@ivy/fern/ui';
import { type MappingStatuses, useCsvScreen } from '../hooks/useCsvScreen';
import type { ColumnMappings, CsvRow } from '../logic/columnMapping';
import { CsvPreview } from './CsvPreview';
import { ImportProgressView } from './ImportProgressView';
import { ImportResultView } from './ImportResultView';
import { AmountMultiplierEditor, DateMetadataEditor, MappingCard, TypeMetadataEditor } from './MappingCard';

type CsvScreenState = ReturnType<typeof useCsvScreen>;

export function CsvScreen({ launchedFromOnboarding }: { launchedFromOnboarding: boolean }): ReactNode {
  const screen = useCsvScreen(launchedFromOnboarding);
  const { status } = screen;
  switch (status._tag) {
    case 'Processing':
      return <ImportProgressView progressPercent={status.percent} />;
    case 'Result':
      return (
        <ImportResultView
          result={status.importResult}
          isManualCsvImport
          launchedFromOnboarding={launchedFromOnboarding}
          // NOTE: Kotlin's result had no back button; back here returns to the mapping.
          onBack={screen.showMapping}
          onTryAgain={null}
          onFinish={screen.finish}
        />
      );
    case 'Idle':
      return <ImportUI screen={screen} launchedFromOnboarding={launchedFromOnboarding} />;
  }
}

function ImportUI({
  screen,
  launchedFromOnboarding,
}: {
  screen: CsvScreenState;
  launchedFromOnboarding: boolean;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const { csv, columns, statuses, mappings } = screen;

  return (
    <Screen
      scroll
      topBar={<TopBar title={t('manual_csv_import')} onBack={() => router.back()} border />}
      footer={
        <Button
          label={t('import_csv_continue')}
          iconRight={Icons.ArrowRight}
          onPress={screen.continueImport}
          disabled={!screen.continueEnabled}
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
            <Icon icon={Icons.Spreadsheet} size={22} color="onPrimarySoft" />
          </View>
          <View style={{ flex: 1, gap: space.xxs }}>
            <FText variant="bodyStrong">{csv != null ? 'CSV file loaded' : t('import_csv_file')}</FText>
            <FText variant="caption" color="textMuted">
              {csv != null
                ? `${Math.max(0, csv.length - 1)} rows · ${columns?.values.length ?? 0} columns`
                : launchedFromOnboarding
                  ? t('import_a_csv_file_to_continue')
                  : 'Pick a .csv file, then match its columns.'}
            </FText>
          </View>
        </View>
        <Button
          label={csv != null ? 'Choose another file' : t('import_csv_file')}
          icon={Icons.Import}
          onPress={screen.pickFile}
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

      {columns != null && statuses != null && (
        <>
          <ImportantSection columns={columns} mappings={mappings} statuses={statuses} screen={screen} />
          <TransferSection columns={columns} mappings={mappings} statuses={statuses} screen={screen} />
          <OptionalSection columns={columns} mappings={mappings} statuses={statuses} screen={screen} />
        </>
      )}
    </Screen>
  );
}

/** `warning_import_csv_file` as a warning banner (first line = title). */
function DuplicatesWarning(): ReactNode {
  const { space } = useFern();
  const [first, ...rest] = trimIndent(t('warning_import_csv_file')).split('\n');
  const title = first.replace(/^(?:[!\s]|⚠️?)+/u, '').replace(/[!\s]+$/, '');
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

interface SectionProps {
  columns: CsvRow;
  mappings: ColumnMappings;
  statuses: MappingStatuses;
  screen: CsvScreenState;
}

/** The fields without metadata. */
type PlainField =
  | 'account'
  | 'accountCurrency'
  | 'toAccount'
  | 'toAccountCurrency'
  | 'category'
  | 'title'
  | 'description';

function PlainCard({ field, columns, mappings, statuses, screen }: SectionProps & { field: PlainField }): ReactNode {
  return (
    <MappingCard
      columns={columns}
      mapping={mappings[field]}
      status={statuses[field]}
      onMapTo={(index, name) => screen.mapColumn(field, index, name)}
    />
  );
}

function ImportantSection(props: SectionProps): ReactNode {
  const { space } = useFern();
  const { columns, mappings, statuses, screen } = props;
  return (
    <>
      <SectionIntro title="Important" />
      <View style={{ gap: space.m }}>
        <MappingCard
          columns={columns}
          mapping={mappings.amount}
          status={statuses.amount}
          onMapTo={(index, name) => screen.mapColumn('amount', index, name)}
        >
          <AmountMultiplierEditor
            multiplier={mappings.amount.metadata}
            onChange={(multiplier) => screen.setMetadata('amount', multiplier)}
          />
        </MappingCard>
        <MappingCard
          columns={columns}
          mapping={mappings.type}
          status={statuses.type}
          onMapTo={(index, name) => screen.mapColumn('type', index, name)}
        >
          <TypeMetadataEditor metadata={mappings.type.metadata} onChange={(meta) => screen.setMetadata('type', meta)} />
        </MappingCard>
        <MappingCard
          columns={columns}
          mapping={mappings.date}
          status={statuses.date}
          onMapTo={(index, name) => screen.mapColumn('date', index, name)}
        >
          <DateMetadataEditor metadata={mappings.date.metadata} onChange={(meta) => screen.setMetadata('date', meta)} />
        </MappingCard>
        <PlainCard {...props} field="account" />
        <PlainCard {...props} field="accountCurrency" />
      </View>
    </>
  );
}

function TransferSection(props: SectionProps): ReactNode {
  const { space } = useFern();
  const { columns, mappings, statuses, screen } = props;
  return (
    <>
      <SectionIntro title="Transfer fields" />
      <View style={{ gap: space.m }}>
        <PlainCard {...props} field="toAccount" />
        <PlainCard {...props} field="toAccountCurrency" />
        <MappingCard
          columns={columns}
          mapping={mappings.toAmount}
          status={statuses.toAmount}
          onMapTo={(index, name) => screen.mapColumn('toAmount', index, name)}
        >
          <AmountMultiplierEditor
            multiplier={mappings.toAmount.metadata}
            onChange={(multiplier) => screen.setMetadata('toAmount', multiplier)}
          />
        </MappingCard>
      </View>
    </>
  );
}

function OptionalSection(props: SectionProps): ReactNode {
  const { space } = useFern();
  return (
    <>
      <SectionIntro title="Optional fields" />
      <View style={{ gap: space.m }}>
        <PlainCard {...props} field="category" />
        <PlainCard {...props} field="title" />
        <PlainCard {...props} field="description" />
      </View>
    </>
  );
}
