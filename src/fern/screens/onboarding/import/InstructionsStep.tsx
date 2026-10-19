// UI: Fresh UI (Fern). Kotlin `ImportInstructions`: back (→ back handling), Skip when launched from onboarding, the
// app (tap → its Google Play page), then the numbered steps with help links (→ browser) and the upload button
// (→ `uploadFile`). The step content is `importInstructions(type)`. New layout: a vertical timeline.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { Button, Card, FText, Icon, Icons, Screen, SectionHeader, Tappable, useFern } from '@ivy/fern/ui';
import type { ImportType } from '@ivy/legacy/domain/deprecated/logic/csv/model/ImportType';
import { rootScreen } from '@ivy/legacy/IvyComposeApp';
import { R } from '@ivy/R';
import { FlowTopBar, StepHeading } from '../shared/components';
import { AreaIcons } from '../shared/icons';
import { AppLogo } from './AppLogo';
import { importInstructions, type InstructionLink, type InstructionStep } from './instructions';

export function InstructionsStep({
  importType,
  hasSkip,
  onBack,
  onSkip,
  onUploadClick,
}: {
  importType: ImportType;
  hasSkip: boolean;
  onBack: () => void;
  onSkip: () => void;
  onUploadClick: () => void;
}): ReactNode {
  const { space } = useFern();
  const root = rootScreen();
  const steps = importInstructions(importType);

  return (
    <Screen scroll topBar={<FlowTopBar onBack={onBack} hasSkip={hasSkip} onSkip={onSkip} />}>
      <StepHeading title={stringResource(R.string.how_to_import)} />

      <Card
        onPress={() => root.openGooglePlayAppPage(importType.appId())}
        accessibilityLabel={importType.appName()}
        style={{ marginTop: space.xl }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <AppLogo drawable={importType.logo()} size={56} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <FText variant="h3">{importType.appName()}</FText>
            <FText variant="caption" color="textMuted">
              Open in Google Play
            </FText>
          </View>
          <Icon icon={Icons.ExternalLink} size={18} color="textSubtle" />
        </View>
      </Card>

      <SectionHeader title={stringResource(R.string.steps)} style={{ marginTop: space.s }} />
      <View>
        {steps.map((step, i) => (
          <StepItem
            key={step.number}
            step={step}
            last={i === steps.length - 1}
            onOpenUrl={(url) => root.openUrlInBrowser(url)}
            onUploadClick={onUploadClick}
          />
        ))}
      </View>
    </Screen>
  );
}

const BADGE = 28;

function StepItem({
  step,
  last,
  onOpenUrl,
  onUploadClick,
}: {
  step: InstructionStep;
  last: boolean;
  onOpenUrl: (url: string) => void;
  onUploadClick: () => void;
}): ReactNode {
  const { colors, space } = useFern();
  const upload = step.kind === 'upload';
  return (
    <View style={{ flexDirection: 'row', gap: space.m }}>
      {/* timeline rail */}
      <View style={{ alignItems: 'center', width: BADGE }}>
        <View
          style={{
            width: BADGE,
            height: BADGE,
            borderRadius: BADGE / 2,
            backgroundColor: upload ? colors.primary : colors.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <FText variant="label" color={upload ? 'onPrimary' : 'onPrimarySoft'}>
            {String(step.number)}
          </FText>
        </View>
        {!last && <View style={{ flex: 1, width: 2, backgroundColor: colors.border, marginVertical: space.xs }} />}
      </View>

      <View style={{ flex: 1, gap: space.s, paddingTop: 3, paddingBottom: last ? 0 : space.xxl }}>
        <FText variant="bodyStrong">{step.title}</FText>
        {step.kind === 'text' && step.description != null && (
          <FText variant="caption" color="textMuted">
            {step.description}
          </FText>
        )}
        {step.kind === 'text' && step.links != null && step.links.length > 0 && (
          <View style={{ gap: space.s, marginTop: space.xs }}>
            {step.links.map((link) => (
              <LinkCard key={link.url} link={link} onPress={() => onOpenUrl(link.url)} />
            ))}
          </View>
        )}
        {upload && (
          <Button
            label={step.button}
            icon={Icons.Upload}
            onPress={onUploadClick}
            size="l"
            fullWidth
            style={{ marginTop: space.s }}
          />
        )}
      </View>
    </View>
  );
}

function LinkCard({ link, onPress }: { link: InstructionLink; onPress: () => void }): ReactNode {
  const { colors, radius, space } = useFern();
  const icon = link.kind === 'video' ? AreaIcons.Video : link.kind === 'article' ? AreaIcons.Article : Icons.File;
  return (
    <Tappable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`${link.caption} ${link.label}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.m,
        padding: space.m,
        borderRadius: radius.m,
        backgroundColor: colors.surfaceAlt,
      }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: colors.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon icon={icon} size={18} color="primary" />
      </View>
      <View style={{ flex: 1, gap: space.xxs }}>
        <FText variant="caption" color="textMuted">
          {link.caption}
        </FText>
        <FText variant="label" numberOfLines={1}>
          {link.label}
        </FText>
      </View>
      <Icon icon={Icons.ExternalLink} size={16} color="textSubtle" />
    </Tappable>
  );
}
