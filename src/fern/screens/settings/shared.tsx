/**
 * Area-local building blocks for the settings screens (Settings, Drive backup, Exchange rates).
 * Only `@ivy/fern/ui` primitives; nothing here reads a ViewModel.
 */
import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Modal, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import ArchiveRestoreIcon from 'lucide-react-native/icons/archive-restore';
import BookOpenIcon from 'lucide-react-native/icons/book-open';
import BugIcon from 'lucide-react-native/icons/bug';
import CalendarDaysIcon from 'lucide-react-native/icons/calendar-days';
import CloudCheckIcon from 'lucide-react-native/icons/cloud-check';
import CloudOffIcon from 'lucide-react-native/icons/cloud-off';
import FileSpreadsheetIcon from 'lucide-react-native/icons/file-spreadsheet';
import HardDriveIcon from 'lucide-react-native/icons/hard-drive';
import LifeBuoyIcon from 'lucide-react-native/icons/life-buoy';
import LightbulbIcon from 'lucide-react-native/icons/lightbulb';
import MessageCircleIcon from 'lucide-react-native/icons/message-circle';
import MoonStarIcon from 'lucide-react-native/icons/moon-star';
import RocketIcon from 'lucide-react-native/icons/rocket';
import ScaleIcon from 'lucide-react-native/icons/scale';
import SendIcon from 'lucide-react-native/icons/send';
import ShieldCheckIcon from 'lucide-react-native/icons/shield-check';
import SunMoonIcon from 'lucide-react-native/icons/sun-moon';
import UserIcon from 'lucide-react-native/icons/user';
import UsersIcon from 'lucide-react-native/icons/users';
import { Card, Divider, FText, Spinner, useFern } from '@ivy/fern/ui';

/**
 * Icons this area needs that the curated `Icons` set lacks (gap reported to the lead; `src/fern/ui/icons.ts` is not
 * ours to edit). Same deep-import pattern as `icons.ts`.
 */
export const SettingsIcons = {
  User: UserIcon,
  Csv: FileSpreadsheetIcon,
  Shield: ShieldCheckIcon,
  Drive: HardDriveIcon,
  ThemeAuto: SunMoonIcon,
  ThemeAmoled: MoonStarIcon,
  StartDay: CalendarDaysIcon,
  Telegram: SendIcon,
  HelpCenter: LifeBuoyIcon,
  Releases: RocketIcon,
  Bug: BugIcon,
  Idea: LightbulbIcon,
  Support: MessageCircleIcon,
  Contributors: UsersIcon,
  Attributions: BookOpenIcon,
  Terms: ScaleIcon,
  Restore: ArchiveRestoreIcon,
  CloudOff: CloudOffIcon,
  CloudDone: CloudCheckIcon,
} as const satisfies Record<string, LucideIcon>;

/**
 * A card that holds settings rows (`ListRow`s) with inset hairlines between them. Falsy children (conditional rows)
 * are skipped, so dividers only sit between rendered rows.
 */
export function RowGroup({
  children,
  inset = 68,
  style,
}: {
  children?: ReactNode;
  /** divider indent: row padding (16) + icon tile (40) + gap (12) */
  inset?: number;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <Card padding={0} style={[{ overflow: 'hidden' }, style]}>
      {rows.map((row, i) => (
        <Fragment key={row.key ?? i}>
          {i > 0 && <Divider inset={inset} />}
          {row}
        </Fragment>
      ))}
    </Card>
  );
}

/**
 * Blocking progress for long, non-cancellable work (Kotlin `ProgressModal`). No buttons, back does nothing.
 * Gap: `@ivy/fern/ui` has no blocking-progress overlay (`Dialog` always has confirm/cancel).
 */
export function BlockingProgress({
  visible,
  title,
  message,
}: {
  visible: boolean;
  title: string;
  message?: string;
}): ReactNode {
  const { colors, radius, space, elevation } = useFern();
  if (!visible) return null;
  return (
    <Modal
      transparent
      visible
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={() => undefined}
    >
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
        ]}
      >
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={title}
          style={{
            width: '100%',
            maxWidth: 320,
            backgroundColor: colors.surfaceRaised,
            borderRadius: radius.xl,
            padding: space.xxl,
            gap: space.m,
            alignItems: 'center',
            ...elevation.overlay,
          }}
        >
          <Spinner size="large" color={colors.primary} />
          <FText variant="h3" align="center">
            {title}
          </FText>
          {message != null && (
            <FText variant="body" color="textMuted" align="center">
              {message}
            </FText>
          )}
        </View>
      </View>
    </Modal>
  );
}
