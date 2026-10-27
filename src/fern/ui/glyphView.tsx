/**
 * Content inside Compose controls. A control's tap area holds Compose content only: Expo UI's `RNHostView` takes
 * every touch that lands on its React Native content (that is how a hosted `Pressable` gets its press), so the
 * control around it never sees the tap. A Lucide glyph is therefore drawn by Compose (`GlyphView`), and React Native
 * content goes only into slots that have no click of their own (`HostedContent`).
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { composeModifiers, composeViews } from './compose';
import { GLYPHS } from './glyphs.generated';
import type { FernIcon } from './icons';

/**
 * A glyph of `Icons` drawn by Compose (Expo UI's `Icon`: the generated vector drawable, tinted), so a touch on it
 * presses the control around it. `gap`: space after it.
 */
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
  const { Icon } = composeViews();
  const source = GLYPHS.get(icon);
  // every glyph of `Icons` has a drawable (glyphs.test.ts); an icon from elsewhere needs `bun scripts/gen-glyphs.mjs`
  if (source == null)
    throw new Error(`GlyphView: no Compose glyph for ${icon.displayName ?? 'an icon'} (not in Icons)`);
  return (
    <Icon
      source={source}
      size={size}
      tint={color}
      modifiers={gap > 0 ? [composeModifiers().padding(0, 0, gap, 0)] : undefined}
    />
  );
}

/**
 * React Native content inside a Compose slot with no click of its own (the top bar's actions and custom title): its
 * own controls get the touches. Compose views inside it (Fern buttons) are hosts of their own (`RNHostView` resets
 * nesting).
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
