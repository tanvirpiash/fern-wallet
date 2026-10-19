// UI: Fresh UI (Fern). Kotlin `OnboardingSplashLogin`: brand splash → login section with the offline-account entry,
// the "#opensource" link and the T&C / privacy links. The layout and motion are new.
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { stringResource } from '@ivy/compose/resources';
import { Button, Card, FText, Icon, Tappable, useFern } from '@ivy/fern/ui';
import { Constants } from '@ivy/legacy/Constants';
import { rootScreen } from '@ivy/legacy/IvyComposeApp';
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
  const root = rootScreen();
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
          {!splash && (
            <Animated.View entering={FadeIn.duration(motion.base)}>
              <Tappable
                onPress={() => root.openUrlInBrowser(Constants.URL_IVY_WALLET_REPO)}
                scale={false}
                accessibilityRole="link"
                accessibilityLabel={stringResource(R.string.opensource)}
                style={{ paddingHorizontal: space.m, paddingVertical: space.s, borderRadius: 999 }}
              >
                <FText variant="label" color="primary">
                  {stringResource(R.string.opensource)}
                </FText>
              </Tappable>
            </Animated.View>
          )}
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

          <TermsText />
        </Animated.View>
      )}
    </View>
  );
}

/** Kotlin `PrivacyPolicyAndTC`: "By signing in, you accept our {T&C} and {Privacy Policy}." with tappable links. */
function TermsText(): ReactNode {
  const { colors, type } = useFern();
  const root = rootScreen();
  const terms = stringResource(R.string.terms_conditions);
  const privacy = stringResource(R.string.privacy_policy);
  const text = stringResource(R.string.by_signing_in, terms, privacy);

  // Split around the two link ranges (either order; a translation may not contain them verbatim).
  const links = [
    { label: terms, url: Constants.URL_TC, at: text.indexOf(terms) },
    { label: privacy, url: Constants.URL_PRIVACY_POLICY, at: text.indexOf(privacy) },
  ]
    .filter((l) => l.at >= 0)
    .sort((a, b) => a.at - b.at);

  const parts: ReactNode[] = [];
  let cursor = 0;
  links.forEach((l) => {
    if (l.at < cursor) return;
    parts.push(text.slice(cursor, l.at));
    parts.push(
      <Text
        key={l.url}
        accessibilityRole="link"
        onPress={() => root.openUrlInBrowser(l.url)}
        style={{ color: colors.primary, textDecorationLine: 'underline' }}
      >
        {l.label}
      </Text>,
    );
    cursor = l.at + l.label.length;
  });
  parts.push(text.slice(cursor));

  return <Text style={[type.caption, { color: colors.textMuted, textAlign: 'center' }]}>{parts}</Text>;
}
