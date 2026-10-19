// UI: Fresh UI (Fern). Kotlin `ImportFrom`: back (→ back handling), Skip when launched from onboarding, "Manual CSV
// import" (→ CSVScreen), then the list of `ImportType.values()` (logo + listName → `setImportType`). New layout.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { Card, Divider, FText, Icon, Icons, ListRow, Screen, SectionHeader, useFern } from '@ivy/fern/ui';
import { ImportType } from '@ivy/legacy/domain/deprecated/logic/csv/model/ImportType';
import { navigation } from '@ivy/navigation/NavigationRoot';
import { CSVScreen } from '@ivy/navigation/Screens';
import { R } from '@ivy/R';
import { FlowTopBar, StepHeading } from '../shared/components';
import { AreaIcons } from '../shared/icons';
import { AppLogo } from './AppLogo';

export function ImportFromStep({
  hasSkip,
  launchedFromOnboarding,
  onBack,
  onSkip,
  onImportFrom,
}: {
  hasSkip: boolean;
  launchedFromOnboarding: boolean;
  onBack: () => void;
  onSkip: () => void;
  onImportFrom: (type: ImportType) => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const nav = navigation();
  const importTypes = ImportType.values();

  return (
    <Screen scroll topBar={<FlowTopBar onBack={onBack} hasSkip={hasSkip} onSkip={onSkip} />}>
      <StepHeading
        title={stringResource(R.string.import_from)}
        lead="Choose the app your data comes from, and we'll show you how to export it."
      />

      <Card
        tone="outline"
        onPress={() => nav.navigateTo(CSVScreen({ launchedFromOnboarding }))}
        accessibilityLabel={stringResource(R.string.manual_csv_import)}
        style={{ marginTop: space.xxl }}
      >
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
            <FText variant="bodyStrong">{stringResource(R.string.manual_csv_import)}</FText>
            <FText variant="caption" color="textMuted">
              Any CSV file: match its columns yourself.
            </FText>
          </View>
          <Icon icon={Icons.ChevronRight} size={18} color="textSubtle" />
        </View>
      </Card>

      <SectionHeader title="Apps" />
      <Card padding={0}>
        {importTypes.map((type, i) => (
          <View key={type.name}>
            {i > 0 && <Divider inset={space.l + 44 + space.m} />}
            <ListRow
              leading={<AppLogo drawable={type.logo()} />}
              title={type.listName()}
              chevron
              onPress={() => onImportFrom(type)}
            />
          </View>
        ))}
      </Card>
    </Screen>
  );
}
