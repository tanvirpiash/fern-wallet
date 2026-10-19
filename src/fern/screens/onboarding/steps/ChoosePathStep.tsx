// UI: Fresh UI (Fern). Kotlin `OnboardingType`: close (→ back handling), "Import backup file" or "Start fresh",
// plus the "importing may take a while" note. The layout is new.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { Banner, Card, FText, Icon, Icons, Screen, useFern, type FernIcon } from '@ivy/fern/ui';
import { capitalizeLocal } from '@ivy/legacy/utils/UtilExt';
import { R } from '@ivy/R';
import { FlowTopBar, StepHeading } from '../shared/components';
import { AreaIcons } from '../shared/icons';

export function ChoosePathStep({
  onClose,
  onStartImport,
  onStartFresh,
}: {
  onClose: () => void;
  onStartImport: () => void;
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
          icon={AreaIcons.Sprout}
          title={stringResource(R.string.start_fresh)}
          subtitle="Pick your currency, accounts and categories."
          onPress={onStartFresh}
        />
        <PathCard
          tone="surface"
          icon={Icons.Import}
          title={stringResource(R.string.import_backup_file)}
          subtitle={capitalizeLocal(stringResource(R.string.from_ivy_or_another_app))}
          onPress={onStartImport}
        />
      </View>
      <Banner
        tone="info"
        title="You can always import later"
        message={stringResource(R.string.importing_another_time_warning)}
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
  const { colors, radius, space } = useFern();
  const soft = tone === 'soft';
  return (
    <Card tone={tone} onPress={onPress} accessibilityLabel={title} padding="xl">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.l }}>
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: radius.m,
            backgroundColor: soft ? colors.primary : colors.surfaceAlt,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon icon={icon} size={26} color={soft ? colors.onPrimary : colors.text} />
        </View>
        <View style={{ flex: 1, gap: space.xxs }}>
          <FText variant="h3" color={soft ? 'onPrimarySoft' : 'text'}>
            {title}
          </FText>
          <FText variant="caption" color={soft ? 'onPrimarySoft' : 'textMuted'}>
            {subtitle}
          </FText>
        </View>
        <Icon icon={Icons.ChevronRight} size={20} color={soft ? 'onPrimarySoft' : 'textSubtle'} />
      </View>
    </Card>
  );
}
