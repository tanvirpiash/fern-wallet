// English only (user decision): must run before anything reads Locale.getDefault().
import '@ivy/wallet/EnglishOnly';

// Background task definitions (expo-task-manager requires them at module scope, on every start incl. headless).
import '@ivy/features/drive-backup/background/autoBackupTask';
import '@ivy/core/background/legacyWorkCleanup';

// Expo Router: the app root is src/app/_layout.tsx (RootActivity around the screen stack); after the setup imports.
import 'expo-router/entry';
