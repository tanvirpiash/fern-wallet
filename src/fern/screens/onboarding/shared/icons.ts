/**
 * Area-local Lucide icons that the curated `@ivy/fern/ui` set lacks (deep imports, same as `icons.ts`).
 * NOTE: reported as a gap; move them into `src/fern/ui/icons.ts` when the set grows.
 */
import type { LucideIcon } from 'lucide-react-native';
import BookOpenIcon from 'lucide-react-native/icons/book-open';
import FileSpreadsheetIcon from 'lucide-react-native/icons/file-spreadsheet';
import LeafIcon from 'lucide-react-native/icons/leaf';
import PlayIcon from 'lucide-react-native/icons/play';
import ShieldCheckIcon from 'lucide-react-native/icons/shield-check';
import SproutIcon from 'lucide-react-native/icons/sprout';

export const AreaIcons = {
  /** brand mark */
  Leaf: LeafIcon,
  /** "start fresh" */
  Sprout: SproutIcon,
  Video: PlayIcon,
  Article: BookOpenIcon,
  Spreadsheet: FileSpreadsheetIcon,
  /** offline / local-only account */
  ShieldCheck: ShieldCheckIcon,
} as const satisfies Record<string, LucideIcon>;
