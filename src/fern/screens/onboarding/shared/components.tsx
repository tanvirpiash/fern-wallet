/**
 * Area-local building blocks shared by the onboarding, import and CSV screens.
 */
import { useEffect, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { stringResource } from '@ivy/compose/resources';
import { Button, Chip, ColorDot, FText, Icon, Icons, TopBar, useFern, type FernIcon } from '@ivy/fern/ui';
import { R } from '@ivy/R';
import { AreaIcons } from './icons';

// ---------------------------------------------------------------- text helpers

/** Kotlin `String.trimIndent()` for the multi-line resources used here. */
export function trimIndent(s: string): string {
  return s
    .split('\n')
    .map((l) => l.trim())
    .join('\n')
    .trim();
}

// ---------------------------------------------------------------- brand

/** Fern brand mark: a leaf on the brand green, in a soft rounded tile. */
export function BrandMark({ size = 96 }: { size?: number }): ReactNode {
  const { colors } = useFern();
  return (
    <View
      accessible
      accessibilityLabel="Fern Wallet logo"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon icon={AreaIcons.Leaf} size={Math.round(size * 0.5)} color={colors.onPrimary} strokeWidth={2} />
    </View>
  );
}

// ---------------------------------------------------------------- step progress

function StepSegment({ state }: { state: 'done' | 'current' | 'todo' }): ReactNode {
  const { colors, motion } = useFern();
  const fill = useSharedValue(state === 'todo' ? 0 : 1);
  useEffect(() => {
    fill.set(withSpring(state === 'todo' ? 0 : 1, motion.spring.gentle));
  }, [state, fill, motion.spring.gentle]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
      <Animated.View style={[{ height: 4, borderRadius: 2, backgroundColor: colors.primary }, fillStyle]} />
    </View>
  );
}

/** Segmented progress across the onboarding steps (`step` is 1-based). */
export function StepProgress({
  step,
  count,
  style,
}: {
  step: number;
  count: number;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { space } = useFern();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step} of ${count}`}
      accessibilityValue={{ min: 1, max: count, now: step }}
      style={[{ gap: space.s }, style]}
    >
      <View style={{ flexDirection: 'row', gap: space.xs }}>
        {Array.from({ length: count }, (_, i) => (
          <StepSegment key={i} state={i + 1 < step ? 'done' : i + 1 === step ? 'current' : 'todo'} />
        ))}
      </View>
      <FText variant="overline" color="textMuted">
        {`Step ${step} of ${count}`}
      </FText>
    </View>
  );
}

/** Top bar for flow screens: back/close, optional Skip (Kotlin `OnboardingToolbar`), optional step progress. */
export function FlowTopBar({
  onBack,
  backIcon,
  title,
  hasSkip,
  onSkip,
  step,
  stepCount = 4,
}: {
  onBack: () => void;
  backIcon?: FernIcon;
  title?: string;
  hasSkip?: boolean;
  onSkip?: () => void;
  step?: number;
  stepCount?: number;
}): ReactNode {
  const { colors, space } = useFern();
  return (
    <View style={{ backgroundColor: colors.bg }}>
      <TopBar
        title={title}
        onBack={onBack}
        backIcon={backIcon}
        actions={
          hasSkip && onSkip ? (
            <Button label={stringResource(R.string.skip)} onPress={onSkip} variant="ghost" size="s" />
          ) : undefined
        }
      />
      {step != null && (
        <StepProgress
          step={step}
          count={stepCount}
          style={{ paddingHorizontal: space.gutter, paddingBottom: space.s }}
        />
      )}
    </View>
  );
}

/** Large step title + muted lead text. */
export function StepHeading({
  title,
  lead,
  style,
}: {
  title: string;
  lead?: string;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { space } = useFern();
  return (
    <View style={[{ gap: space.s, paddingTop: space.m }, style]}>
      <FText variant="h1">{title}</FText>
      {lead != null && (
        <FText variant="body" color="textMuted">
          {lead}
        </FText>
      )}
    </View>
  );
}

// ---------------------------------------------------------------- suggestions

export interface SuggestionItem {
  readonly key: string;
  readonly name: string;
  /** ARGB int */
  readonly color: number;
}

/** Kotlin `Suggestions`: one chip per suggestion (tap → add it) + "Add new". Wraps across lines. */
export function SuggestionChips({
  suggestions,
  onAdd,
  onAddNew,
}: {
  suggestions: readonly SuggestionItem[];
  onAdd: (key: string) => void;
  onAddNew: () => void;
}): ReactNode {
  const { space } = useFern();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
      {suggestions.map((s) => (
        <Chip
          key={s.key}
          label={s.name}
          leading={<ColorDot color={s.color} size={12} />}
          onPress={() => onAdd(s.key)}
        />
      ))}
      <Button label={stringResource(R.string.add_new)} icon={Icons.Add} onPress={onAddNew} variant="tonal" size="s" />
    </View>
  );
}
