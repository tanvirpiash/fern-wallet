// English only (user decision): must run before anything reads Locale.getDefault().
import '@ivy/core/i18n/englishOnly';

// Background task definitions (expo-task-manager requires them at module scope, on every start incl. headless).
import '@ivy/features/drive-backup/background/autoBackupTask';
import '@ivy/features/reminder/reminderRefreshTask';
import '@ivy/core/background/legacyWorkCleanup';

// Expo Router: the app root is src/app/_layout.tsx (app start + providers around the screen stack); after the setup imports.
import 'expo-router/entry';
