// English only (user decision): must run before anything reads Locale.getDefault().
import '@fern/core/i18n/englishOnly';

// The database opens in the background from here on (the first screen needs it).
import '@fern/core/db/openAtLaunch';

// Background task definitions (expo-task-manager requires them at module scope, on every start incl. headless).
import '@fern/features/drive-backup/background/autoBackupTask';
import '@fern/features/reminder/reminderRefreshTask';

// Expo Router: the app root is src/app/_layout.tsx (app start + providers around the screen stack); after the setup imports.
import 'expo-router/entry';
