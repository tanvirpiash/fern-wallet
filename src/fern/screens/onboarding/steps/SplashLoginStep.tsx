// UI: Fresh UI (Fern). Kotlin `OnboardingSplashLogin`: brand splash → login section with the offline-account entry.
// The layout and motion are new. Kotlin's "#opensource" link and T&C / privacy links (all Ivy URLs) are removed
// (user decision 2026-10-19).
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { stringResource } from '@ivy/compose/resources';
import { Button, Card, FText, Icon, useFern } from '@ivy/fern/ui';
import { R } from '@ivy/R';
import { BrandMark } from '../shared/components';
import { AreaIcons } from '../shared/icons';

export function SplashLoginStep({
  splash,
  onOfflineLogin,
}: {
  splash: boolean;
  onOfflineLogin: () => void;
}): ReactNode {
  const { colors, space, motion } = useFern();
  const insets = useSafeAreaInsets();
  const layout = LinearTransition.springify()
    .damping(motion.spring.gentle.damping)
    .stiffness(motion.spring.gentle.stiffness);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.bg,
        paddingTop: insets.top,
        paddingBottom: insets.bottom + space.l,
        paddingHorizontal: space.gutter,
      }}
    >
      {/* Hero: centered on the splash, slides up when the login section appears. */}
      <Animated.View
        layout={layout}
        style={{ flex: splash ? 1 : 0, justifyContent: 'center', paddingTop: splash ? 0 : space.huge * 1.5 }}
      >
        <Animated.View layout={layout} style={{ alignItems: 'center', gap: space.l }}>
          <BrandMark size={splash ? 104 : 80} />
          <View style={{ alignItems: 'center', gap: space.xs }}>
            <FText variant="display" align="center">
              Fern Wallet
            </FText>
            <FText variant="body" color="textMuted" align="center">
              {stringResource(R.string.your_personal_money_manager)}
            </FText>
          </View>
        </Animated.View>
      </Animated.View>

      {!splash && (
        <Animated.View
          entering={FadeInDown.springify()
            .damping(motion.spring.gentle.damping)
            .stiffness(motion.spring.gentle.stiffness)
            .delay(80)}
          style={{ flex: 1, justifyContent: 'flex-end', gap: space.l }}
        >
          <Card tone="alt" style={{ gap: space.s }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
              <Icon icon={AreaIcons.ShieldCheck} size={18} color="primary" />
              <FText variant="overline" color="textMuted">
                {stringResource(R.string.enter_with_offline_account)}
              </FText>
            </View>
            <FText variant="caption" color="textMuted">
              {stringResource(R.string.your_data_will_be_saved_only_locally)}
            </FText>
          </Card>

          <Button
            label={stringResource(R.string.offline_account)}
            icon={AreaIcons.ShieldCheck}
            onPress={onOfflineLogin}
            size="l"
            fullWidth
          />
        </Animated.View>
      )}
    </View>
  );
}
