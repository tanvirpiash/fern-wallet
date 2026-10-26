// English only (user decision): must run before anything reads Locale.getDefault().
import '@fern/core/i18n/englishOnly';

// Background task definitions (expo-task-manager requires them at module scope, on every start incl. headless).
import '@fern/features/drive-backup/background/autoBackupTask';
import '@fern/features/reminder/reminderRefreshTask';
import '@fern/core/background/legacyWorkCleanup';

// Expo Router: the app root is src/app/_layout.tsx (app start + providers around the screen stack); after the setup imports.
import 'expo-router/entry';
