// UI: Fresh UI (Fern). Kotlin `ImportFrom`: back (→ back handling), Skip when launched from onboarding, "Manual CSV
// import" (→ CSV screen), then the apps (`IMPORT_TYPES`: logo + list name → `setImportType`). New layout.
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Card, FText, Icon, Icons, ItemIcon, ListGroup, ListRow, Screen, SectionHeader, useFern } from '@ivy/fern/ui';
import { IMPORT_TYPES, importTypeListName, importTypeLogo, type ImportType } from '../logic/importType';
import { Routes } from '@ivy/navigation/Screens';
import { FlowTopBar, StepHeading } from '@ivy/features/onboarding/screens/components';
import { AppLogo } from './AppLogo';
import { t } from '@ivy/core/i18n';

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
  const { space } = useFern();

  return (
    <Screen scroll topBar={<FlowTopBar onBack={onBack} hasSkip={hasSkip} onSkip={onSkip} />}>
      <StepHeading
        title={t('import_from')}
        lead="Choose the app your data comes from, and we'll show you how to export it."
      />

      <Card
        onPress={() => router.push(Routes.csv.href({ launchedFromOnboarding }))}
        accessibilityLabel={t('manual_csv_import')}
        style={{ marginTop: space.xxl }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <ItemIcon iconName={null} color={null} fallback={Icons.Spreadsheet} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <FText variant="bodyStrong">{t('manual_csv_import')}</FText>
            <FText variant="caption" color="textMuted">
              Any CSV file: match its columns yourself.
            </FText>
          </View>
          <Icon icon={Icons.ChevronRight} size={18} color="textSubtle" />
        </View>
      </Card>

      <SectionHeader title="Apps" />
      <ListGroup inset={space.l + 44 + space.m}>
        {IMPORT_TYPES.map((type) => (
          <ListRow
            key={type}
            leading={<AppLogo source={importTypeLogo(type)} />}
            title={importTypeListName(type)}
            chevron
            onPress={() => onImportFrom(type)}
          />
        ))}
      </ListGroup>
    </Screen>
  );
}
