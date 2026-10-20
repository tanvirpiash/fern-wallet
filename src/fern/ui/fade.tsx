/**
 * Fades its children in when mounted, with an explicit shared-value animation.
 * NOTE: use this instead of Reanimated layout animations (`entering={FadeIn}` / `layout={…}`): on the emulator those
 * sometimes never start and leave the content at opacity 0 (CI walks: onboarding login section, runs 13/16; onboarding
 * accounts step, run 22). Key it (`key={step}`) to fade again when the content changes.
 */
import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

export function FadeInView({
  duration,
  style,
  children,
}: {
  duration: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}): ReactNode {
  const opacity = useSharedValue(0);
  useEffect(() => {
    opacity.set(withTiming(1, { duration }));
  }, [opacity, duration]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={[style, fade]}>{children}</Animated.View>;
}
