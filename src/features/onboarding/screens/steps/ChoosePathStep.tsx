// UI: Fresh UI (Fern). Kotlin `OnboardingType`: close (→ back handling), "Import backup file" or "Start fresh",
// plus the "importing may take a while" note; Fern adds "Restore from Google Drive". The layout is new.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Banner, Card, FText, Icon, Icons, IconTile, Screen, useFern, type FernIcon } from '@fern/fern/ui';
import { capitalizeLocal } from '@fern/core/text';
import { FlowTopBar, StepHeading } from '../components';
import { t } from '@fern/core/i18n';

export function ChoosePathStep({
  onClose,
  onStartImport,
  onStartDriveRestore,
  onStartFresh,
}: {
  onClose: () => void;
  onStartImport: () => void;
  onStartDriveRestore: () => void;
  onStartFresh: () => void;
}): ReactNode {
  const { space } = useFern();
  return (
    <Screen scroll topBar={<FlowTopBar onBack={onClose} backIcon={Icons.Close} step={1} />}>
      <StepHeading
        title="How would you like to start?"
        lead="Set up a fresh wallet in a minute, or bring your history over from a backup."
      />
      <View style={{ gap: space.m, marginTop: space.xxl }}>
        <PathCard
          tone="soft"
          icon={Icons.Sprout}
          title={t('start_fresh')}
          subtitle="Pick your currency, accounts and categories."
          onPress={onStartFresh}
        />
        <PathCard
          tone="surface"
          icon={Icons.Import}
          title={t('import_backup_file')}
          subtitle={capitalizeLocal(t('from_backup_or_another_app'))}
          onPress={onStartImport}
        />
        <PathCard
          tone="surface"
          icon={Icons.Cloud}
          title={t('drive_restore_title')}
          subtitle={t('drive_restore_subtitle')}
          onPress={onStartDriveRestore}
        />
      </View>
      <Banner
        tone="info"
        title="You can always import later"
        message={t('importing_another_time_warning')}
        style={{ marginTop: space.xxl }}
      />
    </Screen>
  );
}

function PathCard({
  tone,
  icon,
  title,
  subtitle,
  onPress,
}: {
  tone: 'soft' | 'surface';
  icon: FernIcon;
  title: string;
  subtitle: string;
  onPress: () => void;
}): ReactNode {
  const { colors, space } = useFern();
  const soft = tone === 'soft';
  return (
    <Card
      tone={tone}
      onPress={onPress}
      accessibilityLabel={title}
      // same 1px edge as the surface card, so both cards line up
      style={soft ? { borderWidth: 1, borderColor: colors.primarySoft } : undefined}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        {/* the recommended path is on the brand color */}
        <IconTile icon={icon} tone={soft ? 'primary' : 'neutral'} filled={soft} />
        <View style={{ flex: 1, gap: space.xxs }}>
          <FText variant="h3" color={soft ? 'onPrimarySoft' : 'text'}>
            {title}
          </FText>
          <FText variant="caption" color={soft ? 'onPrimarySoft' : 'textMuted'}>
            {subtitle}
          </FText>
        </View>
        <Icon icon={Icons.ChevronRight} size={18} color={soft ? 'onPrimarySoft' : 'textSubtle'} />
      </View>
    </Card>
  );
}
