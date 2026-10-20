// UI: Fresh UI (Fern). Kotlin `OnboardingSplashLogin`: brand splash → login section with the offline-account entry.
// The layout and motion are new. Kotlin's "#opensource" link and T&C / privacy links (all Ivy URLs) are removed
// (user decision 2026-10-19).
import { type ReactNode, useEffect, useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { stringResource } from '@ivy/compose/resources';
import { Button, Card, FText, Icon, Icons, useFern } from '@ivy/fern/ui';
import { R } from '@ivy/R';
import { BrandMark } from '../shared/components';

const HERO_LOGO = 80;
const SPLASH_SCALE = 1.3;

/**
 * The layout is always the login layout; the splash is the hero moved to the screen center and scaled up, with the
 * login section hidden. SPLASH → LOGIN animates explicit shared values.
 * NOTE(port): no reanimated layout transitions / `entering` here — mounting the login section with an `entering`
 * animation while the hero ran a `LinearTransition` never showed the section on the emulator (CI walk runs 13 + 16).
 */
export function SplashLoginStep({
  splash,
  onOfflineLogin,
}: {
  splash: boolean;
  onOfflineLogin: () => void;
}): ReactNode {
  const { colors, space, motion } = useFern();
  const insets = useSafeAreaInsets();

  // Offset that centers the hero on the screen (splash); measured, so the hero stays hidden until it's known.
  const [rootHeight, setRootHeight] = useState(0);
  const [hero, setHero] = useState<{ y: number; h: number } | null>(null);
  const measured = rootHeight > 0 && hero != null;
  const centerOffset = measured ? rootHeight / 2 - (hero.y + hero.h / 2) : 0;

  const progress = useSharedValue(splash ? 0 : 1); // 0 = splash, 1 = login
  const section = useSharedValue(splash ? 0 : 1);
  useEffect(() => {
    progress.set(withSpring(splash ? 0 : 1, motion.spring.gentle));
    section.set(splash ? 0 : withDelay(80, withSpring(1, motion.spring.gentle)));
  }, [splash, progress, section, motion.spring.gentle]);

  const heroStyle = useAnimatedStyle(() => ({
    opacity: measured ? 1 : 0,
    transform: [
      { translateY: centerOffset * (1 - progress.get()) },
      { scale: 1 + (SPLASH_SCALE - 1) * (1 - progress.get()) },
    ],
  }));
  const sectionStyle = useAnimatedStyle(() => ({
    opacity: section.get(),
    transform: [{ translateY: 24 * (1 - section.get()) }],
  }));

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setRootHeight(e.nativeEvent.layout.height)}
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
        onLayout={(e: LayoutChangeEvent) => {
          const { y, height } = e.nativeEvent.layout;
          setHero({ y, h: height });
        }}
        style={[{ alignItems: 'center', gap: space.l, marginTop: space.huge * 1.5 }, heroStyle]}
      >
        <BrandMark size={HERO_LOGO} />
        <View style={{ alignItems: 'center', gap: space.xs }}>
          <FText variant="display" align="center">
            Fern Wallet
          </FText>
          <FText variant="body" color="textMuted" align="center">
            {stringResource(R.string.your_personal_money_manager)}
          </FText>
        </View>
      </Animated.View>

      {/* Login section: mounted from the start, hidden (and out of the accessibility tree) during the splash. */}
      <Animated.View
        pointerEvents={splash ? 'none' : 'auto'}
        importantForAccessibility={splash ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={splash}
        style={[{ flex: 1, justifyContent: 'flex-end', gap: space.l }, sectionStyle]}
      >
        <Card tone="alt" style={{ gap: space.s }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
            <Icon icon={Icons.ShieldCheck} size={18} color="primary" />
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
          icon={Icons.ShieldCheck}
          onPress={onOfflineLogin}
          size="l"
          fullWidth
        />
      </Animated.View>
    </View>
  );
}
