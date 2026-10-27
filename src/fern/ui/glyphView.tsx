/** Lucide glyphs inside Compose controls (buttons, chips): React Native content in an `RNHostView`. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { composeModifiers, composeViews } from './compose';
import type { FernIcon } from './icons';
import { Icon } from './primitives';

/** A glyph (or any small node) inside a Compose control; touches go to the control. `gap`: space after it. */
export function GlyphView({
  icon,
  size,
  color,
  gap = 0,
}: {
  icon: FernIcon;
  size: number;
  color: string;
  gap?: number;
}): ReactNode {
  const { RNHostView } = composeViews();
  return (
    <RNHostView matchContents modifiers={gap > 0 ? [composeModifiers().padding(0, 0, gap, 0)] : undefined}>
      <View pointerEvents="none">
        <Icon icon={icon} size={size} color={color} />
      </View>
    </RNHostView>
  );
}

/** Any small React Native node (a color dot) inside a Compose control; touches go to the control. */
export function NodeView({ children }: { children: ReactNode }): ReactNode {
  const { RNHostView } = composeViews();
  return (
    <RNHostView matchContents>
      <View pointerEvents="none">{children}</View>
    </RNHostView>
  );
}

/**
 * React Native content inside a Compose slot that may hold its own controls (a row's trailing button): touches reach
 * it. Compose views inside it (Fern buttons) are hosts of their own, which is fine here (`RNHostView` resets nesting).
 */
export function HostedContent({ children, hidden }: { children: ReactNode; hidden?: boolean }): ReactNode {
  const { RNHostView } = composeViews();
  return (
    <RNHostView matchContents>
      <View
        style={{ flexDirection: 'row', alignItems: 'center' }}
        importantForAccessibility={hidden ? 'no-hide-descendants' : undefined}
      >
        {children}
      </View>
    </RNHostView>
  );
}
